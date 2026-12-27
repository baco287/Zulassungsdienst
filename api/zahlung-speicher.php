<?php
/**
 * Zahlungsstand je Auftragsnummer – kleine SQLite-Datei außerhalb des Web-Ordners
 * (Kontowurzel/zahlung-daten/zahlung.sqlite), wie Webanalyse und Zustellprotokoll.
 *
 * WOZU
 *   - Stripe meldet dieselbe Zahlung manchmal mehrfach: Jede Meldung wird nur einmal verarbeitet.
 *   - Ein doppelt abgeschicktes Formular ergibt einen Auftrag, nicht zwei.
 *   - Eine offene Zahlung lässt sich fortsetzen, eine bezahlte nicht noch einmal bezahlen.
 *
 * DATENSCHUTZ: keine Namen, keine Kontakt- oder Fahrzeugdaten, keine E-Mail-Adressen. Gespeichert
 * werden Auftragsnummer, Zahlungsstand, Betrag, Stripe-Kennung und Zeitpunkte. Empfängeradressen
 * zählt die Versandbremse nur als Prüfwert mit geheimem Schlüssel, höchstens einen Tag lang.
 * Kam der Kunde über eine Google-Anzeige UND hat er der Werbe-Messung zugestimmt, liegt zur
 * Auftragsnummer zusätzlich die Klick-Kennung der Anzeige (Tabelle „klick“, höchstens 100 Tage).
 *
 * GRUNDSATZ: Der Speicher darf eine Bestellung nie aufhalten. Ist er nicht verfügbar, liefern die
 * Funktionen neutrale Werte, und es läuft wie ohne Speicher weiter.
 *
 * Diese Datei definiert nur Funktionen; ein direkter Aufruf gibt nichts aus (zusätzlich .htaccess).
 */

declare(strict_types=1);

/** Zahlungsstände älter als dies werden gelöscht (Tage). */
const ZS_AUFBEWAHRUNG_TAGE = 400;
/** So lange gilt ein begonnener Vorgang als „läuft gerade“ (Sekunden). */
const ZS_LAUFZEIT = 90;
/** Klick-Kennungen von Anzeigen älter als dies werden gelöscht (Tage). Google ordnet höchstens 90 Tage zu. */
const ZS_KLICK_TAGE = 100;

/** Nur Testläufe (Kommandozeile, eingebauter PHP-Server) dürfen Orte und Adressen umlenken. */
function testUmgebung(string $name): string
{
    if (PHP_SAPI !== 'cli' && PHP_SAPI !== 'cli-server') {
        return '';
    }
    $wert = getenv($name);
    return is_string($wert) ? $wert : '';
}

function zsOrdner(): string
{
    $test = testUmgebung('KZP_ZAHLUNG_DIR');
    return $test !== '' ? $test : dirname(__DIR__, 2) . '/zahlung-daten';
}

function zsDb(): ?PDO
{
    static $db = false;
    if ($db !== false) {
        return $db;
    }
    try {
        $ordner = zsOrdner();
        if (!is_dir($ordner) && !@mkdir($ordner, 0700, true) && !is_dir($ordner)) {
            return $db = null;
        }
        $neu = new PDO('sqlite:' . $ordner . '/zahlung.sqlite', null, null, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT            => 5,
        ]);
        $neu->exec('PRAGMA journal_mode = WAL');
        $neu->exec('CREATE TABLE IF NOT EXISTS zahlung (
            referenz TEXT PRIMARY KEY, status TEXT NOT NULL, cent INTEGER NOT NULL,
            sitzung TEXT NOT NULL DEFAULT \'\', versuch INTEGER NOT NULL DEFAULT 0,
            erstellt INTEGER NOT NULL, geaendert INTEGER NOT NULL)');
        $neu->exec('CREATE TABLE IF NOT EXISTS ereignis (
            id TEXT PRIMARY KEY, begonnen INTEGER NOT NULL, fertig INTEGER NOT NULL DEFAULT 0)');
        $neu->exec('CREATE TABLE IF NOT EXISTS vorgang (
            id TEXT PRIMARY KEY, referenz TEXT NOT NULL, begonnen INTEGER NOT NULL, fertig INTEGER NOT NULL DEFAULT 0)');
        $neu->exec('CREATE TABLE IF NOT EXISTS bremse (
            schluessel TEXT NOT NULL, zeit INTEGER NOT NULL)');
        $neu->exec('CREATE INDEX IF NOT EXISTS bremse_idx ON bremse (schluessel, zeit)');
        $neu->exec('CREATE TABLE IF NOT EXISTS klick (
            referenz TEXT PRIMARY KEY, art TEXT NOT NULL, kennung TEXT NOT NULL,
            kampagne TEXT NOT NULL DEFAULT \'\', gruppe TEXT NOT NULL DEFAULT \'\', keyword TEXT NOT NULL DEFAULT \'\',
            geklickt INTEGER NOT NULL DEFAULT 0, erstellt INTEGER NOT NULL)');
        return $db = $neu;
    } catch (Throwable $e) {
        return $db = null;
    }
}

/**
 * Merkt den Zahlungsstand. Ein bezahlter Auftrag fällt nie auf „offen“ zurück, auch wenn
 * Stripe eine ältere Meldung verspätet nachliefert; nur eine Erstattung ändert ihn noch.
 * Stände: offen · wartet · bezahlt · fehlgeschlagen · abgelaufen · erstattet
 */
function zsMerke(string $referenz, string $status, int $cent, string $sitzung = '', ?int $versuch = null): void
{
    $db = zsDb();
    if ($db === null) {
        return;
    }
    try {
        $jetzt = time();
        $db->prepare('INSERT INTO zahlung (referenz, status, cent, sitzung, versuch, erstellt, geaendert)
                      VALUES (:r, :s, :c, :i, :v, :t, :t)
                      ON CONFLICT(referenz) DO UPDATE SET
                        status    = excluded.status,
                        cent      = CASE WHEN excluded.cent > 0 THEN excluded.cent ELSE cent END,
                        sitzung   = CASE WHEN excluded.sitzung != \'\' THEN excluded.sitzung ELSE sitzung END,
                        versuch   = MAX(versuch, excluded.versuch),
                        geaendert = excluded.geaendert
                      WHERE zahlung.status NOT IN (\'bezahlt\', \'erstattet\') OR excluded.status = \'erstattet\'')
            ->execute(['r' => $referenz, 's' => $status, 'c' => $cent, 'i' => $sitzung, 'v' => $versuch ?? 0, 't' => $jetzt]);
        if (random_int(1, 50) === 1) {
            $db->prepare('DELETE FROM zahlung WHERE geaendert < ?')->execute([$jetzt - ZS_AUFBEWAHRUNG_TAGE * 86400]);
            $db->prepare('DELETE FROM ereignis WHERE begonnen < ?')->execute([$jetzt - 40 * 86400]);
            $db->prepare('DELETE FROM vorgang WHERE begonnen < ?')->execute([$jetzt - 2 * 86400]);
        }
    } catch (Throwable $e) {
        // Siehe GRUNDSATZ oben.
    }
}

/**
 * Klick-Kennung einer Google-Anzeige zur Auftragsnummer legen (api/auftrag.php). Der Browser schickt
 * sie nur mit, wenn der Kunde der Werbe-Messung zugestimmt hat. Angenommen wird nur, was wie eine
 * Kennung von Google aussieht; alles andere wird stillschweigend verworfen.
 *
 * @param array<string,mixed> $post Formularfelder ads_klick („gclid:…“), ads_zeit, ads_kampagne, ads_gruppe, ads_keyword
 */
function zsKlickMerke(string $referenz, array $post): void
{
    $roh = is_string($post['ads_klick'] ?? null) ? $post['ads_klick'] : '';
    if ($roh === '' || preg_match('/^(gclid|gbraid|wbraid):([A-Za-z0-9_-]{10,250})$/', $roh, $m) !== 1) {
        return;
    }
    $db = zsDb();
    if ($db === null) {
        return;
    }
    $kurz = static function ($wert): string {
        $text = is_string($wert) ? $wert : '';
        return mb_substr((string) preg_replace('/[^\p{L}\p{N} _.+-]/u', '', $text), 0, 80);
    };
    try {
        $jetzt = time();
        $geklickt = (int) (is_string($post['ads_zeit'] ?? null) && ctype_digit($post['ads_zeit']) ? $post['ads_zeit'] : 0);
        if ($geklickt > $jetzt || $geklickt < $jetzt - ZS_KLICK_TAGE * 86400) {
            $geklickt = 0;
        }
        $db->prepare('INSERT OR REPLACE INTO klick (referenz, art, kennung, kampagne, gruppe, keyword, geklickt, erstellt)
                      VALUES (:r, :a, :k, :c, :g, :w, :z, :t)')
            ->execute([
                'r' => $referenz, 'a' => $m[1], 'k' => $m[2],
                'c' => $kurz($post['ads_kampagne'] ?? ''), 'g' => $kurz($post['ads_gruppe'] ?? ''),
                'w' => $kurz($post['ads_keyword'] ?? ''), 'z' => $geklickt, 't' => $jetzt,
            ]);
        if (random_int(1, 20) === 1) {
            $db->prepare('DELETE FROM klick WHERE erstellt < ?')->execute([$jetzt - ZS_KLICK_TAGE * 86400]);
        }
    } catch (Throwable $e) {
        // Siehe GRUNDSATZ oben.
    }
}

/** @return array{art:string,kennung:string,kampagne:string,gruppe:string,keyword:string,geklickt:int}|null */
function zsKlickLies(string $referenz): ?array
{
    $z = zsZeile('SELECT art, kennung, kampagne, gruppe, keyword, geklickt FROM klick WHERE referenz = ?', $referenz);
    if ($z === null) {
        return null;
    }
    $z['geklickt'] = (int) $z['geklickt'];
    return $z;
}

/**
 * Protokoll „bezahlte Aufträge aus Google-Anzeigen“ (Kontowurzel/zahlung-daten/ads-bezahlt.csv, außerhalb
 * des Web-Ordners). Eine Zeile je Zahlung oder Erstattung, nur wenn zur Auftragsnummer eine Klick-Kennung
 * liegt. Keine Namen, Kontakt- oder Fahrzeugdaten. Grundlage für die eigene Auswertung und für einen
 * späteren Abgleich mit Google Ads. Zeilen älter als ZS_AUFBEWAHRUNG_TAGE werden entfernt.
 * Gibt true zurück, wenn eine Zeile geschrieben wurde.
 */
function zsAdsProtokoll(string $referenz, string $stand, int $cent, string $leistung): bool
{
    $k = zsKlickLies($referenz);
    if ($k === null) {
        return false;
    }
    try {
        $datei = zsOrdner() . '/ads-bezahlt.csv';
        $neu = !is_file($datei);
        $h = @fopen($datei, 'ab');
        if ($h === false) {
            return false;
        }
        flock($h, LOCK_EX);
        if ($neu) {
            fputcsv($h, ['zeit', 'stand', 'referenz', 'betrag_eur', 'leistung', 'klick_art', 'klick_kennung', 'klick_zeit', 'kampagne', 'anzeigengruppe', 'keyword'], ';', '"', '');
        }
        $zeit = static fn (int $t): string => $t > 0 ? (new DateTimeImmutable('@' . $t))->setTimezone(new DateTimeZone('Europe/Berlin'))->format('Y-m-d H:i:sP') : '';
        fputcsv($h, [
            $zeit(time()), $stand, $referenz, number_format($cent / 100, 2, '.', ''), $leistung,
            $k['art'], $k['kennung'], $zeit($k['geklickt']), $k['kampagne'], $k['gruppe'], $k['keyword'],
        ], ';', '"', '');
        flock($h, LOCK_UN);
        fclose($h);
        @chmod($datei, 0600);
        if (random_int(1, 20) === 1) {
            zsAdsProtokollKuerzen($datei, time() - ZS_AUFBEWAHRUNG_TAGE * 86400);
        }
        return true;
    } catch (Throwable $e) {
        return false;
    }
}

/** Zeilen des Protokolls entfernen, die älter sind als der Stichtag (wie die Zahlungsstände: ZS_AUFBEWAHRUNG_TAGE). */
function zsAdsProtokollKuerzen(string $datei, int $stichtag): void
{
    try {
        $h = @fopen($datei, 'c+b');
        if ($h === false) {
            return;
        }
        flock($h, LOCK_EX);
        $bleibt = [];
        $nr = 0;
        while (($zeile = fgets($h)) !== false) {
            $zeit = strtotime(trim(explode(';', $zeile, 2)[0], '"'));
            if ($nr++ === 0 || $zeit === false || $zeit >= $stichtag) {
                $bleibt[] = $zeile;
            }
        }
        if (count($bleibt) < $nr) {
            ftruncate($h, 0);
            rewind($h);
            fwrite($h, implode('', $bleibt));
        }
        flock($h, LOCK_UN);
        fclose($h);
    } catch (Throwable $e) {
        // Siehe GRUNDSATZ oben.
    }
}

/** @return array{referenz:string,status:string,cent:int,sitzung:string,versuch:int}|null */
function zsLies(string $referenz): ?array
{
    return zsZeile('SELECT * FROM zahlung WHERE referenz = ?', $referenz);
}

/** @return array{referenz:string,status:string,cent:int,sitzung:string,versuch:int}|null */
function zsLiesSitzung(string $sitzung): ?array
{
    return $sitzung === '' ? null : zsZeile('SELECT * FROM zahlung WHERE sitzung = ?', $sitzung);
}

function zsZeile(string $sql, string $wert): ?array
{
    $db = zsDb();
    if ($db === null) {
        return null;
    }
    try {
        $s = $db->prepare($sql);
        $s->execute([$wert]);
        $z = $s->fetch();
        return is_array($z) ? $z : null;
    } catch (Throwable $e) {
        return null;
    }
}

/**
 * Beansprucht eine Stripe-Meldung. false = schon verarbeitet oder gerade in Arbeit.
 * Bricht die Verarbeitung ab (zsEreignisFreigeben), darf Stripe sie wiederholen.
 */
function zsEreignisBeanspruchen(string $id): bool
{
    $db = zsDb();
    if ($db === null || $id === '') {
        return true;
    }
    try {
        $jetzt = time();
        $s = $db->prepare('INSERT INTO ereignis (id, begonnen) VALUES (:id, :t)
                           ON CONFLICT(id) DO UPDATE SET begonnen = excluded.begonnen
                           WHERE ereignis.fertig = 0 AND ereignis.begonnen < :alt');
        $s->execute(['id' => $id, 't' => $jetzt, 'alt' => $jetzt - ZS_LAUFZEIT]);
        return $s->rowCount() === 1;
    } catch (Throwable $e) {
        return true;
    }
}

function zsEreignisFertig(string $id): void
{
    zsAusfuehren('UPDATE ereignis SET fertig = 1 WHERE id = ?', [$id]);
}

function zsEreignisFreigeben(string $id): void
{
    zsAusfuehren('DELETE FROM ereignis WHERE id = ? AND fertig = 0', [$id]);
}

/**
 * Doppeltes Absenden erkennen. Das Formular schickt je Bestellung eine Zufallskennung mit.
 * Rückgabe: ['neu', Referenz] · ['fertig', Referenz der ersten Zustellung] · ['laeuft', Referenz]
 *
 * @return array{0:string,1:string}
 */
function zsVorgang(string $id, string $referenz): array
{
    $db = zsDb();
    if ($db === null || $id === '') {
        return ['neu', $referenz];
    }
    try {
        $jetzt = time();
        $s = $db->prepare('INSERT OR IGNORE INTO vorgang (id, referenz, begonnen) VALUES (?, ?, ?)');
        $s->execute([$id, $referenz, $jetzt]);
        if ($s->rowCount() === 1) {
            return ['neu', $referenz];
        }
        $z = zsZeile('SELECT * FROM vorgang WHERE id = ?', $id);
        if ($z === null) {
            return ['neu', $referenz];
        }
        if ((int) $z['fertig'] === 1) {
            return ['fertig', (string) $z['referenz']];
        }
        if ((int) $z['begonnen'] > $jetzt - ZS_LAUFZEIT) {
            return ['laeuft', (string) $z['referenz']];
        }
        zsAusfuehren('UPDATE vorgang SET begonnen = ? WHERE id = ?', [$jetzt, $id]);
        return ['neu', (string) $z['referenz']];
    } catch (Throwable $e) {
        return ['neu', $referenz];
    }
}

function zsVorgangFertig(string $id): void
{
    zsAusfuehren('UPDATE vorgang SET fertig = 1 WHERE id = ?', [$id]);
}

function zsVorgangFreigeben(string $id): void
{
    zsAusfuehren('DELETE FROM vorgang WHERE id = ? AND fertig = 0', [$id]);
}

/** true, solange der Schlüssel im Zeitfenster seltener als $limit vorkam; zählt dabei mit. */
function zsBremse(string $schluessel, int $limit, int $sekunden): bool
{
    $db = zsDb();
    if ($db === null) {
        return true;
    }
    try {
        $jetzt = time();
        $db->prepare('DELETE FROM bremse WHERE zeit < ?')->execute([$jetzt - 86400]);
        $s = $db->prepare('SELECT COUNT(*) FROM bremse WHERE schluessel = ? AND zeit > ?');
        $s->execute([$schluessel, $jetzt - $sekunden]);
        if ((int) $s->fetchColumn() >= $limit) {
            return false;
        }
        $db->prepare('INSERT INTO bremse (schluessel, zeit) VALUES (?, ?)')->execute([$schluessel, $jetzt]);
        return true;
    } catch (Throwable $e) {
        return true;
    }
}

function zsAusfuehren(string $sql, array $werte): void
{
    $db = zsDb();
    if ($db === null) {
        return;
    }
    try {
        $db->prepare($sql)->execute($werte);
    } catch (Throwable $e) {
        // Siehe GRUNDSATZ oben.
    }
}
