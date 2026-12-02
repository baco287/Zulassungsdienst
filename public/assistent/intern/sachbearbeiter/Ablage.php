<?php
/**
 * KI-Sachbearbeiter – Ablage: die Tabellen der Akten in der Datenbank des Assistenten.
 *
 * Dieselbe SQLite-Datei wie der E-Mail-Assistent (Speicher::db()), aber ausschließlich eigene
 * Tabellen mit dem Vorsatz „sb_“ und ein eigener Schemastand (Einstellung sb_schema). Die Tabellen
 * des E-Mail-Assistenten werden nie verändert; auch die Kosten stehen getrennt (sb_verbrauch), damit
 * die Dokumentenprüfung dessen Limits und Zähler nicht berührt.
 *
 *   sb_auftrag     ein Auftrag (Referenz aus dem Formular), mit der zuletzt berechneten Lage
 *   sb_eingang     eine Lieferung des Kunden: der Auftrag selbst oder nachgereichte Unterlagen
 *   sb_datei       eine hochgeladene Datei mit ihrem Verarbeitungsstand (das ist die Warteschlange)
 *   sb_dokument    ein in einer Datei erkanntes Dokument (eine PDF kann mehrere enthalten)
 *   sb_feld        eine ausgelesene Angabe: Wert der KI, aktueller Wert, Stand, Fundstelle
 *   sb_klaerung    von einem Mitarbeiter geklärte Widersprüche
 *   sb_protokoll   wer hat wann was angesehen, bestätigt, geändert (Korrekturen mit altem und neuem Wert)
 *   sb_verbrauch   eine Zeile je Claude-Aufruf mit Token-Zahlen und Kosten
 *   sb_lauf        Verarbeitungsläufe
 *
 * ERGEBNISSE GETRENNT VOM DOKUMENT: Die Originale liegen verschlüsselt im Tresor, die Ergebnisse
 * hier. Der Wert der KI (wert_ki) bleibt immer erhalten; was ein Mitarbeiter ändert, steht in wert
 * und zusätzlich im Protokoll. Das vollständige, unveränderte Ergebnis der KI steht außerdem je
 * Datei in sb_datei.ergebnis_ki – daraus (und nie aus den von Menschen bearbeiteten Zeilen) wird
 * das Ergebnis übernommen, wenn dieselbe Datei noch einmal hochgeladen wird.
 *
 * LÖSCHFRIST: Jeder Auftrag trägt loeschen_ab. Danach verschwinden Dateien, Angaben und Protokoll-
 * inhalte vollständig (raeumeAuf); übrig bleiben nur Kostenzeilen und Protokollzeilen ohne Inhalt.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Speicher;
use KZP\Assistent\Umgebung;

final class Ablage
{
    public const SCHEMA = 2;

    /** Auslieferungszustand der Einstellungen (alle als Text, in der Tabelle einstellung des Assistenten). */
    public const STANDARD = [
        'sb_ki_aktiv'            => '0',                 // KI-Auswertung: ausgeliefert wird ausgeschaltet
        'sb_limit_monat_usd'     => '5',                 // eigenes Monatslimit der Dokumentenprüfung
        'sb_limit_tag_usd'       => '1',
        'sb_modell'              => 'claude-haiku-5-5',  // Modell für die Auswertung
        'sb_nachlesen'           => '1',                 // unsichere Kernangaben einmal mit dem stärkeren Modell nachlesen
        'sb_vorfilter'           => '1',                 // Ausweise am Kleinbild erkennen, bevor das Bild in voller Größe an die KI geht
        'sb_pdf_ki'              => '0',                 // PDF-Dateien an die KI geben? Aus: Für PDFs gibt es keinen Ausweis-Vorfilter
        'sb_aufbewahrung_tage'   => '30',                // Akte samt Dokumenten wird so viele Tage nach Eingang gelöscht
        'sb_nach_abschluss_tage' => '7',                 // … oder so viele Tage nach Abschluss der Prüfung, was früher ist
    ];

    /** Längste Aufbewahrung, die sich einstellen lässt. */
    public const AUFBEWAHRUNG_HOECHSTENS_TAGE = 90;

    /** Stände einer Datei in der Warteschlange. */
    public const DATEI_WARTET = 'wartet';
    public const DATEI_FERTIG = 'fertig';
    public const DATEI_MANUELL = 'manuell';
    public const DATEI_FEHLER = 'fehler';

    private static string $bereitFuer = '';

    public static function db(): \PDO
    {
        $db = Speicher::db();
        $ordner = Umgebung::datenOrdner();
        if (self::$bereitFuer !== $ordner) {
            self::schema($db);
            self::$bereitFuer = $ordner;
        }
        return $db;
    }

    // -- Lesen ohne offenen Cursor -------------------------------------------

    /**
     * Erste Zeile einer Abfrage oder null. Die Abfrage wird dabei vollständig abgeholt: Ein nur
     * halb gelesenes Ergebnis hielte einen Lese-Schnappschuss offen, und ein anschließendes
     * BEGIN IMMEDIATE scheiterte dann mit „database is locked“, sobald ein anderer Prozess
     * dazwischen geschrieben hat.
     *
     * @param list<scalar|null> $werte
     * @return array<string,mixed>|null
     */
    public static function eine(string $sql, array $werte = []): ?array
    {
        $zeilen = self::alle(self::db(), $sql, $werte);
        return $zeilen[0] ?? null;
    }

    /**
     * Erste Spalte der ersten Zeile; false, wenn es keine Zeile gibt.
     *
     * @param list<scalar|null> $werte
     */
    public static function wert(string $sql, array $werte = []): mixed
    {
        $zeile = self::eine($sql, $werte);
        return $zeile === null ? false : reset($zeile);
    }

    /**
     * @param list<scalar|null> $werte
     * @return list<array<string,mixed>>
     */
    private static function alle(\PDO $db, string $sql, array $werte = []): array
    {
        $stmt = $db->prepare($sql);
        $stmt->execute($werte);
        $zeilen = $stmt->fetchAll(\PDO::FETCH_ASSOC);
        $stmt->closeCursor();
        return $zeilen;
    }

    // -- Einstellungen --------------------------------------------------------

    public static function einstellung(string $schluessel): string
    {
        $stmt = self::db()->prepare('SELECT wert FROM einstellung WHERE schluessel = ?');
        $stmt->execute([$schluessel]);
        $wert = $stmt->fetchColumn();
        return $wert === false ? (self::STANDARD[$schluessel] ?? '') : (string) $wert;
    }

    public static function setze(string $schluessel, string $wert, string $von): void
    {
        if (!array_key_exists($schluessel, self::STANDARD)) {
            throw new \InvalidArgumentException('Unbekannte Einstellung.');
        }
        Speicher::setze($schluessel, $wert, $von);
    }

    /** Einstellung als Zahl ≥ 0; Unlesbares zählt als Standard. */
    public static function zahl(string $schluessel): float
    {
        $wert = str_replace(',', '.', trim(self::einstellung($schluessel)));
        if (!is_numeric($wert)) {
            $wert = self::STANDARD[$schluessel] ?? '0';
        }
        return max(0.0, (float) $wert);
    }

    public static function aufbewahrungTage(): int
    {
        $tage = (int) self::zahl('sb_aufbewahrung_tage');
        return max(1, min($tage > 0 ? $tage : (int) self::STANDARD['sb_aufbewahrung_tage'], self::AUFBEWAHRUNG_HOECHSTENS_TAGE));
    }

    /**
     * Löschfrist, wenn eine Prüfung wieder geöffnet wird oder Unterlagen nachkommen: die übliche
     * Frist ab Eingang, mindestens aber noch eine Woche zum Bearbeiten – und nie länger als
     * AUFBEWAHRUNG_HOECHSTENS_TAGE nach dem Eingang des Auftrags.
     */
    public static function fristNachOeffnen(int $eingangAm, int $jetzt): int
    {
        $frist = max($eingangAm + self::aufbewahrungTage() * 86400, $jetzt + 7 * 86400);
        $frist = min($frist, $eingangAm + self::AUFBEWAHRUNG_HOECHSTENS_TAGE * 86400);
        return max($frist, $jetzt + 3600);
    }

    // -- Protokoll -------------------------------------------------------------

    /**
     * Schreibt eine Protokollzeile. $mehr: datei_id, feld, alt, neu, notiz. Ein Fehler beim
     * Protokollieren bricht den Vorgang nicht ab – außer dort, wo der Aufrufer es verlangt
     * ($pflicht = true: Korrekturen ohne Protokoll gibt es nicht).
     *
     * @param array<string,mixed> $mehr
     */
    public static function protokoll(string $art, ?int $auftragId, string $nutzer, array $mehr = [], bool $pflicht = false): void
    {
        try {
            self::db()->prepare(
                'INSERT INTO sb_protokoll (zeit, auftrag_id, datei_id, feld, art, nutzer, alt, neu, notiz) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                Umgebung::jetzt(),
                $auftragId,
                isset($mehr['datei_id']) ? (int) $mehr['datei_id'] : null,
                mb_substr((string) ($mehr['feld'] ?? ''), 0, 60),
                mb_substr($art, 0, 40),
                mb_substr($nutzer, 0, 200),
                mb_substr((string) ($mehr['alt'] ?? ''), 0, 300),
                mb_substr((string) ($mehr['neu'] ?? ''), 0, 300),
                mb_substr((string) ($mehr['notiz'] ?? ''), 0, 500),
            ]);
        } catch (\Throwable $fehler) {
            if ($pflicht) {
                throw $fehler;
            }
            error_log('KI-Sachbearbeiter: Protokoll nicht gespeichert (' . $fehler::class . ')');
        }
    }

    // -- Eingänge einsortieren -------------------------------------------------

    /**
     * Sortiert einen Eingang aus dem Eingangsordner ein: Auftrag finden oder anlegen, Lieferung
     * und Dateien eintragen, die verschlüsselten Dateien in die Akte legen. Erst wenn alles in der
     * Datenbank steht, verschwindet der Eingang – bricht der Lauf vorher ab, beginnt der nächste
     * von vorn, ohne etwas doppelt anzulegen (sb_eingang.spool ist eindeutig).
     *
     * @return int|null Nummer des Auftrags; null, wenn der Eingang (noch) nicht lesbar ist
     */
    public static function sortiereEin(string $spool): ?int
    {
        $kopf = Annahme::kopf($spool);
        if ($kopf === null) {
            return null;
        }
        $db = self::db();
        $jetzt = Umgebung::jetzt();

        $schonDa = self::wert('SELECT auftrag_id FROM sb_eingang WHERE spool = ?', [$spool]);
        if ($schonDa !== false) {
            Annahme::entferne($spool);
            return (int) $schonDa;
        }

        $eingangAm = (int) ($kopf['eingang_am'] ?? $jetzt) ?: $jetzt;
        $art = in_array($kopf['art'] ?? '', ['auftrag', 'unterlagen', 'test'], true) ? (string) $kopf['art'] : 'auftrag';
        $referenz = (string) ($kopf['referenz'] ?? '');
        if ($referenz === '') {
            return null;
        }

        $wiederGeoeffnet = false;
        $db->exec('BEGIN IMMEDIATE');
        try {
            $vorhanden = self::eine('SELECT id, status, eingang_am FROM sb_auftrag WHERE referenz = ?', [$referenz]);
            if ($vorhanden === null) {
                $vorgang = Matrix::vorgangFuer((string) ($kopf['leistung_slug'] ?? ''), (string) ($kopf['leistung'] ?? ''));
                $db->prepare(
                    'INSERT INTO sb_auftrag (referenz, vorgang, vorgang_quelle, leistung, kundenart, name, email, telefon, plz, ort,
                         fahrzeug, anmerkung, eingang_am, status, lage, hat_wartend, loeschen_ab, test, erstellt_am, aktualisiert_am)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([
                    $referenz, $vorgang, $vorgang === '' ? '' : 'formular', (string) ($kopf['leistung'] ?? ''),
                    (string) ($kopf['kundenart'] ?? 'privat'), (string) ($kopf['name'] ?? ''), (string) ($kopf['email'] ?? ''),
                    (string) ($kopf['telefon'] ?? ''), (string) ($kopf['plz'] ?? ''), (string) ($kopf['ort'] ?? ''),
                    (string) ($kopf['fahrzeug'] ?? ''), (string) ($kopf['anmerkung'] ?? ''), $eingangAm, 'offen', 'nicht_analysiert', 1,
                    $eingangAm + self::aufbewahrungTage() * 86400, $art === 'test' ? 1 : 0, $jetzt, $jetzt,
                ]);
                $auftragId = (int) $db->lastInsertId();
            } else {
                $auftragId = (int) $vorhanden['id'];
                $wiederGeoeffnet = (string) $vorhanden['status'] !== 'offen';
                // Neue Unterlagen: Eine abgeschlossene Prüfung ist wieder offen, und die Löschfrist lässt
                // Zeit zum Bearbeiten (nach dem Abschluss war sie auf wenige Tage verkürzt).
                $db->prepare("UPDATE sb_auftrag SET status = 'offen', abgeschlossen_von = '', abgeschlossen_am = 0, loeschen_ab = ?, aktualisiert_am = ? WHERE id = ?")
                    ->execute([self::fristNachOeffnen((int) $vorhanden['eingang_am'], $jetzt), $jetzt, $auftragId]);
            }

            $db->prepare(
                'INSERT INTO sb_eingang (auftrag_id, spool, art, name, email, telefon, referenz_angabe, dateien, eingang_am) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                $auftragId, $spool, $art, (string) ($kopf['name'] ?? ''), (string) ($kopf['email'] ?? ''), (string) ($kopf['telefon'] ?? ''),
                (string) ($kopf['referenz_angabe'] ?? ''), count($kopf['dateien']), $eingangAm,
            ]);
            $eingangId = (int) $db->lastInsertId();

            foreach ($kopf['dateien'] as $datei) {
                if (!is_array($datei)) {
                    continue;
                }
                $quelle = Annahme::dateiPfad($spool, (int) ($datei['nr'] ?? 0));
                $da = is_file($quelle);
                $db->prepare(
                    'INSERT INTO sb_datei (auftrag_id, eingang_id, name, mime, bytes, sha256, status, status_grund, erstellt_am, aktualisiert_am)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([
                    $auftragId, $eingangId, (string) ($datei['name'] ?? ''), (string) ($datei['mime'] ?? ''), (int) ($datei['bytes'] ?? 0),
                    (string) ($datei['sha256'] ?? ''), $da ? self::DATEI_WARTET : self::DATEI_FEHLER, $da ? '' : 'datei_fehlt', $jetzt, $jetzt,
                ]);
                $dateiId = (int) $db->lastInsertId();
                if ($da && !@copy($quelle, Tresor::pfad($auftragId, $dateiId))) {
                    throw new \RuntimeException('Datei kann nicht in die Akte gelegt werden.');
                }
                if ($da) {
                    @chmod(Tresor::pfad($auftragId, $dateiId), 0600);
                }
            }
            $db->exec('COMMIT');
        } catch (\Throwable $fehler) {
            $db->exec('ROLLBACK');
            throw $fehler;
        }
        Annahme::entferne($spool);
        self::protokoll($art === 'unterlagen' ? 'unterlagen_eingegangen' : 'auftrag_eingegangen', $auftragId, 'system', ['notiz' => count($kopf['dateien']) . ' Datei(en)']);
        if ($wiederGeoeffnet) {
            self::protokoll('wieder_geoeffnet', $auftragId, 'system', ['notiz' => 'neue Unterlagen eingegangen']);
        }
        return $auftragId;
    }

    // -- Lesen -----------------------------------------------------------------

    /** @return array<string,mixed>|null */
    public static function auftrag(int $id): ?array
    {
        $stmt = self::db()->prepare('SELECT * FROM sb_auftrag WHERE id = ?');
        $stmt->execute([$id]);
        $zeile = $stmt->fetch();
        return is_array($zeile) ? $zeile : null;
    }

    /** @return array<string,mixed>|null */
    public static function datei(int $id): ?array
    {
        $stmt = self::db()->prepare('SELECT * FROM sb_datei WHERE id = ?');
        $stmt->execute([$id]);
        $zeile = $stmt->fetch();
        return is_array($zeile) ? $zeile : null;
    }

    /** @return list<array<string,mixed>> */
    public static function dateien(int $auftragId): array
    {
        $stmt = self::db()->prepare('SELECT * FROM sb_datei WHERE auftrag_id = ? ORDER BY id');
        $stmt->execute([$auftragId]);
        return $stmt->fetchAll();
    }

    /** @return list<array<string,mixed>> */
    public static function dokumente(int $auftragId): array
    {
        $stmt = self::db()->prepare('SELECT * FROM sb_dokument WHERE auftrag_id = ? ORDER BY datei_id, id');
        $stmt->execute([$auftragId]);
        return $stmt->fetchAll();
    }

    /** @return list<array<string,mixed>> */
    public static function felder(int $auftragId): array
    {
        $stmt = self::db()->prepare('SELECT * FROM sb_feld WHERE auftrag_id = ? ORDER BY dokument_id, id');
        $stmt->execute([$auftragId]);
        return $stmt->fetchAll();
    }

    // -- Warteschlange ---------------------------------------------------------

    /**
     * Belegt eine wartende Datei für $sekunden. true = dieser Aufruf darf sie verarbeiten. Die
     * Bedingung steht im UPDATE selbst: Zwei gleichzeitige Läufe bekommen nie beide den Zuschlag,
     * und damit wird keine Datei doppelt an die KI geschickt.
     *
     * Mit dem Belegen zählt der Anlauf (versuche + 1) – also BEVOR etwas passiert. Stürzt der
     * Prozess mitten in der Arbeit ab (Speicher, Zeitlimit des Servers), ist der Anlauf trotzdem
     * gezählt, und die Datei blockiert die Warteschlange nicht endlos. Wer die Datei geordnet
     * zurückgibt, ohne dass etwas schiefging, nimmt den Anlauf wieder zurück (gibDateiZurueck).
     */
    public static function belegeDatei(int $id, int $sekunden = 180): bool
    {
        $jetzt = Umgebung::jetzt();
        $stmt = self::db()->prepare(
            'UPDATE sb_datei SET in_arbeit_bis = ?, versuche = versuche + 1, aktualisiert_am = ? WHERE id = ? AND status = ? AND COALESCE(in_arbeit_bis, 0) <= ?'
        );
        $stmt->execute([$jetzt + max(1, $sekunden), $jetzt, $id, self::DATEI_WARTET, $jetzt]);
        return $stmt->rowCount() === 1;
    }

    /**
     * Gibt eine belegte Datei geordnet in die Warteschlange zurück (KI aus, Limit erreicht, Zeit
     * des Laufs um): Der gezählte Anlauf gilt nicht als Fehlversuch.
     */
    public static function gibDateiZurueck(int $id, string $grund): void
    {
        self::db()->prepare(
            'UPDATE sb_datei SET status_grund = ?, in_arbeit_bis = 0, versuche = MAX(0, versuche - 1), aktualisiert_am = ? WHERE id = ? AND status = ?'
        )->execute([mb_substr($grund, 0, 60), Umgebung::jetzt(), $id, self::DATEI_WARTET]);
    }

    /**
     * Setzt Stand und Grund einer Datei und gibt sie frei.
     *
     * @param array<string,scalar|null> $weitere zusätzliche Spalten aus einer festen Liste
     */
    public static function setzeDatei(int $id, string $status, string $grund = '', array $weitere = []): void
    {
        $erlaubt = ['versuche', 'naechster_versuch', 'duplikat_von', 'schema_version', 'prompt_version', 'modell',
            'anweisungsversuch', 'seiten', 'breite', 'hoehe', 'hat_arbeitsbild', 'ergebnis_ki', 'mime'];
        $setze = ['status = ?', 'status_grund = ?', 'in_arbeit_bis = 0', 'aktualisiert_am = ?'];
        $werte = [$status, mb_substr($grund, 0, 60), Umgebung::jetzt()];
        foreach ($weitere as $spalte => $wert) {
            if (!in_array($spalte, $erlaubt, true)) {
                throw new \InvalidArgumentException('Unbekannte Spalte.');
            }
            $setze[] = $spalte . ' = ?';
            $werte[] = $wert;
        }
        $werte[] = $id;
        self::db()->prepare('UPDATE sb_datei SET ' . implode(', ', $setze) . ' WHERE id = ?')->execute($werte);
    }

    /** Entfernt alle Dokumente und Angaben einer Datei (vor einer neuen Auswertung). */
    public static function leereDatei(int $dateiId): void
    {
        $db = self::db();
        $db->prepare('DELETE FROM sb_feld WHERE dokument_id IN (SELECT id FROM sb_dokument WHERE datei_id = ?)')->execute([$dateiId]);
        $db->prepare('DELETE FROM sb_dokument WHERE datei_id = ?')->execute([$dateiId]);
    }

    // -- Löschen ---------------------------------------------------------------

    /**
     * Löscht einen Auftrag vollständig: Dateien im Tresor, Dokumente, Angaben, Lieferungen,
     * Klärungen. Protokoll- und Kostenzeilen bleiben ohne Inhalt und ohne Bezug.
     */
    public static function loescheAuftrag(int $auftragId, string $nutzer, string $grund): bool
    {
        $auftrag = self::auftrag($auftragId);
        if ($auftrag === null) {
            return false;
        }
        Tresor::loescheOrdner(Tresor::aktenOrdner($auftragId));
        $db = self::db();
        $db->exec('BEGIN IMMEDIATE');
        try {
            foreach (['sb_feld', 'sb_dokument', 'sb_datei', 'sb_eingang', 'sb_klaerung'] as $tabelle) {
                $db->prepare('DELETE FROM ' . $tabelle . ' WHERE auftrag_id = ?')->execute([$auftragId]);
            }
            $db->prepare("UPDATE sb_protokoll SET alt = '', neu = '', notiz = '', feld = '', auftrag_id = NULL, datei_id = NULL WHERE auftrag_id = ?")
                ->execute([$auftragId]);
            $db->prepare('UPDATE sb_verbrauch SET auftrag_id = NULL, datei_id = NULL WHERE auftrag_id = ?')->execute([$auftragId]);
            $db->prepare('DELETE FROM sb_auftrag WHERE id = ?')->execute([$auftragId]);
            $db->exec('COMMIT');
        } catch (\Throwable $fehler) {
            $db->exec('ROLLBACK');
            throw $fehler;
        }
        // Ohne Referenz und ohne Namen: Die Zeile sagt nur, dass und warum gelöscht wurde.
        self::protokoll('auftrag_geloescht', null, $nutzer, ['notiz' => $grund]);
        return true;
    }

    /**
     * Löschfristen: Aufträge, deren loeschen_ab erreicht ist, verschwinden vollständig. Wirkt
     * höchstens einmal je Stunde. Protokoll, Kosten und Läufe ohne Bezug bleiben gut zwei Jahre.
     *
     * @return int Zahl der gelöschten Aufträge
     */
    public static function raeumeAuf(): int
    {
        if (Speicher::zaehle('sb_aufraeumen', 3600) > 1) {
            return 0;
        }
        $db = self::db();
        $jetzt = Umgebung::jetzt();
        $stmt = $db->prepare('SELECT id FROM sb_auftrag WHERE loeschen_ab > 0 AND loeschen_ab <= ? ORDER BY id LIMIT 200');
        $stmt->execute([$jetzt]);
        $anzahl = 0;
        foreach (array_map('intval', $stmt->fetchAll(\PDO::FETCH_COLUMN)) as $id) {
            if (self::loescheAuftrag($id, 'system', 'Löschfrist erreicht')) {
                $anzahl++;
            }
        }
        $anzahl += self::raeumeVerwaistes();
        $grenze = $jetzt - Speicher::AUFBEWAHRUNG_PROTOKOLL_TAGE * 86400;
        $db->prepare('DELETE FROM sb_protokoll WHERE zeit < ?')->execute([$grenze]);
        $db->prepare('DELETE FROM sb_verbrauch WHERE zeit < ?')->execute([$grenze]);
        $db->prepare('DELETE FROM sb_lauf WHERE start < ?')->execute([$grenze]);
        $verwaist = Annahme::raeumeReste();
        if ($verwaist > 0) {
            self::protokoll('eingang_verworfen', null, 'system', ['notiz' => $verwaist . ' nicht lesbare Eingänge nach ' . Annahme::MAX_ALTER_TAGE . ' Tagen entfernt']);
        }
        if ($anzahl > 0 && !$db->inTransaction()) {
            $db->query('PRAGMA wal_checkpoint(TRUNCATE)')->fetchAll();
        }
        return $anzahl;
    }

    /**
     * Reste ohne Auftrag: Wird eine Akte gelöscht, während gerade eine ihrer Dateien verarbeitet
     * wird, können Zeilen oder ein Aktenordner neu entstehen, die zu keinem Auftrag mehr gehören –
     * und damit an keiner Löschfrist hängen. Hier verschwinden sie.
     *
     * @return int Zahl der entfernten Aktenordner
     */
    private static function raeumeVerwaistes(): int
    {
        $db = self::db();
        foreach (['sb_feld', 'sb_dokument', 'sb_datei', 'sb_eingang', 'sb_klaerung'] as $tabelle) {
            $db->exec('DELETE FROM ' . $tabelle . ' WHERE auftrag_id NOT IN (SELECT id FROM sb_auftrag)');
        }
        $db->exec("UPDATE sb_protokoll SET alt = '', neu = '', notiz = '', feld = '', auftrag_id = NULL, datei_id = NULL
                    WHERE auftrag_id IS NOT NULL AND auftrag_id NOT IN (SELECT id FROM sb_auftrag)");
        $db->exec('UPDATE sb_verbrauch SET auftrag_id = NULL, datei_id = NULL
                    WHERE auftrag_id IS NOT NULL AND auftrag_id NOT IN (SELECT id FROM sb_auftrag)');

        // Aktenordner ohne Auftrag – aber erst nach einer Stunde: Ein Eingang, der gerade einsortiert
        // wird, hat seinen Ordner schon, bevor sein Auftrag in der Datenbank sichtbar ist.
        $entfernt = 0;
        foreach (Tresor::aktenListe() as $auftragId => $geaendertAm) {
            if ($geaendertAm > time() - 3600 || self::wert('SELECT 1 FROM sb_auftrag WHERE id = ?', [$auftragId]) !== false) {
                continue;
            }
            Tresor::loescheOrdner(Tresor::ordner() . '/akten/' . $auftragId);
            $entfernt++;
        }
        if ($entfernt > 0) {
            self::protokoll('reste_entfernt', null, 'system', ['notiz' => $entfernt . ' Aktenordner ohne Auftrag entfernt']);
        }
        return $entfernt;
    }

    // -- Schema ----------------------------------------------------------------

    private static function schema(\PDO $db): void
    {
        $stand = self::alle($db, "SELECT wert FROM einstellung WHERE schluessel = 'sb_schema'");
        if ((int) ($stand[0]['wert'] ?? 0) >= self::SCHEMA) {
            return;
        }
        $db->exec('BEGIN IMMEDIATE');
        try {
            foreach (self::schemaVersion1() as $sql) {
                $db->exec($sql);
            }
            // Version 2: das unveränderte Ergebnis der KI je Datei (für die Übernahme bei identischen Dateien).
            if (!in_array('ergebnis_ki', array_column(self::alle($db, 'PRAGMA table_info(sb_datei)'), 'name'), true)) {
                $db->exec("ALTER TABLE sb_datei ADD COLUMN ergebnis_ki TEXT NOT NULL DEFAULT ''");
            }
            $db->prepare(
                "INSERT INTO einstellung (schluessel, wert, geaendert_am, geaendert_von) VALUES ('sb_schema', ?, ?, 'system')
                 ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert, geaendert_am = excluded.geaendert_am"
            )->execute([(string) self::SCHEMA, Umgebung::jetzt()]);
            $db->exec('COMMIT');
        } catch (\Throwable $fehler) {
            $db->exec('ROLLBACK');
            throw $fehler;
        }
    }

    /** @return string[] */
    private static function schemaVersion1(): array
    {
        return [
            "CREATE TABLE IF NOT EXISTS sb_auftrag (
                id                INTEGER PRIMARY KEY AUTOINCREMENT,
                referenz          TEXT    NOT NULL UNIQUE,
                vorgang           TEXT    NOT NULL DEFAULT '',
                vorgang_quelle    TEXT    NOT NULL DEFAULT '',
                leistung          TEXT    NOT NULL DEFAULT '',
                kundenart         TEXT    NOT NULL DEFAULT 'privat',
                name              TEXT    NOT NULL DEFAULT '',
                email             TEXT    NOT NULL DEFAULT '',
                telefon           TEXT    NOT NULL DEFAULT '',
                plz               TEXT    NOT NULL DEFAULT '',
                ort               TEXT    NOT NULL DEFAULT '',
                fahrzeug          TEXT    NOT NULL DEFAULT '',
                anmerkung         TEXT    NOT NULL DEFAULT '',
                eingang_am        INTEGER NOT NULL DEFAULT 0,
                status            TEXT    NOT NULL DEFAULT 'offen',
                lage              TEXT    NOT NULL DEFAULT 'nicht_analysiert',
                hat_wartend       INTEGER NOT NULL DEFAULT 0,
                hat_fehlend       INTEGER NOT NULL DEFAULT 0,
                hat_widerspruch   INTEGER NOT NULL DEFAULT 0,
                hat_manuell       INTEGER NOT NULL DEFAULT 0,
                bewertung         TEXT    NOT NULL DEFAULT '',
                bewertet_am       INTEGER NOT NULL DEFAULT 0,
                gesehen_am        INTEGER NOT NULL DEFAULT 0,
                abgeschlossen_von TEXT    NOT NULL DEFAULT '',
                abgeschlossen_am  INTEGER NOT NULL DEFAULT 0,
                loeschen_ab       INTEGER NOT NULL DEFAULT 0,
                test              INTEGER NOT NULL DEFAULT 0,
                erstellt_am       INTEGER NOT NULL DEFAULT 0,
                aktualisiert_am   INTEGER NOT NULL DEFAULT 0
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_auftrag_eingang ON sb_auftrag (eingang_am)',
            'CREATE INDEX IF NOT EXISTS idx_sb_auftrag_lage    ON sb_auftrag (status, lage)',
            'CREATE INDEX IF NOT EXISTS idx_sb_auftrag_frist   ON sb_auftrag (loeschen_ab)',

            "CREATE TABLE IF NOT EXISTS sb_eingang (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                auftrag_id      INTEGER NOT NULL,
                spool           TEXT    NOT NULL UNIQUE,
                art             TEXT    NOT NULL DEFAULT 'auftrag',
                name            TEXT    NOT NULL DEFAULT '',
                email           TEXT    NOT NULL DEFAULT '',
                telefon         TEXT    NOT NULL DEFAULT '',
                referenz_angabe TEXT    NOT NULL DEFAULT '',
                dateien         INTEGER NOT NULL DEFAULT 0,
                eingang_am      INTEGER NOT NULL DEFAULT 0
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_eingang_auftrag ON sb_eingang (auftrag_id)',

            "CREATE TABLE IF NOT EXISTS sb_datei (
                id                INTEGER PRIMARY KEY AUTOINCREMENT,
                auftrag_id        INTEGER NOT NULL,
                eingang_id        INTEGER NOT NULL,
                name              TEXT    NOT NULL DEFAULT '',
                mime              TEXT    NOT NULL DEFAULT '',
                bytes             INTEGER NOT NULL DEFAULT 0,
                sha256            TEXT    NOT NULL DEFAULT '',
                seiten            INTEGER NOT NULL DEFAULT 0,
                breite            INTEGER NOT NULL DEFAULT 0,
                hoehe             INTEGER NOT NULL DEFAULT 0,
                hat_arbeitsbild   INTEGER NOT NULL DEFAULT 0,
                status            TEXT    NOT NULL DEFAULT 'wartet',
                status_grund      TEXT    NOT NULL DEFAULT '',
                versuche          INTEGER NOT NULL DEFAULT 0,
                naechster_versuch INTEGER NOT NULL DEFAULT 0,
                in_arbeit_bis     INTEGER NOT NULL DEFAULT 0,
                duplikat_von      INTEGER NOT NULL DEFAULT 0,
                schema_version    TEXT    NOT NULL DEFAULT '',
                prompt_version    TEXT    NOT NULL DEFAULT '',
                modell            TEXT    NOT NULL DEFAULT '',
                anweisungsversuch INTEGER NOT NULL DEFAULT 0,
                erstellt_am       INTEGER NOT NULL DEFAULT 0,
                aktualisiert_am   INTEGER NOT NULL DEFAULT 0
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_datei_auftrag ON sb_datei (auftrag_id)',
            'CREATE INDEX IF NOT EXISTS idx_sb_datei_status  ON sb_datei (status, naechster_versuch)',
            'CREATE INDEX IF NOT EXISTS idx_sb_datei_hash    ON sb_datei (sha256)',

            "CREATE TABLE IF NOT EXISTS sb_dokument (
                id               INTEGER PRIMARY KEY AUTOINCREMENT,
                datei_id         INTEGER NOT NULL,
                auftrag_id       INTEGER NOT NULL,
                art              TEXT    NOT NULL,
                art_ki           TEXT    NOT NULL DEFAULT '',
                art_quelle       TEXT    NOT NULL DEFAULT 'ki',
                seiten           TEXT    NOT NULL DEFAULT '',
                erkennung        TEXT    NOT NULL DEFAULT '',
                bildqualitaet    TEXT    NOT NULL DEFAULT '',
                vollstaendig     INTEGER NOT NULL DEFAULT 1,
                auffaelligkeiten TEXT    NOT NULL DEFAULT '[]',
                geaendert_von    TEXT    NOT NULL DEFAULT '',
                geaendert_am     INTEGER NOT NULL DEFAULT 0,
                erstellt_am      INTEGER NOT NULL DEFAULT 0
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_dokument_auftrag ON sb_dokument (auftrag_id)',
            'CREATE INDEX IF NOT EXISTS idx_sb_dokument_datei   ON sb_dokument (datei_id)',

            "CREATE TABLE IF NOT EXISTS sb_feld (
                id             INTEGER PRIMARY KEY AUTOINCREMENT,
                dokument_id    INTEGER NOT NULL,
                auftrag_id     INTEGER NOT NULL,
                name           TEXT    NOT NULL,
                wert           TEXT    NOT NULL DEFAULT '',
                wert_ki        TEXT    NOT NULL DEFAULT '',
                lesbarkeit_ki  TEXT    NOT NULL DEFAULT '',
                fundstelle     TEXT    NOT NULL DEFAULT '',
                status         TEXT    NOT NULL DEFAULT 'erkannt',
                format_ok      INTEGER NOT NULL DEFAULT 1,
                format_hinweis TEXT    NOT NULL DEFAULT '',
                geprueft_von   TEXT    NOT NULL DEFAULT '',
                geprueft_am    INTEGER NOT NULL DEFAULT 0,
                erstellt_am    INTEGER NOT NULL DEFAULT 0,
                UNIQUE (dokument_id, name)
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_feld_auftrag ON sb_feld (auftrag_id)',

            "CREATE TABLE IF NOT EXISTS sb_klaerung (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                auftrag_id INTEGER NOT NULL,
                schluessel TEXT    NOT NULL,
                notiz      TEXT    NOT NULL DEFAULT '',
                von        TEXT    NOT NULL DEFAULT '',
                am         INTEGER NOT NULL DEFAULT 0,
                UNIQUE (auftrag_id, schluessel)
            )",

            "CREATE TABLE IF NOT EXISTS sb_protokoll (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                zeit       INTEGER NOT NULL,
                auftrag_id INTEGER,
                datei_id   INTEGER,
                feld       TEXT    NOT NULL DEFAULT '',
                art        TEXT    NOT NULL,
                nutzer     TEXT    NOT NULL DEFAULT '',
                alt        TEXT    NOT NULL DEFAULT '',
                neu        TEXT    NOT NULL DEFAULT '',
                notiz      TEXT    NOT NULL DEFAULT ''
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_protokoll_auftrag ON sb_protokoll (auftrag_id, zeit)',
            'CREATE INDEX IF NOT EXISTS idx_sb_protokoll_zeit    ON sb_protokoll (zeit)',

            "CREATE TABLE IF NOT EXISTS sb_verbrauch (
                id                 INTEGER PRIMARY KEY AUTOINCREMENT,
                zeit               INTEGER NOT NULL,
                zweck              TEXT    NOT NULL DEFAULT 'auswertung',
                modell             TEXT    NOT NULL DEFAULT '',
                auftrag_id         INTEGER,
                datei_id           INTEGER,
                request_id         TEXT    NOT NULL DEFAULT '',
                input_tokens       INTEGER NOT NULL DEFAULT 0,
                cache_schreiben_5m INTEGER NOT NULL DEFAULT 0,
                cache_schreiben_1h INTEGER NOT NULL DEFAULT 0,
                cache_lesen        INTEGER NOT NULL DEFAULT 0,
                output_tokens      INTEGER NOT NULL DEFAULT 0,
                denk_tokens        INTEGER NOT NULL DEFAULT 0,
                kosten_mikro_usd   INTEGER NOT NULL DEFAULT 0,
                geschaetzt         INTEGER NOT NULL DEFAULT 0,
                stop_reason        TEXT    NOT NULL DEFAULT '',
                http_status        INTEGER NOT NULL DEFAULT 0,
                dauer_ms           INTEGER NOT NULL DEFAULT 0,
                fehler             TEXT    NOT NULL DEFAULT ''
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_verbrauch_zeit ON sb_verbrauch (zeit)',

            "CREATE TABLE IF NOT EXISTS sb_lauf (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                start       INTEGER NOT NULL DEFAULT 0,
                ende        INTEGER NOT NULL DEFAULT 0,
                ausloeser   TEXT    NOT NULL DEFAULT '',
                eingaenge   INTEGER NOT NULL DEFAULT 0,
                dateien     INTEGER NOT NULL DEFAULT 0,
                ki_aufrufe  INTEGER NOT NULL DEFAULT 0,
                fehler      INTEGER NOT NULL DEFAULT 0,
                hinweis     TEXT    NOT NULL DEFAULT ''
            )",
            'CREATE INDEX IF NOT EXISTS idx_sb_lauf_start ON sb_lauf (start)',
        ];
    }
}
