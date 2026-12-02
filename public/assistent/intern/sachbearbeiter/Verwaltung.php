<?php
/**
 * KI-Sachbearbeiter – Verwaltung: alles, was der Admin-Bereich liest und tut.
 *
 * Login, CSRF-Schutz und JSON-Ausgabe kommen vom Assistenten (Admin.php) – derselbe Zugang wie
 * /assistent/ und /analytics/. Diese Klasse liefert die Auskünfte (daten.php) und führt die
 * Aktionen aus (aktion.php).
 *
 * WER HAT WAS GETAN: Der Login ist für alle gleich. Wie im E-Mail-Assistenten nennt die Oberfläche
 * deshalb bei jeder Aktion den Namen der Person am Bildschirm („bearbeiter“); gespeichert wird
 * „<login>:<name>“. Ohne Namen gibt es keine Bestätigung, keine Korrektur und keinen Abschluss.
 *
 * JEDE ÄNDERUNG STEHT IM PROTOKOLL – bei Korrekturen mit altem und neuem Wert, und zwar in
 * derselben Transaktion wie die Änderung selbst. Der von der KI gelesene Wert (wert_ki) bleibt
 * dabei immer erhalten. Auch das Öffnen einer Akte und das Ansehen eines Dokuments wird vermerkt
 * (je Person und Stunde einmal).
 *
 * GRENZEN DER KI: Nichts hier lässt die KI etwas entscheiden. Abschließen kann nur ein Mensch,
 * und nur, wenn Akte::hindernisse() leer ist (keine offenen Widersprüche, nichts wartet, nichts
 * fehlt, jede Pflichtunterlage und jede Kernangabe von einem Menschen bestätigt).
 *
 * GLEICHZEITIGE ZUGRIFFE: Jede Änderung an einem Auftrag läuft durch inTransaktion() – der Stand
 * des Auftrags wird erst innerhalb der Schreib-Transaktion geprüft. Bestätigungen schicken mit,
 * was die Person gesehen hat; steht inzwischen etwas anderes da, wird nichts bestätigt.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Admin;
use KZP\Assistent\Claude;
use KZP\Assistent\Speicher;
use KZP\Assistent\Umgebung;

final class Verwaltung
{
    public const SEITENGROESSE = 25;

    /** Listen des Admin-Bereichs: Name und Bedingung (feste Texte, keine Eingaben). */
    public const FILTER = [
        'offen'            => ['name' => 'Alle offenen',            'sql' => "status = 'offen'"],
        'neu'              => ['name' => 'Neu',                     'sql' => "status = 'offen' AND gesehen_am = 0"],
        'nicht_analysiert' => ['name' => 'Noch nicht analysiert',   'sql' => "status = 'offen' AND hat_wartend = 1"],
        'vorgeprueft'      => ['name' => 'Vorgeprüft',              'sql' => "status = 'offen' AND lage = 'vorgeprueft'"],
        'unvollstaendig'   => ['name' => 'Unvollständig',           'sql' => "status = 'offen' AND hat_fehlend = 1"],
        'widerspruch'      => ['name' => 'Mit Widerspruch',         'sql' => "status = 'offen' AND hat_widerspruch = 1"],
        'mitarbeiter'      => ['name' => 'Mitarbeiter prüft',       'sql' => "status = 'offen' AND hat_manuell = 1"],
        'abgeschlossen'    => ['name' => 'Abgeschlossen',           'sql' => "status = 'abgeschlossen'"],
    ];

    /** Einstellungen, die die Oberfläche ändern darf. Limits höchstens 50 USD: Das Guthaben ist geteilt. */
    public const EINSTELLUNGEN = [
        'sb_limit_monat_usd'     => ['art' => 'betrag',   'min' => 0, 'max' => 50],
        'sb_limit_tag_usd'       => ['art' => 'betrag',   'min' => 0, 'max' => 50],
        'sb_modell'              => ['art' => 'auswahl',  'werte' => Leser::MODELLE],
        'sb_nachlesen'           => ['art' => 'schalter'],
        'sb_vorfilter'           => ['art' => 'schalter'],
        'sb_pdf_ki'              => ['art' => 'schalter'],
        'sb_aufbewahrung_tage'   => ['art' => 'ganzzahl', 'min' => 1, 'max' => Ablage::AUFBEWAHRUNG_HOECHSTENS_TAGE],
        'sb_nach_abschluss_tage' => ['art' => 'ganzzahl', 'min' => 0, 'max' => 30],
    ];

    private const MODELL_NAMEN = [
        'claude-haiku-5-5'  => 'Claude Haiku 5.5 (günstig, Standard)',
        'claude-sonnet-5-5' => 'Claude Sonnet 5.5 (genauer, rund 20-mal teurer)',
    ];

    /** Hat der Zeitauftrag länger nicht geprüft, meldet es die Oberfläche (GitHub startet ihn nur einige Male am Tag). */
    private const ZEITAUFTRAG_PAUSE_SEK = 26 * 3600;

    /** Die Seite stößt das Abholen höchstens so oft an (Sekunden). */
    private const ABHOLEN_ABSTAND_SEK = 30;

    private const ZWECK_NAMEN = ['vorfilter' => 'Vorfilter (Ausweis?)', 'auswertung' => 'Auswertung', 'nachlesen' => 'Nachlesen (stärkeres Modell)', 'test' => 'Test'];

    // -- Auskünfte -------------------------------------------------------------

    /** Kopf der Oberfläche: Zustand, Zähler je Liste, Einstellungen, CSRF-Token. */
    public static function start(string $login): array
    {
        $db = Ablage::db();
        $jetzt = Umgebung::jetzt();
        // Die Löschfrist soll auch gelten, wenn der Zeitauftrag einmal ausfällt: Beim Öffnen des
        // Admin-Bereichs läuft der Löschlauf mit (wirkt höchstens einmal je Stunde).
        try {
            Ablage::raeumeAuf();
        } catch (\Throwable $e) {
            Admin::protokolliere($e);
        }
        $zaehler = [];
        foreach (self::FILTER as $schluessel => $filter) {
            $zaehler[$schluessel] = (int) $db->query('SELECT COUNT(*) FROM sb_auftrag WHERE ' . $filter['sql'])->fetchColumn();
        }
        $lauf = $db->query('SELECT start, ende, ausloeser, hinweis FROM sb_lauf ORDER BY id DESC LIMIT 1')->fetch();
        if (is_array($lauf) && (int) $lauf['ende'] === 0) {
            // Ein Lauf ohne Ende läuft noch – oder ist abgebrochen (Speicher, Zeitlimit des Servers).
            $lauf['hinweis'] = (int) $lauf['start'] < $jetzt - 300 ? 'nicht zu Ende gelaufen' : 'läuft gerade';
        }
        $cron = $db->query("SELECT MAX(start) FROM sb_lauf WHERE ausloeser = 'cron'")->fetchColumn();
        $annahme = Annahme::eingeschaltet();
        $stand = Kosten::stand();

        $satz = match (true) {
            !$annahme && !$stand['ki_aktiv'] => 'Ausgeschaltet. Es werden keine Aufträge übernommen und nichts geht an die KI.',
            !$annahme => 'Die Annahme ist aus: Neue Aufträge aus dem Formular werden nicht übernommen.',
            !$stand['ki_aktiv'] => 'Aufträge werden übernommen, aber nicht automatisch ausgewertet (KI aus) – Bearbeitung von Hand.',
            !$stand['bereit'] => 'Aufträge werden übernommen. ' . $stand['grund_text'] . ' Bis dahin Bearbeitung von Hand.',
            default => 'Aktiv: Neue Aufträge werden übernommen und vorgeprüft.',
        };

        $einstellungen = [];
        foreach (array_keys(self::EINSTELLUNGEN) as $schluessel) {
            $einstellungen[$schluessel] = Ablage::einstellung($schluessel);
        }

        return [
            'ok' => true,
            'csrf' => Admin::csrfToken($login),
            'satz' => $satz,
            'annahme' => $annahme,
            'ki' => $stand,
            'zaehler' => $zaehler,
            'filter' => array_map(static fn (array $f): string => $f['name'], self::FILTER),
            'eingang_wartend' => count(Annahme::wartende()),
            'letzter_lauf' => is_array($lauf) ? ['start' => (int) $lauf['start'], 'hinweis' => (string) $lauf['hinweis']] : null,
            // GitHub startet den Zeitauftrag nur einige Male am Tag – auffällig ist erst mehr als ein Tag Pause.
            'zeitauftrag_laeuft' => $cron !== null && $cron !== false && (int) $cron > $jetzt - self::ZEITAUFTRAG_PAUSE_SEK,
            // Liegt etwas bereit, holt die Seite es selbst ab (Aktion „abholen“) – ohne auf den Zeitauftrag zu warten.
            'abholen_noetig' => self::abholenNoetig(),
            'einstellungen' => $einstellungen,
            'modelle' => self::MODELL_NAMEN,
            'testauftrag_moeglich' => Testdaten::verfuegbar(),
            'aufbewahrung_hoechstens' => Ablage::AUFBEWAHRUNG_HOECHSTENS_TAGE,
        ];
    }

    /** Eine Seite der Auftragsliste, neueste zuerst. */
    public static function liste(string $filter, int $seite): array
    {
        $filter = isset(self::FILTER[$filter]) ? $filter : 'offen';
        $seite = max(1, min(10000, $seite));
        $db = Ablage::db();
        $bedingung = self::FILTER[$filter]['sql'];
        $gesamt = (int) $db->query('SELECT COUNT(*) FROM sb_auftrag WHERE ' . $bedingung)->fetchColumn();
        // Hinter der letzten Seite gibt es nichts: Wer dort landet (Liste ist kürzer geworden), sieht die letzte.
        $seite = min($seite, max(1, (int) ceil($gesamt / self::SEITENGROESSE)));
        $stmt = $db->prepare('SELECT * FROM sb_auftrag WHERE ' . $bedingung . ' ORDER BY eingang_am DESC, id DESC LIMIT ? OFFSET ?');
        $stmt->execute([self::SEITENGROESSE, ($seite - 1) * self::SEITENGROESSE]);
        return [
            'ok' => true,
            'filter' => $filter,
            'seite' => $seite,
            'seiten' => max(1, (int) ceil($gesamt / self::SEITENGROESSE)),
            'gesamt' => $gesamt,
            'eintraege' => array_map([Akte::class, 'listenzeile'], $stmt->fetchAll()),
        ];
    }

    /** Die Akte zu einem Auftrag; vermerkt das Öffnen. */
    public static function akte(int $id, string $nutzer): ?array
    {
        $akte = Akte::zeige($id);
        if ($akte === null) {
            return null;
        }
        Ablage::db()->prepare('UPDATE sb_auftrag SET gesehen_am = ? WHERE id = ? AND gesehen_am = 0')->execute([Umgebung::jetzt(), $id]);
        self::vermerkeZugriff('akte_geoeffnet', $id, 0, $nutzer);
        return $akte;
    }

    /** Kostenübersicht mit lesbaren Namen. */
    public static function kosten(): array
    {
        $u = Kosten::uebersicht();
        foreach ($u['je_zweck'] as &$z) {
            $z['name'] = self::ZWECK_NAMEN[$z['name']] ?? $z['name'];
        }
        unset($z);
        foreach ($u['je_modell'] as &$m) {
            $m['name'] = explode(' (', self::MODELL_NAMEN[$m['name']] ?? $m['name'])[0];
        }
        unset($m);
        return ['ok' => true] + $u;
    }

    /**
     * Ein Dokument für die Anzeige: das Arbeitsbild (JPEG) oder das Original. Vermerkt den Zugriff.
     *
     * @return array{mime:string,daten:string,name:string,inline:bool}|null
     */
    public static function dokument(int $dateiId, string $art, string $nutzer): ?array
    {
        $datei = Ablage::datei($dateiId);
        if ($datei === null) {
            return null;
        }
        $auftragId = (int) $datei['auftrag_id'];
        $bild = $art === 'bild';
        if ($bild && (int) $datei['hat_arbeitsbild'] !== 1) {
            return null;
        }
        $daten = Tresor::lies(Tresor::pfad($auftragId, $dateiId, $bild ? 'bild' : 'original'));
        if ($daten === null) {
            return null;
        }
        self::vermerkeZugriff('dokument_angesehen', $auftragId, $dateiId, $nutzer, $bild ? 'Ansicht' : 'Original');
        if ($bild) {
            return ['mime' => 'image/jpeg', 'daten' => $daten, 'name' => 'dokument-' . $dateiId . '.jpg', 'inline' => true];
        }
        // Originale: Nur PDFs werden im Browser angezeigt, alles andere wird zum Herunterladen angeboten.
        $mime = Lauf::inhaltstyp($daten, (string) $datei['mime']);
        $name = preg_replace('/[^A-Za-z0-9._-]+/', '-', (string) $datei['name']) ?: 'dokument';
        return ['mime' => $mime, 'daten' => $daten, 'name' => $name, 'inline' => $mime === 'application/pdf'];
    }

    /** Selbsttest ohne Kosten: Liste von ['punkt','ok','meldung'] ohne Geheimnisse und ohne Kundendaten. */
    public static function selbsttest(): array
    {
        $liste = [];
        $punkt = static function (string $name, bool $ok, string $meldung) use (&$liste): void {
            $liste[] = ['punkt' => $name, 'ok' => $ok, 'meldung' => $meldung];
        };
        $versuche = static function (string $name, callable $pruefung) use ($punkt): void {
            try {
                [$ok, $meldung] = $pruefung();
                $punkt($name, $ok, $meldung);
            } catch (\Throwable $e) {
                $punkt($name, false, 'Fehler (' . substr((string) strrchr('\\' . $e::class, '\\'), 1) . ').');
            }
        };

        $versuche('Ablage', static function (): array {
            $ordner = Tresor::ordner();
            return [is_writable($ordner), is_writable($ordner) ? 'Ordner für die Akten ist vorhanden und beschreibbar (außerhalb des Web-Ordners).' : 'Der Ordner für die Akten ist nicht beschreibbar.'];
        });
        $versuche('Verschlüsselung', static function (): array {
            if (!Tresor::bereit()) {
                return [false, 'AES-256-GCM steht nicht zur Verfügung – ohne Verschlüsselung wird nichts abgelegt.'];
            }
            $probe = Tresor::entschluessle(Tresor::verschluessle('probe')) === 'probe';
            $quelle = Tresor::schluesselQuelle() === 'deploy'
                ? 'Schlüssel kommt vom Deploy (getrennt von den Dokumenten).'
                : 'Schlüssel liegt im Datenordner. Sicherer: GitHub-Secret AKTEN_SCHLUESSEL anlegen und neu veröffentlichen.';
            return [$probe, $probe ? 'Probe bestanden. ' . $quelle : 'Die Probe ist gescheitert.'];
        });
        $versuche('Bildverarbeitung', static function (): array {
            $f = Bild::faehigkeiten();
            if (!$f['gd'] && !$f['imagick']) {
                return [false, 'Weder GD noch Imagick vorhanden – Fotos können nicht aufbereitet werden.'];
            }
            $mp = Bild::hoechstensMegapixel();
            return [$mp >= 12, 'Fotos (JPEG, PNG, WEBP) werden aufbereitet' . ($f['heic'] ? ', HEIC auch' : '; HEIC kann dieser Server nicht umwandeln – solche Dateien gehen in die Prüfung von Hand')
                . '. Der Arbeitsspeicher reicht für Fotos bis etwa ' . $mp . ' Megapixel' . ($mp >= 12 ? '.' : ' – größere gehen in die Prüfung von Hand.')];
        });
        $versuche('Anforderungsmatrix', static function (): array {
            $m = Matrix::laden();
            return [true, 'Stand ' . implode('.', array_reverse(explode('-', (string) $m['stand']))) . ', ' . count($m['vorgaenge']) . ' Vorgänge mit hinterlegten Regeln.'];
        });
        $versuche('Datenbank', static function (): array {
            Ablage::db()->query('SELECT COUNT(*) FROM sb_auftrag')->fetchColumn();
            return [true, 'Tabellen vorhanden.'];
        });
        $versuche('Claude', static function (): array {
            if (!Umgebung::$bibliotheken || !class_exists(Claude::class)) {
                return [false, 'Bibliotheken fehlen – die Website muss neu veröffentlicht werden.'];
            }
            $e = Claude::modelleErreichbar();
            return [$e['ok'], $e['meldung']];
        });
        $versuche('Zeitauftrag', static function (): array {
            $cron = Ablage::db()->query("SELECT MAX(start) FROM sb_lauf WHERE ausloeser = 'cron'")->fetchColumn();
            if ($cron === null || $cron === false) {
                return [false, 'Noch kein Lauf vom Zeitauftrag (Workflow „KI-Assistent – Postfach abrufen“ bei GitHub). Neue Aufträge holt die Seite beim Öffnen trotzdem selbst ab.'];
            }
            $abgebrochen = (int) Ablage::wert('SELECT COUNT(*) FROM sb_lauf WHERE ende = 0 AND start > ? AND start < ?', [Umgebung::jetzt() - 86400, Umgebung::jetzt() - 300]);
            if ($abgebrochen > 0) {
                return [false, ($abgebrochen === 1 ? 'Ein Lauf ist' : $abgebrochen . ' Läufe sind') . ' in den letzten 24 Stunden nicht zu Ende gelaufen (Speicher oder Zeitlimit des Servers). Betroffene Dateien stehen nach drei Anläufen unter „Mitarbeiter prüft“.'];
            }
            $alt = Umgebung::jetzt() - (int) $cron;
            $vor = $alt < 7200 ? max(1, intdiv($alt, 60)) . ' Minuten' : intdiv($alt, 3600) . ' Stunden';
            return [$alt < self::ZEITAUFTRAG_PAUSE_SEK, $alt < self::ZEITAUFTRAG_PAUSE_SEK
                ? 'Letzter Lauf vor ' . $vor . '. GitHub startet ihn nur einige Male am Tag; neue Aufträge holt die Seite beim Öffnen selbst ab, und die Löschfristen laufen bei jedem Öffnen mit.'
                : 'Der letzte Lauf ist ' . $vor . ' her – der Zeitauftrag läuft offenbar nicht mehr. Solange das so ist, werden Aufträge nur abgeholt und Löschfristen nur ausgeführt, wenn jemand diese Seite öffnet.'];
        });
        $versuche('Server', static function (): array {
            return [true, 'PHP ' . PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION . ', Speicher ' . ini_get('memory_limit') . ', Laufzeit ' . ini_get('max_execution_time') . ' s.'];
        });
        $versuche('Testdokumente', static function (): array {
            return [Testdaten::verfuegbar(), Testdaten::verfuegbar() ? 'Künstliche Dokumente für den Testauftrag können erzeugt werden.' : 'Für den Testauftrag fehlt GD mit FreeType oder die Schrift.'];
        });
        return ['ok' => true, 'punkte' => $liste];
    }

    // -- Aktionen --------------------------------------------------------------

    /**
     * Führt eine Aktion aus. Rückgabe: ['daten' => array, 'status' => int] für Admin::json.
     *
     * @param array<string,mixed> $e JSON-Körper der Anfrage
     */
    public static function fuehreAus(array $e, string $login): array
    {
        $aktion = is_string($e['aktion'] ?? null) ? $e['aktion'] : '';
        // Das Abholen stößt nur an, was der Zeitauftrag ohnehin täte – es ändert keine Akte von Hand
        // und braucht deshalb keinen Namen (Login und CSRF-Schutz gelten wie für jede Aktion).
        if ($aktion === 'abholen') {
            return self::abholen();
        }
        $bearbeiter = Admin::bearbeiter($e['bearbeiter'] ?? null);
        if ($bearbeiter === '') {
            return self::abgelehnt('Bitte zuerst oben rechts eintragen, wer gerade bearbeitet.');
        }
        $nutzer = Admin::kennung($login, $bearbeiter);

        return match ($aktion) {
            'feld_speichern'       => self::feldSpeichern($e, $nutzer),
            'feld_bestaetigen'     => self::feldBestaetigen($e, $nutzer),
            'dokumentart'          => self::dokumentart($e, $nutzer),
            'dokument_anlegen'     => self::dokumentAnlegen($e, $nutzer),
            'dokument_bestaetigen' => self::dokumentBestaetigen($e, $nutzer),
            'dokument_entfernen'   => self::dokumentEntfernen($e, $nutzer),
            'datei_von_hand'       => self::dateiVonHand($e, $nutzer),
            'neu_auswerten'        => self::neuAuswerten($e, $nutzer),
            'widerspruch_klaeren'  => self::klaere($e, $nutzer, 'widerspruch'),
            'unterlage_liegt_vor'  => self::klaere($e, $nutzer, 'unterlage'),
            'angabe_erledigt'      => self::klaere($e, $nutzer, 'angabe'),
            'klaerung_zurueck'     => self::klaerungZurueck($e, $nutzer),
            'vorgang'              => self::vorgang($e, $nutzer),
            'abschliessen'         => self::abschliessen($e, $nutzer),
            'wieder_oeffnen'       => self::wiederOeffnen($e, $nutzer),
            'jetzt_pruefen'        => self::jetztPruefen($e, $nutzer),
            'auftrag_loeschen'     => self::auftragLoeschen($e, $nutzer),
            'ki_schalter'          => self::schalter('sb_ki_aktiv', $e, $nutzer),
            'annahme_schalter'     => self::annahmeSchalter($e, $nutzer),
            'einstellung'          => self::einstellung($e, $nutzer),
            'testauftrag'          => self::testauftrag($nutzer),
            default                => self::abgelehnt('Unbekannte Aktion.', 400),
        };
    }

    /**
     * Wert einer Angabe ändern oder von Hand eintragen. Leer heißt: „steht nicht auf dem Dokument“ –
     * eine von der KI gelesene Angabe bleibt dabei mit ihrem KI-Wert erhalten und gilt als geprüft.
     */
    private static function feldSpeichern(array $e, string $nutzer): array
    {
        $dokument = self::dokumentZeile(Admin::id($e['dokument_id'] ?? null));
        $name = is_string($e['name'] ?? null) ? $e['name'] : '';
        if ($dokument === null || !is_string($e['wert'] ?? null)) {
            return self::abgelehnt('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        $auftragId = (int) $dokument['auftrag_id'];
        $dokumentId = (int) $dokument['id'];
        $dateiId = (int) $dokument['datei_id'];
        $roh = Pruefung::sauber($e['wert']);
        $trotzdem = !empty($e['trotzdem']);
        $antwort = null;
        $meldung = 'Gespeichert.';

        $nein = self::inTransaktion($auftragId, static function () use ($dokumentId, $dateiId, $auftragId, $name, $roh, $trotzdem, $nutzer, &$antwort, &$meldung): void {
            $db = Ablage::db();
            // Die Dokumentart kann sich seit dem Laden der Seite geändert haben – es gilt der Stand jetzt.
            $aktuell = Ablage::eine('SELECT art FROM sb_dokument WHERE id = ?', [$dokumentId]);
            if ($aktuell === null) {
                throw new Ablehnung('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            $art = (string) $aktuell['art'];
            if (!Katalog::feldErlaubt($art, $name)) {
                throw new Ablehnung('Diese Angabe gibt es bei dieser Dokumentart nicht.');
            }
            $alt = Ablage::eine('SELECT * FROM sb_feld WHERE dokument_id = ? AND name = ?', [$dokumentId, $name]);
            $jetzt = Umgebung::jetzt();

            if ($roh === '') {
                if ($alt === null) {
                    $meldung = 'Nichts zu ändern.';
                    return;
                }
                self::uebernimmVonHand($dateiId, $auftragId, $nutzer);
                if ((string) $alt['lesbarkeit_ki'] !== '') {
                    $db->prepare("UPDATE sb_feld SET wert = '', status = 'korrigiert', format_ok = 1, format_hinweis = '', geprueft_von = ?, geprueft_am = ? WHERE id = ?")
                        ->execute([$nutzer, $jetzt, (int) $alt['id']]);
                    Ablage::protokoll('feld_geleert', $auftragId, $nutzer, ['datei_id' => $dateiId, 'feld' => $name, 'alt' => (string) $alt['wert']], true);
                    $meldung = 'Als „steht nicht auf dem Dokument“ gespeichert.';
                } else {
                    $db->prepare('DELETE FROM sb_feld WHERE id = ?')->execute([(int) $alt['id']]);
                    self::vermerkeEntfernt($auftragId, $nutzer, $dateiId, $alt);
                    $meldung = 'Angabe entfernt.';
                }
                return;
            }

            $format = Pruefung::format(Katalog::feldTyp($name, $art), $roh);
            if (!$format['ok'] && !$trotzdem) {
                $antwort = ['daten' => ['ok' => false, 'bestaetigen' => true, 'fehler' => $format['hinweis'] . ' Trotzdem so speichern?'], 'status' => 200];
                return;
            }
            self::uebernimmVonHand($dateiId, $auftragId, $nutzer);
            $neu = $format['wert'];
            $hinweis = $format['ok'] ? '' : $format['hinweis'];
            if ($alt === null) {
                $db->prepare(
                    'INSERT INTO sb_feld (dokument_id, auftrag_id, name, wert, wert_ki, lesbarkeit_ki, fundstelle, status, format_ok, format_hinweis, geprueft_von, geprueft_am, erstellt_am)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([$dokumentId, $auftragId, $name, $neu, '', '', '', 'korrigiert', $format['ok'] ? 1 : 0, $hinweis, $nutzer, $jetzt, $jetzt]);
                Ablage::protokoll('feld_ergaenzt', $auftragId, $nutzer, ['datei_id' => $dateiId, 'feld' => $name, 'neu' => $neu], true);
                return;
            }
            $unveraendert = (string) $alt['wert'] === $neu;
            // Entspricht der eingetragene Wert genau dem, was die KI gelesen hatte, ist es eine Bestätigung.
            $wieKi = (string) $alt['wert_ki'] !== ''
                && Pruefung::vergleichsschluessel(Katalog::feldTyp($name), (string) $alt['wert_ki']) === Pruefung::vergleichsschluessel(Katalog::feldTyp($name), $neu);
            $status = ($unveraendert && (string) $alt['status'] !== 'korrigiert') || $wieKi ? 'bestaetigt' : 'korrigiert';
            $db->prepare('UPDATE sb_feld SET wert = ?, status = ?, format_ok = ?, format_hinweis = ?, geprueft_von = ?, geprueft_am = ? WHERE id = ?')
                ->execute([$neu, $status, $format['ok'] ? 1 : 0, $hinweis, $nutzer, $jetzt, (int) $alt['id']]);
            Ablage::protokoll($unveraendert ? 'feld_bestaetigt' : 'feld_korrigiert', $auftragId, $nutzer, ['datei_id' => $dateiId, 'feld' => $name, 'alt' => (string) $alt['wert'], 'neu' => $neu], true);
            $meldung = $status === 'bestaetigt' ? 'Bestätigt.' : 'Gespeichert.';
        });
        return $nein ?? $antwort ?? self::erledigt($meldung, $auftragId);
    }

    /**
     * Angabe unverändert bestätigen („am Original geprüft“). Die Oberfläche schickt den Wert mit, den
     * die Person gesehen hat: Steht inzwischen etwas anderes da, wird nichts bestätigt.
     */
    private static function feldBestaetigen(array $e, string $nutzer): array
    {
        $feldId = Admin::id($e['feld_id'] ?? null);
        $feld = Ablage::eine('SELECT auftrag_id FROM sb_feld WHERE id = ?', [$feldId]);
        if ($feld === null) {
            return self::abgelehnt('Diese Angabe gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        if (!is_string($e['wert'] ?? null)) {
            return self::abgelehnt('Die Anfrage war unvollständig. Bitte die Seite neu laden.', 400);
        }
        $gesehen = $e['wert'];
        $trotzdem = !empty($e['trotzdem']);
        $auftragId = (int) $feld['auftrag_id'];
        $antwort = null;

        $nein = self::inTransaktion($auftragId, static function () use ($feldId, $auftragId, $gesehen, $trotzdem, $nutzer, &$antwort): void {
            $feld = Ablage::eine('SELECT f.*, d.datei_id FROM sb_feld f JOIN sb_dokument d ON d.id = f.dokument_id WHERE f.id = ?', [$feldId]);
            if ($feld === null) {
                throw new Ablehnung('Diese Angabe gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            if ((string) $feld['wert'] !== $gesehen) {
                throw new Ablehnung('Diese Angabe wurde inzwischen geändert. Bitte die Seite neu laden und noch einmal prüfen.');
            }
            if ((string) $feld['wert'] === '') {
                throw new Ablehnung('Eine leere Angabe lässt sich nicht bestätigen. Bitte den Wert eintragen.');
            }
            if ((int) $feld['format_ok'] !== 1 && !$trotzdem) {
                $antwort = ['daten' => ['ok' => false, 'bestaetigen' => true, 'fehler' => ((string) $feld['format_hinweis'] ?: 'Das Format ist ungewöhnlich.') . ' Trotzdem bestätigen?'], 'status' => 200];
                return;
            }
            self::uebernimmVonHand((int) $feld['datei_id'], $auftragId, $nutzer);
            $status = (string) $feld['status'] === 'korrigiert' ? 'korrigiert' : 'bestaetigt';
            Ablage::db()->prepare('UPDATE sb_feld SET status = ?, geprueft_von = ?, geprueft_am = ? WHERE id = ?')
                ->execute([$status, $nutzer, Umgebung::jetzt(), $feldId]);
            Ablage::protokoll('feld_bestaetigt', $auftragId, $nutzer, ['datei_id' => (int) $feld['datei_id'], 'feld' => (string) $feld['name'], 'alt' => (string) $feld['wert'], 'neu' => (string) $feld['wert']], true);
        });
        return $nein ?? $antwort ?? self::erledigt('Bestätigt.', $auftragId);
    }

    /**
     * Dokumentart von Hand festlegen. Angaben, die es bei der neuen Art nicht gibt, entfallen – jede
     * einzeln mit ihrem Wert im Protokoll. Was bleibt, wird nach den Formatregeln der neuen Art neu
     * bewertet (die Nummer einer Teil I ist anders aufgebaut als die einer Teil II).
     */
    private static function dokumentart(array $e, string $nutzer): array
    {
        $dokument = self::dokumentZeile(Admin::id($e['dokument_id'] ?? null));
        $art = is_string($e['art'] ?? null) ? $e['art'] : '';
        if ($dokument === null) {
            return self::abgelehnt('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        if (!Katalog::artBekannt($art) || $art === 'unklar') {
            return self::abgelehnt('Bitte eine Dokumentart wählen.');
        }
        $auftragId = (int) $dokument['auftrag_id'];
        $dokumentId = (int) $dokument['id'];
        $nein = self::inTransaktion($auftragId, static function () use ($dokumentId, $art, $nutzer, $auftragId): void {
            $db = Ablage::db();
            $aktuell = Ablage::eine('SELECT * FROM sb_dokument WHERE id = ?', [$dokumentId]);
            if ($aktuell === null) {
                throw new Ablehnung('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            $dateiId = (int) $aktuell['datei_id'];
            self::uebernimmVonHand($dateiId, $auftragId, $nutzer);
            $erlaubt = Katalog::felderVon($art);
            foreach (self::felderVon($dokumentId) as $f) {
                if (!in_array((string) $f['name'], $erlaubt, true)) {
                    $db->prepare('DELETE FROM sb_feld WHERE id = ?')->execute([(int) $f['id']]);
                    self::vermerkeEntfernt($auftragId, $nutzer, $dateiId, $f);
                    continue;
                }
                if ((string) $f['wert'] === '') {
                    continue;
                }
                $format = Pruefung::format(Katalog::feldTyp((string) $f['name'], $art), (string) $f['wert']);
                $status = (!$format['ok'] && (string) $f['status'] === 'erkannt') ? 'unsicher' : (string) $f['status'];
                $db->prepare('UPDATE sb_feld SET format_ok = ?, format_hinweis = ?, status = ? WHERE id = ?')
                    ->execute([$format['ok'] ? 1 : 0, $format['ok'] ? '' : $format['hinweis'], $status, (int) $f['id']]);
            }
            $db->prepare("UPDATE sb_dokument SET art = ?, art_quelle = 'mensch', erkennung = 'sicher', geaendert_von = ?, geaendert_am = ? WHERE id = ?")
                ->execute([$art, $nutzer, Umgebung::jetzt(), $dokumentId]);
            Ablage::protokoll('dokumentart', $auftragId, $nutzer, ['datei_id' => $dateiId, 'alt' => Katalog::artName((string) $aktuell['art'], true), 'neu' => Katalog::artName($art, true)], true);
        });
        return $nein ?? self::erledigt('Dokumentart gespeichert.', $auftragId);
    }

    /**
     * Die erkannte Dokumentart von Hand bestätigen („Dokumentart stimmt“ bzw. bei Ausweisen „am
     * Original geprüft“). Erst damit gilt eine von der KI erkannte Unterlage als von einem Menschen
     * gesehen. Die Oberfläche schickt die Art mit, die die Person gesehen hat.
     */
    private static function dokumentBestaetigen(array $e, string $nutzer): array
    {
        $dokument = self::dokumentZeile(Admin::id($e['dokument_id'] ?? null));
        if ($dokument === null) {
            return self::abgelehnt('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        $gesehen = is_string($e['art'] ?? null) ? $e['art'] : '';
        $auftragId = (int) $dokument['auftrag_id'];
        $dokumentId = (int) $dokument['id'];
        $art = '';
        $nein = self::inTransaktion($auftragId, static function () use ($dokumentId, $gesehen, $nutzer, $auftragId, &$art): void {
            $aktuell = Ablage::eine('SELECT * FROM sb_dokument WHERE id = ?', [$dokumentId]);
            if ($aktuell === null) {
                throw new Ablehnung('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            $art = (string) $aktuell['art'];
            if ($art !== $gesehen) {
                throw new Ablehnung('Die Dokumentart wurde inzwischen geändert. Bitte die Seite neu laden und noch einmal prüfen.');
            }
            if ($art === 'unklar') {
                throw new Ablehnung('Bitte zuerst die Dokumentart festlegen.');
            }
            self::uebernimmVonHand((int) $aktuell['datei_id'], $auftragId, $nutzer);
            Ablage::db()->prepare("UPDATE sb_dokument SET art_quelle = 'mensch', erkennung = 'sicher', geaendert_von = ?, geaendert_am = ? WHERE id = ?")
                ->execute([$nutzer, Umgebung::jetzt(), $dokumentId]);
            Ablage::protokoll('dokument_bestaetigt', $auftragId, $nutzer, ['datei_id' => (int) $aktuell['datei_id'], 'neu' => Katalog::artName($art, true)], true);
        });
        return $nein ?? self::erledigt(Katalog::wirdAusgelesen($art) ? 'Dokumentart bestätigt.' : 'Als am Original geprüft vermerkt.', $auftragId);
    }

    /** Ein Dokument von Hand zu einer Datei anlegen (die KI war aus, hat nichts erkannt oder die Datei enthält mehrere). */
    private static function dokumentAnlegen(array $e, string $nutzer): array
    {
        $datei = Ablage::datei(Admin::id($e['datei_id'] ?? null));
        $art = is_string($e['art'] ?? null) ? $e['art'] : '';
        if ($datei === null) {
            return self::abgelehnt('Diese Datei gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        if (!Katalog::artBekannt($art) || $art === 'unklar') {
            return self::abgelehnt('Bitte eine Dokumentart wählen.');
        }
        $auftragId = (int) $datei['auftrag_id'];
        $dateiId = (int) $datei['id'];
        $nein = self::inTransaktion($auftragId, static function () use ($dateiId, $art, $nutzer, $auftragId): void {
            $db = Ablage::db();
            self::uebernimmVonHand($dateiId, $auftragId, $nutzer);
            // Ein Platzhalter „unklar“ der KI wird ersetzt statt ergänzt.
            $db->prepare("DELETE FROM sb_dokument WHERE datei_id = ? AND art = 'unklar'")->execute([$dateiId]);
            $db->prepare(
                "INSERT INTO sb_dokument (datei_id, auftrag_id, art, art_ki, art_quelle, erkennung, bildqualitaet, geaendert_von, geaendert_am, erstellt_am)
                 VALUES (?, ?, ?, '', 'mensch', 'sicher', '', ?, ?, ?)"
            )->execute([$dateiId, $auftragId, $art, $nutzer, Umgebung::jetzt(), Umgebung::jetzt()]);
            Ablage::protokoll('dokument_angelegt', $auftragId, $nutzer, ['datei_id' => $dateiId, 'neu' => Katalog::artName($art, true)], true);
        });
        return $nein ?? self::erledigt('Dokument angelegt.', $auftragId);
    }

    /** Einen Dokumenteintrag entfernen – seine Angaben stehen danach einzeln im Protokoll. */
    private static function dokumentEntfernen(array $e, string $nutzer): array
    {
        $dokument = self::dokumentZeile(Admin::id($e['dokument_id'] ?? null));
        if ($dokument === null) {
            return self::abgelehnt('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        $auftragId = (int) $dokument['auftrag_id'];
        $dokumentId = (int) $dokument['id'];
        $nein = self::inTransaktion($auftragId, static function () use ($dokumentId, $nutzer, $auftragId): void {
            $db = Ablage::db();
            $aktuell = Ablage::eine('SELECT * FROM sb_dokument WHERE id = ?', [$dokumentId]);
            if ($aktuell === null) {
                throw new Ablehnung('Dieses Dokument gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            $dateiId = (int) $aktuell['datei_id'];
            self::uebernimmVonHand($dateiId, $auftragId, $nutzer);
            foreach (self::felderVon($dokumentId) as $f) {
                self::vermerkeEntfernt($auftragId, $nutzer, $dateiId, $f);
            }
            $db->prepare('DELETE FROM sb_feld WHERE dokument_id = ?')->execute([$dokumentId]);
            $db->prepare('DELETE FROM sb_dokument WHERE id = ?')->execute([$dokumentId]);
            Ablage::protokoll('dokument_entfernt', $auftragId, $nutzer, ['datei_id' => $dateiId, 'alt' => Katalog::artName((string) $aktuell['art'], true)], true);
        });
        return $nein ?? self::erledigt('Dokument entfernt. Die Datei selbst bleibt in der Akte.', $auftragId);
    }

    /** Eine Datei als „von Hand geprüft“ markieren – sie geht dann nicht (mehr) an die KI. */
    private static function dateiVonHand(array $e, string $nutzer): array
    {
        $datei = Ablage::datei(Admin::id($e['datei_id'] ?? null));
        if ($datei === null) {
            return self::abgelehnt('Diese Datei gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        $auftragId = (int) $datei['auftrag_id'];
        $dateiId = (int) $datei['id'];
        $nein = self::inTransaktion($auftragId, static function () use ($dateiId, $auftragId, $nutzer): void {
            $datei = Ablage::eine('SELECT status, status_grund, in_arbeit_bis FROM sb_datei WHERE id = ?', [$dateiId]);
            if ($datei === null) {
                throw new Ablehnung('Diese Datei gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            $status = (string) $datei['status'];
            $offen = in_array($status, [Ablage::DATEI_WARTET, Ablage::DATEI_FEHLER], true)
                || ($status === Ablage::DATEI_MANUELL && !in_array((string) $datei['status_grund'], ['von_hand', 'ausweis'], true));
            if (!$offen) {
                throw new Ablehnung('Diese Datei ist schon bearbeitet.');
            }
            if ($status === Ablage::DATEI_WARTET && (int) $datei['in_arbeit_bis'] > Umgebung::jetzt()) {
                throw new Ablehnung('Diese Datei wird gerade ausgewertet. Bitte in einer Minute noch einmal versuchen.');
            }
            Ablage::setzeDatei($dateiId, Ablage::DATEI_MANUELL, 'von_hand');
            Ablage::protokoll('datei_von_hand', $auftragId, $nutzer, ['datei_id' => $dateiId], true);
        });
        return $nein ?? self::erledigt('Als von Hand geprüft markiert.', $auftragId);
    }

    /** Datei erneut an die KI geben. Bisherige Angaben dieser Datei – auch Korrekturen – werden dabei ersetzt. */
    private static function neuAuswerten(array $e, string $nutzer): array
    {
        $datei = Ablage::datei(Admin::id($e['datei_id'] ?? null));
        if ($datei === null) {
            return self::abgelehnt('Diese Datei gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        $auftragId = (int) $datei['auftrag_id'];
        $dateiId = (int) $datei['id'];
        $darf = Kosten::darfAufrufen();
        if (!$darf['ok']) {
            return self::abgelehnt(Kosten::GRUENDE[$darf['grund']] ?? 'Die KI ist gerade nicht verfügbar.');
        }
        $nein = self::inTransaktion($auftragId, static function () use ($dateiId, $auftragId, $nutzer): void {
            $datei = Ablage::eine('SELECT status, status_grund FROM sb_datei WHERE id = ?', [$dateiId]);
            if ($datei === null) {
                throw new Ablehnung('Diese Datei gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            if ($datei['status'] === Ablage::DATEI_WARTET) {
                throw new Ablehnung('Diese Datei wartet bereits auf die Auswertung.');
            }
            if (in_array((string) $datei['status_grund'], ['ausweis', 'datei_fehlt'], true)) {
                throw new Ablehnung('Diese Datei wird nicht an die KI gegeben.');
            }
            // duplikat_von = -1: ausdrücklich neu lesen, kein früheres Ergebnis übernehmen.
            Ablage::setzeDatei($dateiId, Ablage::DATEI_WARTET, '', ['versuche' => 0, 'naechster_versuch' => 0, 'duplikat_von' => -1]);
            Ablage::protokoll('neu_auswerten', $auftragId, $nutzer, ['datei_id' => $dateiId], true);
        });
        if ($nein !== null) {
            return $nein;
        }
        Lauf::starte('admin', 40, $auftragId);
        $danach = Ablage::datei($dateiId);
        $meldung = match (true) {
            ($danach['status'] ?? '') === Ablage::DATEI_FERTIG => 'Neu ausgewertet.',
            ($danach['status'] ?? '') === Ablage::DATEI_WARTET => 'Die Datei wartet auf die Auswertung – sie folgt mit dem nächsten Lauf.',
            default => 'Die Datei konnte nicht automatisch ausgewertet werden.',
        };
        return self::erledigt($meldung, $auftragId);
    }

    /**
     * Etwas von Hand als erledigt vermerken – immer mit kurzer Begründung:
     *   widerspruch  ein Widerspruch ist geklärt
     *   unterlage    eine Unterlage liegt auf anderem Weg vor, ist geprüft oder für diesen Fall nicht nötig
     *   angabe       eine Angabe, die der Vorgang braucht, liegt auf anderem Weg vor
     */
    private static function klaere(array $e, string $nutzer, string $was): array
    {
        $auftragId = Admin::id($e['auftrag_id'] ?? null);
        if (($sperre = self::offen($auftragId)) !== null) {
            return $sperre;
        }
        $notiz = Pruefung::sauber(is_string($e['notiz'] ?? null) ? $e['notiz'] : '');
        if (mb_strlen($notiz) < 3) {
            return self::abgelehnt(match ($was) {
                'unterlage' => 'Bitte kurz notieren, wie die Unterlage vorliegt (z. B. „per WhatsApp am 02.12.“).',
                'angabe' => 'Bitte kurz notieren, woher die Angabe bekannt ist.',
                default => 'Bitte kurz notieren, wie der Widerspruch geklärt wurde.',
            });
        }
        $angefragt = is_string($e[$was === 'unterlage' ? 'unterlage_id' : ($was === 'angabe' ? 'name' : 'schluessel')] ?? null)
            ? (string) $e[$was === 'unterlage' ? 'unterlage_id' : ($was === 'angabe' ? 'name' : 'schluessel')] : '';

        $nein = self::inTransaktion($auftragId, static function () use ($auftragId, $angefragt, $notiz, $nutzer, $was): void {
            // Geprüft wird gegen den Stand JETZT: Hat sich die Lage geändert, gilt die Klärung nicht.
            $b = Akte::rechne((array) Ablage::auftrag($auftragId));
            if ($was === 'unterlage') {
                $zeile = array_values(array_filter($b['unterlagen'], static fn (array $u): bool => $u['id'] === $angefragt))[0] ?? null;
                if ($zeile === null || str_starts_with($angefragt, 'zusatz_')) {
                    throw new Ablehnung('Diese Unterlage gehört nicht zu diesem Vorgang.');
                }
                $schluessel = 'unterlage:' . $angefragt;
                $worum = (string) $zeile['titel'];
            } elseif ($was === 'angabe') {
                $zeile = array_values(array_filter($b['angaben'], static fn (array $a): bool => $a['name'] === $angefragt && $a['gebraucht']))[0] ?? null;
                if ($zeile === null) {
                    throw new Ablehnung('Diese Angabe wird für diesen Vorgang nicht gebraucht.');
                }
                $schluessel = 'angabe:' . $angefragt;
                $worum = (string) $zeile['titel'];
            } else {
                $zeile = array_values(array_filter($b['widersprueche'], static fn (array $w): bool => $w['schluessel'] === $angefragt))[0] ?? null;
                if ($zeile === null) {
                    throw new Ablehnung('Diesen Widerspruch gibt es so nicht mehr. Bitte die Seite neu laden.');
                }
                $schluessel = $angefragt;
                $worum = (string) $zeile['titel'] . ' (' . implode(' / ', array_map(static fn (array $w): string => (string) $w['wert'], $zeile['werte'])) . ')';
            }
            Ablage::db()->prepare(
                'INSERT INTO sb_klaerung (auftrag_id, schluessel, notiz, von, am) VALUES (?, ?, ?, ?, ?)
                 ON CONFLICT(auftrag_id, schluessel) DO UPDATE SET notiz = excluded.notiz, von = excluded.von, am = excluded.am'
            )->execute([$auftragId, $schluessel, $notiz, $nutzer, Umgebung::jetzt()]);
            Ablage::protokoll(
                match ($was) { 'unterlage' => 'unterlage_liegt_vor', 'angabe' => 'angabe_erledigt', default => 'widerspruch_geklaert' },
                $auftragId, $nutzer, ['notiz' => $worum . ' – ' . $notiz], true
            );
        });
        return $nein ?? self::erledigt('Gespeichert.', $auftragId);
    }

    private static function klaerungZurueck(array $e, string $nutzer): array
    {
        $auftragId = Admin::id($e['auftrag_id'] ?? null);
        if (($sperre = self::offen($auftragId)) !== null) {
            return $sperre;
        }
        $schluessel = is_string($e['schluessel'] ?? null) ? mb_substr($e['schluessel'], 0, 80) : '';
        $nein = self::inTransaktion($auftragId, static function () use ($auftragId, $schluessel, $nutzer): void {
            $alt = Ablage::eine('SELECT notiz FROM sb_klaerung WHERE auftrag_id = ? AND schluessel = ?', [$auftragId, $schluessel]);
            if ($alt === null) {
                return;
            }
            Ablage::db()->prepare('DELETE FROM sb_klaerung WHERE auftrag_id = ? AND schluessel = ?')->execute([$auftragId, $schluessel]);
            [$gruppe, $rest] = array_pad(explode(':', $schluessel, 2), 2, '');
            $worum = match ($gruppe) {
                'unterlage' => 'Unterlage „' . $rest . '“',
                'angabe' => 'Angabe ' . Katalog::feldName($rest),
                'halter' => 'Widerspruch beim Halter',
                default => 'Widerspruch bei ' . Katalog::feldName($gruppe),
            };
            Ablage::protokoll('klaerung_zurueck', $auftragId, $nutzer, ['notiz' => $worum . ' (Notiz war: ' . $alt['notiz'] . ')'], true);
        });
        return $nein ?? self::erledigt('Zurückgenommen.', $auftragId);
    }

    private static function vorgang(array $e, string $nutzer): array
    {
        $auftragId = Admin::id($e['auftrag_id'] ?? null);
        if (($sperre = self::offen($auftragId)) !== null) {
            return $sperre;
        }
        $vorgang = is_string($e['vorgang'] ?? null) ? $e['vorgang'] : '';
        $namen = Matrix::vorgaenge();
        if (!isset($namen[$vorgang])) {
            return self::abgelehnt('Bitte einen Vorgang aus der Liste wählen.');
        }
        $nein = self::inTransaktion($auftragId, static function () use ($auftragId, $vorgang, $namen, $nutzer): void {
            $alt = (string) Ablage::wert('SELECT vorgang FROM sb_auftrag WHERE id = ?', [$auftragId]);
            if ($alt === $vorgang) {
                return;
            }
            Ablage::db()->prepare("UPDATE sb_auftrag SET vorgang = ?, vorgang_quelle = 'mensch', aktualisiert_am = ? WHERE id = ?")
                ->execute([$vorgang, Umgebung::jetzt(), $auftragId]);
            Ablage::protokoll('vorgang', $auftragId, $nutzer, ['alt' => $alt === '' ? 'nicht festgelegt' : ($namen[$alt] ?? $alt), 'neu' => $namen[$vorgang]], true);
        });
        return $nein ?? self::erledigt('Vorgang gespeichert.', $auftragId);
    }

    /**
     * Vorprüfung abschließen – nur ohne Hindernisse. Bewertet wird in derselben Transaktion, in der
     * der Abschluss gespeichert wird: Zwischen Prüfung und Abschluss kann sich nichts mehr ändern.
     */
    private static function abschliessen(array $e, string $nutzer): array
    {
        $auftragId = Admin::id($e['auftrag_id'] ?? null);
        if (($sperre = self::offen($auftragId)) !== null) {
            return $sperre;
        }
        $hindernisse = [];
        $nein = self::inTransaktion($auftragId, static function () use ($auftragId, $nutzer, &$hindernisse): void {
            $b = Akte::bewerte($auftragId);
            $hindernisse = $b === null ? ['Den Auftrag gibt es nicht mehr.'] : Akte::hindernisse($b);
            if ($hindernisse !== []) {
                return;
            }
            $jetzt = Umgebung::jetzt();
            $frist = $jetzt + (int) Ablage::zahl('sb_nach_abschluss_tage') * 86400;
            Ablage::db()->prepare(
                "UPDATE sb_auftrag SET status = 'abgeschlossen', abgeschlossen_von = ?, abgeschlossen_am = ?, loeschen_ab = MIN(loeschen_ab, ?), aktualisiert_am = ?
                 WHERE id = ? AND status = 'offen'"
            )->execute([$nutzer, $jetzt, max($frist, $jetzt + 3600), $jetzt, $auftragId]);
            Ablage::protokoll('abgeschlossen', $auftragId, $nutzer, [], true);
        });
        if ($nein !== null) {
            return $nein;
        }
        if ($hindernisse !== []) {
            return ['daten' => ['ok' => false, 'fehler' => 'Die Vorprüfung lässt sich noch nicht abschließen.', 'hindernisse' => $hindernisse], 'status' => 200];
        }
        return self::erledigt('Vorprüfung abgeschlossen.', $auftragId, false);
    }

    private static function wiederOeffnen(array $e, string $nutzer): array
    {
        $auftragId = Admin::id($e['auftrag_id'] ?? null);
        $nein = self::inTransaktion($auftragId, static function () use ($auftragId, $nutzer): void {
            $jetzt = Umgebung::jetzt();
            $eingangAm = (int) Ablage::wert('SELECT eingang_am FROM sb_auftrag WHERE id = ?', [$auftragId]);
            Ablage::db()->prepare("UPDATE sb_auftrag SET status = 'offen', abgeschlossen_von = '', abgeschlossen_am = 0, loeschen_ab = ?, aktualisiert_am = ? WHERE id = ?")
                ->execute([Ablage::fristNachOeffnen($eingangAm, $jetzt), $jetzt, $auftragId]);
            Ablage::protokoll('wieder_geoeffnet', $auftragId, $nutzer, [], true);
        }, 'abgeschlossen');
        return $nein ?? self::erledigt('Wieder geöffnet.', $auftragId);
    }

    /**
     * Liegt etwas bereit, das ein Lauf jetzt erledigen könnte? Ein neuer Eingang; eine Datei ohne
     * Arbeitsbild; oder – wenn die KI gerade arbeiten darf – eine Datei, die auf die Auswertung wartet.
     */
    public static function abholenNoetig(): bool
    {
        if (Annahme::wartende() !== []) {
            return true;
        }
        $jetzt = Umgebung::jetzt();
        $sql = "SELECT 1 FROM sb_datei WHERE status = 'wartet' AND COALESCE(in_arbeit_bis, 0) <= ? AND ((hat_arbeitsbild = 0 AND seiten = 0)";
        $werte = [$jetzt];
        if (Leser::bereit()['ok']) {
            $sql .= ' OR COALESCE(naechster_versuch, 0) <= ?';
            $werte[] = $jetzt;
        }
        return Ablage::wert($sql . ') LIMIT 1', $werte) !== false;
    }

    /**
     * Holt ab, was bereitliegt, sobald jemand die Seite geöffnet hat: derselbe Lauf wie beim
     * Zeitauftrag (einsortieren, vorbereiten, auswerten – die KI nur, wenn sie eingeschaltet ist und
     * die Limits es erlauben). Der Zeitauftrag von GitHub kommt nur einige Male am Tag; so erscheint
     * ein neuer Auftrag trotzdem gleich, wenn jemand hinsieht.
     */
    private static function abholen(): array
    {
        $nichts = ['daten' => ['ok' => true, 'getan' => false, 'meldung' => ''], 'status' => 200];
        if (!self::abholenNoetig() || Speicher::zaehle('sb_abholen', self::ABHOLEN_ABSTAND_SEK) > 1) {
            return $nichts;
        }
        $lauf = Lauf::starte('seite', 40);
        if ($lauf['eingaenge'] === 0 && $lauf['dateien'] === 0) {
            return $nichts;
        }
        $teile = [];
        if ($lauf['eingaenge'] > 0) {
            $teile[] = $lauf['eingaenge'] === 1 ? 'Ein neuer Eingang abgeholt.' : $lauf['eingaenge'] . ' neue Eingänge abgeholt.';
        }
        if ($lauf['dateien'] > 0) {
            $teile[] = $lauf['dateien'] === 1 ? 'Eine Datei verarbeitet.' : $lauf['dateien'] . ' Dateien verarbeitet.';
        }
        return ['daten' => ['ok' => true, 'getan' => true, 'eingaenge' => $lauf['eingaenge'], 'dateien' => $lauf['dateien'], 'meldung' => implode(' ', $teile)], 'status' => 200];
    }

    /** Verarbeitungslauf sofort starten – für einen Auftrag oder allgemein. */
    private static function jetztPruefen(array $e, string $nutzer): array
    {
        $auftragId = Admin::id($e['auftrag_id'] ?? null);
        $lauf = Lauf::starte('admin', 40, $auftragId > 0 ? $auftragId : null);
        $text = match (true) {
            $lauf['hinweis'] === 'läuft bereits' => 'Es läuft gerade schon eine Prüfung. Bitte in einer Minute neu laden.',
            $lauf['dateien'] > 0 => ($lauf['dateien'] === 1 ? 'Eine Datei' : $lauf['dateien'] . ' Dateien') . ' verarbeitet.' . ($lauf['hinweis'] !== '' ? ' ' . $lauf['hinweis'] . '.' : ''),
            $lauf['eingaenge'] > 0 => ($lauf['eingaenge'] === 1 ? 'Ein neuer Eingang' : $lauf['eingaenge'] . ' neue Eingänge') . ' einsortiert.' . ($lauf['hinweis'] !== '' ? ' ' . $lauf['hinweis'] : ''),
            $lauf['hinweis'] !== '' => $lauf['hinweis'],
            default => 'Nichts zu tun.',
        };
        return ['daten' => ['ok' => true, 'meldung' => $text], 'status' => 200];
    }

    /** Akte samt Dokumenten sofort löschen. Zur Sicherheit muss die Referenz mitgeschickt werden. */
    private static function auftragLoeschen(array $e, string $nutzer): array
    {
        $auftragId = Admin::id($e['auftrag_id'] ?? null);
        $auftrag = Ablage::auftrag($auftragId);
        if ($auftrag === null) {
            return self::abgelehnt('Diesen Auftrag gibt es nicht mehr.', 404);
        }
        if (!is_string($e['referenz'] ?? null) || !hash_equals((string) $auftrag['referenz'], $e['referenz'])) {
            return self::abgelehnt('Die Referenz stimmt nicht – es wurde nichts gelöscht.');
        }
        Ablage::loescheAuftrag($auftragId, $nutzer, 'von Hand gelöscht');
        return ['daten' => ['ok' => true, 'meldung' => 'Akte und Dokumente gelöscht.', 'geloescht' => true], 'status' => 200];
    }

    private static function schalter(string $schluessel, array $e, string $nutzer): array
    {
        $an = ($e['an'] ?? null) === true;
        $alt = Ablage::einstellung($schluessel);
        Ablage::setze($schluessel, $an ? '1' : '0', $nutzer);
        Speicher::ereignis('sb_' . ($an ? 'ki_an' : 'ki_aus'), null, $nutzer, ['schluessel' => $schluessel, 'alt' => $alt, 'neu' => $an ? '1' : '0']);
        return ['daten' => ['ok' => true, 'meldung' => $an ? 'KI-Auswertung eingeschaltet.' : 'KI-Auswertung ausgeschaltet.'], 'status' => 200];
    }

    private static function annahmeSchalter(array $e, string $nutzer): array
    {
        $an = ($e['an'] ?? null) === true;
        if ($an && ($e['bestaetigt'] ?? null) !== true) {
            return self::abgelehnt('Bitte zuerst bestätigen, dass die Punkte „Vor dem Echtbetrieb“ erledigt sind.');
        }
        $alt = Annahme::eingeschaltet();
        Annahme::schalte($an);
        Speicher::ereignis('sb_' . ($an ? 'annahme_an' : 'annahme_aus'), null, $nutzer, ['alt' => $alt ? '1' : '0', 'neu' => $an ? '1' : '0']);
        return ['daten' => ['ok' => true, 'meldung' => $an ? 'Annahme eingeschaltet: Neue Aufträge aus dem Formular werden übernommen.' : 'Annahme ausgeschaltet.'], 'status' => 200];
    }

    private static function einstellung(array $e, string $nutzer): array
    {
        $schluessel = is_string($e['schluessel'] ?? null) ? $e['schluessel'] : '';
        $wert = is_string($e['wert'] ?? null) ? $e['wert'] : '';
        $sauber = self::pruefeEinstellung($schluessel, $wert);
        if ($sauber === null) {
            return self::abgelehnt('Dieser Wert ist nicht zulässig.');
        }
        $alt = Ablage::einstellung($schluessel);
        if ($alt !== $sauber) {
            Ablage::setze($schluessel, $sauber, $nutzer);
            Speicher::ereignis('sb_einstellung', null, $nutzer, ['schluessel' => $schluessel, 'alt' => $alt, 'neu' => $sauber]);
        }
        return ['daten' => ['ok' => true, 'meldung' => 'Gespeichert.', 'wert' => $sauber], 'status' => 200];
    }

    /** Prüft eine Einstellung gegen die Erlaubnisliste; null = unzulässig. */
    public static function pruefeEinstellung(string $schluessel, string $wert): ?string
    {
        $regel = self::EINSTELLUNGEN[$schluessel] ?? null;
        if ($regel === null) {
            return null;
        }
        $w = trim($wert, " \t");
        switch ($regel['art']) {
            case 'betrag':
                if (preg_match('/^\d{1,3}(?:[.,]\d{1,2})?$/D', $w) !== 1) {
                    return null;
                }
                $zahl = (float) str_replace(',', '.', $w);
                return ($zahl < $regel['min'] || $zahl > $regel['max']) ? null : rtrim(rtrim(number_format($zahl, 2, '.', ''), '0'), '.');
            case 'ganzzahl':
                if (preg_match('/^\d{1,4}$/D', $w) !== 1) {
                    return null;
                }
                return ((int) $w < $regel['min'] || (int) $w > $regel['max']) ? null : (string) (int) $w;
            case 'schalter':
                return ($wert === '0' || $wert === '1') ? $wert : null;
            case 'auswahl':
                return in_array($wert, $regel['werte'], true) ? $wert : null;
        }
        return null;
    }

    /** Legt einen Testauftrag mit künstlichen Dokumenten an – auch bei ausgeschalteter Annahme. */
    private static function testauftrag(string $nutzer): array
    {
        if (!Testdaten::verfuegbar()) {
            return self::abgelehnt('Auf diesem Server lassen sich keine Testdokumente erzeugen (siehe Selbsttest).');
        }
        $test = Testdaten::testauftrag();
        if (!Annahme::uebernimm($test['angaben'], $test['dateien'], true)) {
            return self::abgelehnt('Der Testauftrag konnte nicht angelegt werden (siehe Selbsttest).');
        }
        Speicher::ereignis('sb_testauftrag', null, $nutzer);
        $lauf = Lauf::starte('admin', 40);
        $zusatz = $lauf['hinweis'] !== '' ? ' ' . $lauf['hinweis'] . ($lauf['hinweis'] === 'läuft bereits' ? ' – er erscheint gleich in der Liste.' : '') : '';
        return ['daten' => ['ok' => true, 'meldung' => 'Testauftrag ' . $test['angaben']['referenz'] . ' angelegt.' . $zusatz], 'status' => 200];
    }

    // -- Hilfen ------------------------------------------------------------------

    /** null, wenn der Auftrag offen ist; sonst die Ablehnung. */
    private static function offen(int $auftragId): ?array
    {
        $auftrag = Ablage::auftrag($auftragId);
        if ($auftrag === null) {
            return self::abgelehnt('Diesen Auftrag gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        if ($auftrag['status'] !== 'offen') {
            return self::abgelehnt('Die Vorprüfung ist abgeschlossen. Zum Ändern bitte zuerst wieder öffnen.');
        }
        return null;
    }

    /** @return array<string,mixed>|null */
    private static function dokumentZeile(int $id): ?array
    {
        $stmt = Ablage::db()->prepare('SELECT * FROM sb_dokument WHERE id = ?');
        $stmt->execute([$id]);
        $zeile = $stmt->fetch();
        return is_array($zeile) ? $zeile : null;
    }

    /**
     * Führt eine Änderung an einem Auftrag in einer Schreib-Transaktion aus. ERST NACH deren Beginn
     * wird geprüft, ob der Auftrag (noch) im erwarteten Stand ist – so kann niemand eine Akte
     * verändern, die ein anderer im selben Augenblick abgeschlossen oder gelöscht hat. Protokollzeilen
     * der Änderung gehören in dieselbe Transaktion (Ablage::protokoll mit $pflicht = true): Ohne
     * Protokoll gibt es keine Änderung.
     *
     * @return array<string,mixed>|null null = ausgeführt; sonst die Ablehnung als fertige Antwort
     */
    private static function inTransaktion(int $auftragId, callable $arbeit, string $erwartet = 'offen'): ?array
    {
        $db = Ablage::db();
        $db->exec('BEGIN IMMEDIATE');
        try {
            $status = Ablage::wert('SELECT status FROM sb_auftrag WHERE id = ?', [$auftragId]);
            if ($status === false) {
                throw new Ablehnung('Diesen Auftrag gibt es nicht mehr. Bitte die Seite neu laden.', 404);
            }
            if ($status !== $erwartet) {
                throw new Ablehnung($erwartet === 'offen'
                    ? 'Die Vorprüfung ist abgeschlossen. Zum Ändern bitte zuerst wieder öffnen.'
                    : 'Dieser Auftrag ist nicht abgeschlossen.');
            }
            $arbeit();
            $db->exec('COMMIT');
            return null;
        } catch (Ablehnung $nein) {
            $db->exec('ROLLBACK');
            return self::abgelehnt($nein->getMessage(), $nein->status);
        } catch (\Throwable $fehler) {
            $db->exec('ROLLBACK');
            throw $fehler;
        }
    }

    /**
     * Handarbeit an einer Datei, die noch wartet oder gescheitert ist (nur innerhalb von
     * inTransaktion): Die Datei gilt ab jetzt als „von Hand geprüft“. Sonst würde eine spätere
     * Auswertung die Einträge des Mitarbeiters ersetzen. Läuft die Auswertung gerade, wird die
     * Handarbeit abgelehnt – ihr Ergebnis käme sonst gleich darauf darüber.
     */
    private static function uebernimmVonHand(int $dateiId, int $auftragId, string $nutzer): void
    {
        $datei = Ablage::eine('SELECT status, in_arbeit_bis FROM sb_datei WHERE id = ? AND auftrag_id = ?', [$dateiId, $auftragId]);
        if ($datei === null) {
            throw new Ablehnung('Diese Datei gibt es nicht mehr. Bitte die Seite neu laden.', 404);
        }
        if (!in_array((string) $datei['status'], [Ablage::DATEI_WARTET, Ablage::DATEI_FEHLER], true)) {
            return;
        }
        if ((string) $datei['status'] === Ablage::DATEI_WARTET && (int) $datei['in_arbeit_bis'] > Umgebung::jetzt()) {
            throw new Ablehnung('Diese Datei wird gerade ausgewertet. Bitte in einer Minute noch einmal versuchen.');
        }
        Ablage::setzeDatei($dateiId, Ablage::DATEI_MANUELL, 'von_hand');
        Ablage::protokoll('datei_von_hand', $auftragId, $nutzer, ['datei_id' => $dateiId, 'notiz' => 'von Hand bearbeitet – geht nicht mehr an die KI'], true);
    }

    /** @return list<array<string,mixed>> alle Angaben eines Dokuments */
    private static function felderVon(int $dokumentId): array
    {
        $stmt = Ablage::db()->prepare('SELECT * FROM sb_feld WHERE dokument_id = ? ORDER BY id');
        $stmt->execute([$dokumentId]);
        return $stmt->fetchAll();
    }

    /**
     * Vermerkt eine entfernte Angabe mit ihrem letzten Wert – und mit dem, was die KI gelesen hatte,
     * wenn das etwas anderes war. So geht mit einer Zeile kein Wert spurlos verloren.
     *
     * @param array<string,mixed> $feld Zeile aus sb_feld
     */
    private static function vermerkeEntfernt(int $auftragId, string $nutzer, int $dateiId, array $feld): void
    {
        $ki = (string) $feld['wert_ki'];
        Ablage::protokoll('feld_entfernt', $auftragId, $nutzer, [
            'datei_id' => $dateiId,
            'feld' => (string) $feld['name'],
            'alt' => (string) $feld['wert'],
            'notiz' => ($ki !== '' && $ki !== (string) $feld['wert']) ? 'KI las: „' . $ki . '“' : '',
        ], true);
    }

    /** Erfolgsantwort; bewertet den Auftrag neu, damit Listen und Akte sofort stimmen. */
    private static function erledigt(string $meldung, int $auftragId, bool $bewerten = true): array
    {
        if ($bewerten && $auftragId > 0) {
            Akte::bewerte($auftragId);
        }
        return ['daten' => ['ok' => true, 'meldung' => $meldung], 'status' => 200];
    }

    private static function abgelehnt(string $fehler, int $status = 200): array
    {
        return ['daten' => ['ok' => false, 'fehler' => $fehler], 'status' => $status];
    }

    /** Vermerkt einen lesenden Zugriff – je Person, Akte bzw. Datei und Stunde einmal. */
    private static function vermerkeZugriff(string $art, int $auftragId, int $dateiId, string $nutzer, string $notiz = ''): void
    {
        try {
            $schluessel = 'sb_zugriff:' . substr(hash('sha256', $art . '|' . $auftragId . '|' . $dateiId . '|' . $nutzer . '|' . $notiz), 0, 32);
            if (Speicher::zaehle($schluessel, 3600) === 1) {
                Ablage::protokoll($art, $auftragId, $nutzer, ['datei_id' => $dateiId > 0 ? $dateiId : null, 'notiz' => $notiz]);
            }
        } catch (\Throwable $fehler) {
            error_log('KI-Sachbearbeiter: Zugriff nicht vermerkt (' . $fehler::class . ')');
        }
    }
}

/** Eine Aktion wird abgelehnt – mit einem Text für die Person am Bildschirm. Ändert nichts. */
final class Ablehnung extends \RuntimeException
{
    public function __construct(string $text, public readonly int $status = 200)
    {
        parent::__construct($text);
    }
}
