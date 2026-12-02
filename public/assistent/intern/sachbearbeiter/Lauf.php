<?php
/**
 * KI-Sachbearbeiter – Verarbeitungslauf: arbeitet die Warteschlange ab.
 *
 * Auf dem Webspace gibt es keinen Dauerprozess. Der Lauf wird deshalb von außen angestoßen:
 *   - vom Zeitauftrag (sachbearbeiter/lauf.php, wie beim E-Mail-Assistenten über GitHub Actions –
 *     geplant alle fünf Minuten, tatsächlich startet GitHub ihn nur einige Male am Tag),
 *   - von der Admin-Seite selbst, sobald jemand sie öffnet und etwas bereitliegt (Aktion „abholen“),
 *   - auf Knopfdruck („Jetzt prüfen“).
 * Die Warteschlange selbst liegt in der Datenbank:
 * jede Datei mit dem Stand „wartet“ ist ein offener Verarbeitungsauftrag.
 *
 * ABLAUF
 *   0. Löschfristen (Ablage::raeumeAuf, höchstens einmal je Stunde).
 *   1. Eingänge aus dem Eingangsordner einsortieren (Ablage::sortiereEin).
 *   2. Je wartender Datei (danach gleich: den Auftrag neu bewerten, Akte::bewerte):
 *      a) vorbereiten – Arbeitsbild erzeugen bzw. PDF prüfen. Das geschieht immer, auch wenn die
 *         KI aus ist: So können Mitarbeiter die Unterlagen in jedem Fall ansehen.
 *      b) gleiche Datei schon ausgewertet (gleicher SHA-256, gleicher Schema- und Prompt-Stand)?
 *         Dann das Ergebnis übernehmen – ohne KI-Aufruf.
 *      c) Vorfilter am Kleinbild: Ausweise gehen nicht weiter.
 *      d) Auswertung; bei unsicheren Kernangaben einmal Nachlesen mit dem stärkeren Modell.
 *      e) Ergebnis prüfen (Schema.php) und getrennt vom Dokument speichern.
 *
 * KEINE DOPPELTEN AUFRUFE: Es läuft immer nur ein Lauf (Dateisperre). Jede Datei wird vor der
 * Arbeit belegt (bedingtes UPDATE); der Stand wechselt in derselben Transaktion, in der das Ergebnis
 * gespeichert wird. Bricht ein Lauf mittendrin ab, läuft die Belegung nach vier Minuten aus und der
 * nächste Lauf beginnt die Datei neu – ein bereits bezahltes, aber nicht gespeichertes Ergebnis ist
 * der einzige Fall eines zweiten Aufrufs.
 *
 * ABSTÜRZE BLOCKIEREN NICHTS: Jeder Anlauf wird beim Belegen gezählt, also bevor etwas passiert.
 * Reißt eine Datei den Prozess dreimal mit (Speicher, Zeitlimit des Servers – das lässt sich nicht
 * abfangen), steht sie danach auf „Fehler“ und geht in die Prüfung von Hand; die übrigen Dateien
 * kommen wieder an die Reihe. Der Lauf selbst steht vom ersten Augenblick an in sb_lauf (ende = 0)
 * und fällt im Selbsttest auf, wenn er nie zu Ende kam. Löschfristen laufen VOR den Dateien, und
 * jeder Auftrag wird gleich nach seiner Datei neu bewertet – beides hängt so nicht am Rest des Laufs.
 *
 * GELÖSCHT IST GELÖSCHT: Wird eine Akte gelöscht, während eine ihrer Dateien gerade ausgewertet
 * wird, speichert der Lauf nichts mehr dazu (Prüfung in der Transaktion) und räumt den Aktenordner
 * wieder ab, falls er ihn gerade neu angelegt hat.
 *
 * FEHLER BESCHÄDIGEN NICHTS: Der Auftrag des Kunden ist längst per E-Mail zugestellt. Scheitert
 * hier etwas, steht die Datei nach drei Versuchen auf „Fehler“ und erscheint im Admin-Bereich zur
 * Prüfung von Hand. Ist die KI aus oder ein Limit erreicht, wartet die Datei und der Auftrag
 * erscheint als „nicht analysiert“ – Bearbeitung von Hand ist jederzeit möglich.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Kern;
use KZP\Assistent\Umgebung;

final class Lauf
{
    public const MAX_VERSUCHE = 3;

    /** Wartezeit vor dem zweiten und dritten Versuch (Sekunden). */
    private const WARTEZEIT = [300, 1800];

    /** Eine Datei wird nur begonnen, wenn noch so viele Sekunden vom Zeitbudget übrig sind. */
    private const MINDESTREST_SEK = 14;

    private const MAX_EINGAENGE_JE_LAUF = 20;
    /** So viele Eingänge werden je Lauf höchstens angefasst – nicht lesbare eingerechnet. */
    private const MAX_EINGANG_VERSUCHE = 120;
    private const MAX_DATEIEN_JE_LAUF = 40;

    /** Größere PDFs gehen nicht an die KI (Kostengrenze, zusätzlich zur Seitenzahl). */
    private const PDF_MAX_BYTES = 8 * 1024 * 1024;

    /** Gründe, aus denen die KI gerade für ALLE Dateien nicht läuft – dann endet die Schleife. */
    private const SPERRGRUENDE = ['pausiert', 'sperre', 'kein_schluessel', 'limit_monat', 'limit_tag', 'bibliotheken'];

    /** „Noch nicht vorbereitet“: weder Arbeitsbild noch gezählte PDF-Seiten. */
    private const UNVORBEREITET = '(hat_arbeitsbild = 0 AND seiten = 0)';

    /**
     * Ein Lauf. $nurAuftrag beschränkt Schritt 2 auf die Dateien eines Auftrags („Jetzt prüfen“).
     *
     * @return array{ok:bool,eingaenge:int,dateien:int,ki_aufrufe:int,fehler:int,hinweis:string,dauer_ms:int}
     */
    public static function starte(string $ausloeser, int $zeitbudgetSek = 45, ?int $nurAuftrag = null, ?float $beginn = null): array
    {
        $beginn = ($beginn !== null && $beginn > 0) ? $beginn : microtime(true);
        $ende = $beginn + max(5, $zeitbudgetSek);
        $z = ['ok' => true, 'eingaenge' => 0, 'dateien' => 0, 'ki_aufrufe' => 0, 'fehler' => 0, 'hinweis' => '', 'dauer_ms' => 0];
        $fertig = static function () use (&$z, $beginn): array {
            $z['dauer_ms'] = (int) round((microtime(true) - $beginn) * 1000);
            return $z;
        };

        $sperre = @fopen(Umgebung::datenOrdner() . '/sachbearbeiter-lauf.lock', 'c');
        if ($sperre === false) {
            $z['ok'] = false;
            $z['hinweis'] = 'Sperrdatei nicht schreibbar';
            return $fertig();
        }
        if (!flock($sperre, LOCK_EX | LOCK_NB)) {
            fclose($sperre);
            $z['hinweis'] = 'läuft bereits';
            return $fertig();
        }
        try {
            // Während eines Veröffentlichens passen die Dateien kurz nicht zusammen – dann lieber gar nichts tun.
            if (class_exists(Kern::class) && Kern::manifestStimmt() === false) {
                $z['hinweis'] = 'Deploy läuft';
                return $fertig();
            }
            $db = Ablage::db();
            // Der Lauf steht von Anfang an in der Liste. Kommt er nie zu Ende, bleibt „ende = 0“ stehen.
            $db->prepare('INSERT INTO sb_lauf (start, ende, ausloeser, hinweis) VALUES (?, 0, ?, ?)')
                ->execute([Umgebung::jetzt(), mb_substr($ausloeser, 0, 20), 'läuft']);
            $laufId = (int) $db->lastInsertId();
            $bewerte = static function (int $auftragId) use (&$z): void {
                try {
                    Akte::bewerte($auftragId);
                } catch (\Throwable $fehler) {
                    $z['fehler']++;
                    error_log('KI-Sachbearbeiter: Auftrag nicht bewertet (' . $fehler::class . ' in ' . basename($fehler->getFile()) . ':' . $fehler->getLine() . ')');
                }
            };

            // Löschfristen zuerst: Sie gelten auch dann, wenn später eine Datei den Lauf abbrechen lässt.
            try {
                Ablage::raeumeAuf();
            } catch (\Throwable $fehler) {
                $z['fehler']++;
                error_log('KI-Sachbearbeiter: Löschlauf gescheitert (' . $fehler::class . ')');
            }

            // 1. Eingänge einsortieren. Ein nicht lesbarer Eingang hält die übrigen nicht auf: Er zählt
            //    nicht zur Höchstzahl je Lauf und verschwindet nach Annahme::MAX_ALTER_TAGE von selbst.
            $unlesbar = 0;
            $angefasst = 0;
            foreach (Annahme::wartende() as $spool) {
                if ($z['eingaenge'] >= self::MAX_EINGAENGE_JE_LAUF || $angefasst >= self::MAX_EINGANG_VERSUCHE || $ende - microtime(true) < self::MINDESTREST_SEK) {
                    break;
                }
                $angefasst++;
                try {
                    $auftragId = Ablage::sortiereEin($spool);
                    if ($auftragId === null) {
                        $unlesbar++;
                        continue;
                    }
                    $z['eingaenge']++;
                    $bewerte($auftragId);
                } catch (\Throwable $fehler) {
                    $z['fehler']++;
                    error_log('KI-Sachbearbeiter: Eingang nicht einsortiert (' . $fehler::class . ' in ' . basename($fehler->getFile()) . ':' . $fehler->getLine() . ')');
                }
            }

            // 2. Dateien, die älteste zuerst. Ist die KI gerade für niemanden verfügbar, wird nur vorbereitet,
            //    was noch kein Arbeitsbild hat – sonst kämen bei jedem Lauf dieselben ältesten Dateien an
            //    die Reihe und neuere blieben ohne Ansicht.
            $darf = Leser::bereit();
            $jetzt = Umgebung::jetzt();
            $sql = 'SELECT id, auftrag_id FROM sb_datei WHERE status = ? AND COALESCE(in_arbeit_bis, 0) <= ?';
            $werte = [Ablage::DATEI_WARTET, $jetzt];
            if ($darf['ok']) {
                $sql .= ' AND COALESCE(naechster_versuch, 0) <= ?';
                $werte[] = $jetzt;
                $db->exec("UPDATE sb_datei SET status_grund = '' WHERE status = 'wartet' AND status_grund IN ('" . implode("', '", self::SPERRGRUENDE) . "')");
            } else {
                $sql .= ' AND ' . self::UNVORBEREITET;
                $db->prepare("UPDATE sb_datei SET status_grund = ? WHERE status = 'wartet' AND status_grund <> ? AND COALESCE(in_arbeit_bis, 0) <= ?")
                    ->execute([$darf['grund'], $darf['grund'], $jetzt]);
            }
            if ($nurAuftrag !== null) {
                $sql .= ' AND auftrag_id = ?';
                $werte[] = $nurAuftrag;
            }
            $stmt = $db->prepare($sql . ' ORDER BY id LIMIT ' . self::MAX_DATEIEN_JE_LAUF);
            $stmt->execute($werte);
            $wartende = $stmt->fetchAll();
            unset($stmt);

            // Mehrere Auswertungen in kurzer Folge: Der Anweisungstext wird zwischengespeichert.
            Leser::$cache = $darf['ok'] && count($wartende) > 1;
            $kiGesperrt = $darf['ok'] ? '' : $darf['grund'];
            foreach ($wartende as $datei) {
                $rest = $ende - microtime(true);
                if ($rest < self::MINDESTREST_SEK) {
                    $z['hinweis'] = 'Zeitbudget aufgebraucht – der Rest folgt im nächsten Lauf';
                    break;
                }
                try {
                    $ergebnis = self::verarbeite((int) $datei['id'], $kiGesperrt === '', (int) floor($rest) - 4);
                } catch (\Throwable $fehler) {
                    $ergebnis = ['stand' => 'fehler', 'grund' => 'intern', 'aufrufe' => 0];
                    error_log('KI-Sachbearbeiter: Datei nicht verarbeitet (' . $fehler::class . ' in ' . basename($fehler->getFile()) . ':' . $fehler->getLine() . ')');
                    try {
                        self::nachFehler((int) $datei['id'], 'intern');
                    } catch (\Throwable) {
                        // Der Anlauf ist gezählt; die Belegung läuft von selbst aus.
                    }
                }
                $z['ki_aufrufe'] += $ergebnis['aufrufe'];
                if ($ergebnis['stand'] === 'gesperrt') {
                    // Die KI läuft gerade für niemanden: Die übrigen Dateien werden nur noch vorbereitet.
                    $kiGesperrt = $ergebnis['grund'];
                } elseif ($ergebnis['stand'] === 'fehler') {
                    $z['fehler']++;
                } elseif (in_array($ergebnis['stand'], ['fertig', 'manuell'], true)) {
                    $z['dateien']++;
                }
                // Gleich bewerten – nicht erst am Ende: Bricht der Lauf später ab, stimmt die Lage dieses Auftrags trotzdem.
                $bewerte((int) $datei['auftrag_id']);
            }
            $hinweise = array_filter([
                $z['hinweis'],
                $kiGesperrt !== '' ? (Kosten::GRUENDE[$kiGesperrt] ?? 'KI nicht verfügbar') : '',
                $unlesbar > 0 ? ($unlesbar === 1 ? 'Ein Eingang ist' : $unlesbar . ' Eingänge sind') . ' nicht lesbar' : '',
            ]);
            $z['hinweis'] = implode(' · ', $hinweise);

            $db->prepare('UPDATE sb_lauf SET ende = ?, eingaenge = ?, dateien = ?, ki_aufrufe = ?, fehler = ?, hinweis = ? WHERE id = ?')
                ->execute([max(1, Umgebung::jetzt()), $z['eingaenge'], $z['dateien'], $z['ki_aufrufe'], $z['fehler'], mb_substr($z['hinweis'], 0, 200), $laufId]);
            return $fertig();
        } finally {
            Leser::$cache = false;
            flock($sperre, LOCK_UN);
            fclose($sperre);
        }
    }

    /**
     * Verarbeitet eine wartende Datei.
     *
     * @param bool $kiErlaubt false: nur vorbereiten (Arbeitsbild), die KI wird nicht gefragt
     * @param int  $restSek   so viele Sekunden darf ein einzelner KI-Aufruf höchstens noch dauern
     * @return array{stand:string,grund:string,aufrufe:int} stand: fertig | manuell | wartet | gesperrt | fehler | belegt
     */
    public static function verarbeite(int $dateiId, bool $kiErlaubt = true, int $restSek = 40): array
    {
        $datei = Ablage::datei($dateiId);
        if ($datei === null || $datei['status'] !== Ablage::DATEI_WARTET || (int) $datei['in_arbeit_bis'] > Umgebung::jetzt()) {
            return ['stand' => 'belegt', 'grund' => '', 'aufrufe' => 0];
        }
        // Schon MAX_VERSUCHE Anläufe gezählt, aber die Datei wartet noch: Die Anläufe sind mittendrin
        // abgebrochen (ein geordneter Fehlversuch hätte sie längst auf „Fehler“ gesetzt). Nicht noch einmal.
        if ((int) $datei['versuche'] >= self::MAX_VERSUCHE) {
            Ablage::setzeDatei($dateiId, Ablage::DATEI_FEHLER, 'abgebrochen');
            return ['stand' => 'fehler', 'grund' => 'abgebrochen', 'aufrufe' => 0];
        }
        if (!Ablage::belegeDatei($dateiId, 240)) {
            return ['stand' => 'belegt', 'grund' => '', 'aufrufe' => 0];
        }
        $auftragId = (int) $datei['auftrag_id'];
        $aufrufe = 0;
        // Bis hierhin muss die Datei fertig sein; jeder Aufruf bekommt nur, was davon übrig ist.
        $frist = microtime(true) + max(1, $restSek);
        $rest = static fn (): int => (int) floor($frist - microtime(true));
        $ende = static function (string $stand, string $grund) use (&$aufrufe): array {
            return ['stand' => $stand, 'grund' => $grund, 'aufrufe' => $aufrufe];
        };

        // a) Vorbereiten.
        $original = Tresor::lies(Tresor::pfad($auftragId, $dateiId));
        if ($original === null) {
            if (self::verschwunden($auftragId, $dateiId)) {
                return $ende('belegt', '');
            }
            Ablage::setzeDatei($dateiId, Ablage::DATEI_FEHLER, 'datei_fehlt');
            return $ende('fehler', 'datei_fehlt');
        }
        $mime = self::inhaltstyp($original, (string) $datei['mime']);
        if ($mime !== 'application/octet-stream' && $mime !== (string) $datei['mime']) {
            // Es gilt, was die Datei wirklich ist – nicht, was der Browser des Kunden gemeldet hat.
            Ablage::db()->prepare('UPDATE sb_datei SET mime = ? WHERE id = ?')->execute([$mime, $dateiId]);
        }
        $quelle = null;
        if ($mime === 'application/pdf') {
            $seiten = Leser::pdfSeiten($original);
            $grund = match (true) {
                $seiten === 0 => 'nicht_lesbar',
                $seiten === -1 => 'pdf_geschuetzt',
                // Für PDFs gibt es keinen Ausweis-Vorfilter: Ob sie überhaupt an die KI gehen, ist eine Einstellung.
                Ablage::einstellung('sb_pdf_ki') !== '1' => 'pdf_aus',
                $seiten < 0 => 'pdf_unklar',
                $seiten > Leser::PDF_MAX_SEITEN || strlen($original) > self::PDF_MAX_BYTES => 'pdf_zu_lang',
                default => '',
            };
            if ($grund !== '') {
                Ablage::setzeDatei($dateiId, Ablage::DATEI_MANUELL, $grund, ['seiten' => max(0, $seiten)]);
                return $ende('manuell', $grund);
            }
            $quelle = ['typ' => 'pdf', 'daten' => $original, 'seiten' => $seiten];
            if ((int) $datei['seiten'] !== $seiten) {
                Ablage::db()->prepare('UPDATE sb_datei SET seiten = ? WHERE id = ?')->execute([$seiten, $dateiId]);
            }
        } elseif (Bild::istBild($mime)) {
            $bild = null;
            if ((int) $datei['hat_arbeitsbild'] === 1) {
                $daten = Tresor::lies(Tresor::pfad($auftragId, $dateiId, 'bild'));
                if ($daten !== null) {
                    $bild = ['daten' => $daten, 'breite' => (int) $datei['breite'], 'hoehe' => (int) $datei['hoehe']];
                }
            }
            if ($bild === null) {
                $bild = Bild::arbeitsbild($original, $mime);
                if ($bild === null) {
                    $grund = match (true) {
                        Bild::$grund === 'zu_gross' => 'zu_gross',
                        in_array($mime, ['image/heic', 'image/heif'], true) => 'heic',
                        default => 'nicht_lesbar',
                    };
                    Ablage::setzeDatei($dateiId, Ablage::DATEI_MANUELL, $grund);
                    return $ende('manuell', $grund);
                }
                // Die Akte kann inzwischen gelöscht sein – dann wird hier nichts mehr abgelegt.
                if (self::verschwunden($auftragId, $dateiId)) {
                    return $ende('belegt', '');
                }
                Tresor::schreibe(Tresor::pfad($auftragId, $dateiId, 'bild'), $bild['daten']);
                Ablage::db()->prepare('UPDATE sb_datei SET hat_arbeitsbild = 1, breite = ?, hoehe = ? WHERE id = ?')
                    ->execute([$bild['breite'], $bild['hoehe'], $dateiId]);
            }
            $quelle = ['typ' => 'bild', 'daten' => $bild['daten'], 'breite' => $bild['breite'], 'hoehe' => $bild['hoehe']];
        } else {
            Ablage::setzeDatei($dateiId, Ablage::DATEI_MANUELL, 'nicht_lesbar');
            return $ende('manuell', 'nicht_lesbar');
        }
        unset($original);
        if (self::verschwunden($auftragId, $dateiId)) {
            return $ende('belegt', '');
        }

        // b) Dieselbe Datei wurde schon ausgewertet: Ergebnis übernehmen, kein Aufruf.
        if ((int) $datei['duplikat_von'] >= 0 && ($uebernommen = self::uebernimmDuplikat($datei)) !== null) {
            return $ende($uebernommen, 'duplikat');
        }

        if (!$kiErlaubt) {
            self::warte($dateiId, (string) $datei['status_grund']);
            return $ende('wartet', '');
        }
        $darf = Leser::bereit();
        if (!$darf['ok']) {
            self::warte($dateiId, $darf['grund']);
            return $ende('gesperrt', $darf['grund']);
        }
        if ($restSek < 8) {
            self::warte($dateiId, '');
            return $ende('wartet', '');
        }

        // c) Vorfilter am Kleinbild: Ausweise gehen nicht in voller Größe an die KI.
        if ($quelle['typ'] === 'bild' && Ablage::einstellung('sb_vorfilter') === '1') {
            $klein = Bild::verkleinere($quelle['daten'], Bild::VORFILTER_KANTE);
            if ($klein === null) {
                return $ende(...self::nachFehler($dateiId, 'intern'));
            }
            $v = Leser::vorfilter($klein['daten'], $klein['breite'], $klein['hoehe'], $auftragId, $dateiId, $rest());
            if ($v['art'] === 'gesperrt') {
                self::warte($dateiId, $v['grund']);
                return $ende('gesperrt', $v['grund']);
            }
            $aufrufe++;
            if ($v['art'] !== 'ok') {
                // Ohne Antwort des Vorfilters geht nichts weiter – er ist die Schranke für Ausweise.
                return $ende(...self::nachFehler($dateiId, $v['grund']));
            }
            if ($v['inhalt'] === 'ausweis') {
                $gespeichert = self::speichere($datei, [
                    'dokumente' => [['art' => 'ausweis', 'seiten' => '1', 'erkennung' => 'sicher', 'bildqualitaet' => 'gut', 'vollstaendig' => true, 'auffaelligkeiten' => [], 'felder' => []]],
                    'anweisungsversuch' => false,
                ], Leser::MODELL_STANDARD, 'vorfilter', Ablage::DATEI_MANUELL, 'ausweis');
                return $ende($gespeichert ? 'manuell' : 'belegt', 'ausweis');
            }
        }

        // d) Auswertung. Vorher noch einmal nachsehen, ob es die Datei noch gibt: Was gelöscht ist, geht nicht mehr an die KI.
        $modell = Leser::modell();
        if ($rest() < 8) {
            self::warte($dateiId, '');
            return $ende('wartet', '');
        }
        if (self::verschwunden($auftragId, $dateiId)) {
            return $ende('belegt', '');
        }
        $a = Leser::auswertung($modell, $quelle, 'auswertung', $auftragId, $dateiId, $rest());
        if ($a['art'] === 'gesperrt') {
            self::warte($dateiId, $a['grund']);
            return $ende('gesperrt', $a['grund']);
        }
        $aufrufe++;
        if ($a['art'] !== 'ok') {
            if ($a['grund'] === 'abgelehnt') {
                Ablage::setzeDatei($dateiId, Ablage::DATEI_MANUELL, 'ki_abgelehnt');
                return $ende('manuell', 'ki_abgelehnt');
            }
            if (in_array($a['grund'], ['limit_anbieter', 'schluessel'], true)) {
                self::warte($dateiId, 'sperre');
                return $ende('gesperrt', 'sperre');
            }
            return $ende(...self::nachFehler($dateiId, $a['grund']));
        }
        $ergebnis = $a['ergebnis'];

        // Unsichere Kernangaben: einmal mit dem stärkeren Modell nachlesen. Scheitert das, bleibt das erste Ergebnis.
        // Fehlt dafür die Zeit, bleibt es beim ersten Ergebnis – die unsicheren Angaben sind ohnehin markiert.
        if ($modell !== Leser::MODELL_STARK && Ablage::einstellung('sb_nachlesen') === '1' && self::lohntNachlesen($ergebnis)
            && $rest() >= 15 && Kosten::darfAufrufen()['ok']) {
            $n = Leser::auswertung(Leser::MODELL_STARK, $quelle, 'nachlesen', $auftragId, $dateiId, $rest());
            if ($n['art'] !== 'gesperrt') {
                $aufrufe++;
            }
            if ($n['art'] === 'ok') {
                // Hat eines der beiden Modelle Text bemerkt, der sich an die KI richtet, bleibt der Vermerk stehen.
                $bemerkt = !empty($ergebnis['anweisungsversuch']) || !empty($n['ergebnis']['anweisungsversuch']);
                $ergebnis = $n['ergebnis'];
                $ergebnis['anweisungsversuch'] = $bemerkt;
                $modell = Leser::MODELL_STARK;
            }
        }

        // e) Speichern.
        if ($ergebnis['dokumente'] === []) {
            $ergebnis['dokumente'][] = ['art' => 'unklar', 'seiten' => '', 'erkennung' => 'unsicher', 'bildqualitaet' => 'eingeschraenkt', 'vollstaendig' => true, 'auffaelligkeiten' => [], 'felder' => []];
        }
        return self::speichere($datei, $ergebnis, $modell, 'ki', Ablage::DATEI_FERTIG, '') ? $ende('fertig', '') : $ende('belegt', '');
    }

    /** Lohnt ein zweiter Blick mit dem stärkeren Modell? Nur bei lesbaren Dokumenten mit unsicherer Kernangabe oder Art. */
    public static function lohntNachlesen(array $ergebnis): bool
    {
        foreach ($ergebnis['dokumente'] as $d) {
            if ($d['bildqualitaet'] === 'unleserlich') {
                continue;
            }
            if ($d['art'] === 'unklar' || $d['erkennung'] === 'unsicher') {
                return true;
            }
            foreach ($d['felder'] as $name => $f) {
                if (Katalog::feldKritisch((string) $name) && in_array($f['status'], ['unsicher', 'unleserlich'], true)) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Gibt es die Datei nicht mehr (Akte inzwischen gelöscht)? Dann auch gleich den Aktenordner
     * wieder abräumen, falls dieser Lauf ihn eben neu angelegt hat.
     */
    private static function verschwunden(int $auftragId, int $dateiId): bool
    {
        if (Ablage::wert('SELECT 1 FROM sb_datei WHERE id = ? AND auftrag_id = ?', [$dateiId, $auftragId]) !== false) {
            return false;
        }
        if (Ablage::wert('SELECT 1 FROM sb_auftrag WHERE id = ?', [$auftragId]) === false) {
            Tresor::loescheOrdner(Tresor::ordner() . '/akten/' . $auftragId);
        }
        return true;
    }

    /**
     * Speichert das geprüfte Ergebnis einer Datei – Dokumente, Angaben und der neue Stand der Datei
     * in EINER Transaktion; frühere Ergebnisse derselben Datei werden ersetzt. Gespeichert wird nur,
     * wenn es die Datei noch gibt und sie noch wartet: Ist die Akte inzwischen gelöscht oder hat ein
     * Mitarbeiter die Datei von Hand übernommen, bleibt alles, wie es ist.
     *
     * @param array<string,mixed> $datei
     * @param array<string,mixed> $ergebnis Ergebnis von Schema::pruefeAuswertung
     * @return bool false, wenn nichts gespeichert wurde
     */
    private static function speichere(array $datei, array $ergebnis, string $modell, string $quelle, string $status, string $grund, int $duplikatVon = 0): bool
    {
        $db = Ablage::db();
        $jetzt = Umgebung::jetzt();
        $dateiId = (int) $datei['id'];
        $auftragId = (int) $datei['auftrag_id'];
        $db->exec('BEGIN IMMEDIATE');
        try {
            if (Ablage::wert('SELECT status FROM sb_datei WHERE id = ? AND auftrag_id = ?', [$dateiId, $auftragId]) !== Ablage::DATEI_WARTET) {
                $db->exec('ROLLBACK');
                self::verschwunden($auftragId, $dateiId);
                return false;
            }
            Ablage::leereDatei($dateiId);
            foreach ($ergebnis['dokumente'] as $d) {
                $db->prepare(
                    'INSERT INTO sb_dokument (datei_id, auftrag_id, art, art_ki, art_quelle, seiten, erkennung, bildqualitaet, vollstaendig, auffaelligkeiten, erstellt_am)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                )->execute([
                    $dateiId, $auftragId, $d['art'], $d['art'], $quelle, (string) $d['seiten'], $d['erkennung'], $d['bildqualitaet'],
                    $d['vollstaendig'] ? 1 : 0, (string) json_encode(array_values($d['auffaelligkeiten'])), $jetzt,
                ]);
                $dokumentId = (int) $db->lastInsertId();
                foreach ($d['felder'] as $f) {
                    $db->prepare(
                        'INSERT INTO sb_feld (dokument_id, auftrag_id, name, wert, wert_ki, lesbarkeit_ki, fundstelle, status, format_ok, format_hinweis, erstellt_am)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                    )->execute([
                        $dokumentId, $auftragId, $f['name'], $f['wert'], $f['wert_ki'], $f['lesbarkeit'], $f['fundstelle'], $f['status'],
                        $f['format_ok'] ? 1 : 0, $f['format_hinweis'], $jetzt,
                    ]);
                }
            }
            Ablage::setzeDatei($dateiId, $status, $grund, [
                'schema_version' => Katalog::SCHEMA_VERSION,
                'prompt_version' => Prompt::VERSION,
                'modell' => $modell,
                'anweisungsversuch' => empty($ergebnis['anweisungsversuch']) ? 0 : 1,
                'duplikat_von' => $duplikatVon,
                'naechster_versuch' => 0,
                // Das Ergebnis der KI, wie es war – Vorlage für identische Dateien (uebernimmDuplikat).
                'ergebnis_ki' => (string) json_encode(Schema::rohform($ergebnis), JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
            ]);
            $db->exec('COMMIT');
        } catch (\Throwable $fehler) {
            $db->exec('ROLLBACK');
            throw $fehler;
        }
        $arten = array_map(static fn (array $d): string => Katalog::artName($d['art'], true), $ergebnis['dokumente']);
        Ablage::protokoll('ausgewertet', $auftragId, 'system', [
            'datei_id' => $dateiId,
            'notiz' => implode(', ', $arten) . ($duplikatVon > 0 ? ' (übernommen, kein KI-Aufruf)' : ''),
        ]);
        return true;
    }

    /**
     * Sucht eine bereits ausgewertete Datei mit demselben Inhalt (SHA-256) und demselben Schema-
     * und Prompt-Stand und übernimmt deren KI-Ergebnis. Vorlage ist das gespeicherte, unveränderte
     * Ergebnis der KI (sb_datei.ergebnis_ki) – nie die Zeilen der anderen Akte: Was dort ein
     * Mitarbeiter bestätigt, berichtigt, umsortiert oder entfernt hat, wandert nicht mit. Das
     * Ergebnis läuft dabei noch einmal durch dieselbe Prüfung wie eine frische Antwort der KI.
     *
     * @param array<string,mixed> $datei
     * @return string|null null = keine Vorlage; sonst der neue Stand (fertig | manuell | belegt)
     */
    private static function uebernimmDuplikat(array $datei): ?string
    {
        $hash = (string) $datei['sha256'];
        if (preg_match('/^[a-f0-9]{64}$/D', $hash) !== 1) {
            return null;
        }
        $vorlage = Ablage::eine(
            "SELECT id, status, status_grund, modell, ergebnis_ki FROM sb_datei
              WHERE sha256 = ? AND id <> ? AND schema_version = ? AND prompt_version = ? AND ergebnis_ki <> ''
                AND (status = 'fertig' OR (status = 'manuell' AND status_grund = 'ausweis'))
              ORDER BY id DESC LIMIT 1",
            [$hash, (int) $datei['id'], Katalog::SCHEMA_VERSION, Prompt::VERSION]
        );
        if ($vorlage === null) {
            return null;
        }
        $ergebnis = Schema::pruefeAuswertung(json_decode((string) $vorlage['ergebnis_ki'], true));
        if ($ergebnis === null || $ergebnis['dokumente'] === []) {
            return null;
        }
        $ausweis = (string) $vorlage['status'] === Ablage::DATEI_MANUELL;
        $gespeichert = self::speichere(
            $datei,
            $ergebnis,
            (string) $vorlage['modell'],
            $ausweis ? 'vorfilter' : 'ki',
            $ausweis ? Ablage::DATEI_MANUELL : Ablage::DATEI_FERTIG,
            $ausweis ? 'ausweis' : '',
            (int) $vorlage['id']
        );
        return $gespeichert ? ($ausweis ? 'manuell' : 'fertig') : 'belegt';
    }

    /**
     * Datei bleibt in der Warteschlange; der Grund steht für den Admin-Bereich dabei. Das ist kein
     * Fehlversuch – der beim Belegen gezählte Anlauf wird zurückgenommen.
     */
    private static function warte(int $dateiId, string $grund): void
    {
        Ablage::gibDateiZurueck($dateiId, in_array($grund, self::SPERRGRUENDE, true) ? $grund : '');
    }

    /**
     * Nach einem Fehlversuch: später noch einmal, nach MAX_VERSUCHE Anläufen „Fehler“. Gezählt wurde
     * der Anlauf schon beim Belegen.
     *
     * @return array{0:string,1:string} Stand und Grund für die Rückgabe von verarbeite()
     */
    private static function nachFehler(int $dateiId, string $art): array
    {
        $datei = Ablage::datei($dateiId);
        if ($datei === null || $datei['status'] !== Ablage::DATEI_WARTET) {
            return ['fehler', $art];
        }
        $versuche = max(1, (int) $datei['versuche']);
        if ($versuche >= self::MAX_VERSUCHE) {
            Ablage::setzeDatei($dateiId, Ablage::DATEI_FEHLER, mb_substr($art, 0, 40), ['versuche' => $versuche]);
            return ['fehler', $art];
        }
        Ablage::setzeDatei($dateiId, Ablage::DATEI_WARTET, 'erneut', [
            'versuche' => $versuche,
            'naechster_versuch' => Umgebung::jetzt() + (self::WARTEZEIT[$versuche - 1] ?? 1800),
        ]);
        return ['fehler', $art];
    }

    /**
     * Inhaltstyp aus dem Inhalt selbst (nicht aus dem Dateinamen). HEIC erkennt fileinfo nicht
     * überall – dort gilt die Kennung am Dateianfang, zuletzt die Angabe aus der Annahme.
     */
    public static function inhaltstyp(string $inhalt, string $gemeldet): string
    {
        $kopf = substr($inhalt, 0, 16);
        if (str_starts_with(ltrim($kopf), '%PDF-')) {
            return 'application/pdf';
        }
        if (str_starts_with($kopf, "\xFF\xD8\xFF")) {
            return 'image/jpeg';
        }
        if (str_starts_with($kopf, "\x89PNG\r\n\x1A\n")) {
            return 'image/png';
        }
        if (str_starts_with($kopf, 'RIFF') && substr($kopf, 8, 4) === 'WEBP') {
            return 'image/webp';
        }
        if (substr($kopf, 4, 4) === 'ftyp' && in_array(substr($kopf, 8, 4), ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heim', 'heis'], true)) {
            return 'image/heic';
        }
        if (class_exists(\finfo::class)) {
            $typ = (new \finfo(FILEINFO_MIME_TYPE))->buffer($inhalt);
            if (is_string($typ) && ($typ === 'application/pdf' || Bild::istBild($typ))) {
                return $typ;
            }
        }
        return in_array($gemeldet, ['image/heic', 'image/heif'], true) ? $gemeldet : 'application/octet-stream';
    }
}
