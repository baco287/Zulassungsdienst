<?php
/**
 * KI-Sachbearbeiter – Annahme: übernimmt einen Auftrag aus dem bestehenden Bestellformular.
 *
 * Das Formular (api/auftrag.php) stellt jede Anfrage wie bisher als E-Mail zu. Erst DANACH – und
 * nur, wenn die Annahme eingeschaltet ist – ruft es uebernimm(): Die Angaben und die hochgeladenen
 * Dateien werden verschlüsselt in den Eingangsordner gelegt. Mehr passiert in der Anfrage des
 * Kunden nicht: keine Datenbank, kein KI-Aufruf, keine Bibliotheken. Den Rest erledigt der
 * Verarbeitungslauf (Lauf.php), der den Eingangsordner wie eine Warteschlange abarbeitet.
 *
 * Damit gilt:
 * - Es gibt nur EIN Upload-System – das vorhandene.
 * - Scheitert hier etwas, merkt der Kunde nichts: Seine Anfrage ist längst per E-Mail zugestellt.
 * - Ein halb geschriebener Eingang wird nie verarbeitet (erst Hilfsordner, dann umbenennen).
 *
 * AUSLIEFERUNGSZUSTAND: aus. Eingeschaltet wird im Admin-Bereich (Einstellungen); der Schalter ist
 * eine Datei im Datenordner (sachbearbeiter/ANNAHME_AN), damit das Formular ihn ohne Datenbank
 * lesen kann. Vor dem Einschalten: docs/ki-sachbearbeiter/BETRIEB.md, Abschnitt „Vor dem Echtbetrieb“.
 *
 * Diese Datei hängt nur an Umgebung.php und Tresor.php.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Umgebung;

require_once dirname(__DIR__) . '/Umgebung.php';
require_once __DIR__ . '/Tresor.php';

final class Annahme
{
    /** Liegen so viele Eingänge unverarbeitet da, wird nichts mehr angenommen (der Lauf steht offenbar). */
    public const MAX_WARTEND = 400;

    /** So lange darf ein Eingang höchstens unverarbeitet liegen; danach wird er entfernt (raeumeReste). */
    public const MAX_ALTER_TAGE = 14;

    /** Höchstens so viele Dateien und Bytes je Eingang – dieselben Grenzen wie im Formular. */
    public const MAX_DATEIEN = 12;
    public const MAX_BYTES = 26214400;

    private const MUSTER_REFERENZ = '/^(?:KZP|DZ)-\d{8}-[A-Z0-9]{4}$/D';

    public static function eingeschaltet(): bool
    {
        try {
            return is_file(Tresor::ordner() . '/ANNAHME_AN');
        } catch (\Throwable) {
            return false;
        }
    }

    /** Schaltet die Annahme ein oder aus (Admin-Bereich). */
    public static function schalte(bool $an): void
    {
        $datei = Tresor::ordner() . '/ANNAHME_AN';
        if ($an) {
            if (@file_put_contents($datei, (string) Umgebung::jetzt(), LOCK_EX) === false) {
                throw new \RuntimeException('Der Schalter für die Annahme lässt sich nicht setzen.');
            }
            return;
        }
        if (is_file($datei) && !@unlink($datei)) {
            throw new \RuntimeException('Der Schalter für die Annahme lässt sich nicht zurücksetzen.');
        }
    }

    /**
     * Legt einen Eingang ab. true, wenn er im Eingangsordner liegt; false, wenn die Annahme aus ist
     * oder etwas nicht gepasst hat. Wirft nie – das Formular darf davon nichts merken.
     *
     * @param array<string,mixed> $angaben referenz, art (auftrag|unterlagen), leistung, leistung_slug,
     *                                     kundenart, name, email, telefon, plz, ort, fahrzeug, anmerkung
     * @param list<array{name:string,mime:string,data:string,size?:int}> $dateien
     * @param bool $erzwingen true nur für Testaufträge aus dem Admin-Bereich (Schalter wird nicht geprüft)
     */
    public static function uebernimm(array $angaben, array $dateien, bool $erzwingen = false): bool
    {
        try {
            if (!$erzwingen && !self::eingeschaltet()) {
                return false;
            }
            if (!Tresor::bereit() || count($dateien) > self::MAX_DATEIEN || count(self::wartende()) >= self::MAX_WARTEND) {
                return false;
            }
            $art = ($angaben['art'] ?? '') === 'unterlagen' ? 'unterlagen' : (($angaben['art'] ?? '') === 'test' ? 'test' : 'auftrag');
            if ($art === 'unterlagen' && $dateien === []) {
                return false;
            }

            $referenz = self::zeile($angaben['referenz'] ?? '', 40);
            $angabe = '';
            if (preg_match(self::MUSTER_REFERENZ, $referenz) !== 1 && !($art === 'test' && preg_match('/^TEST-\d{8}-[A-Z0-9]{4}$/D', $referenz) === 1)) {
                // Bei nachgereichten Unterlagen tippt der Kunde die Referenz selbst – was nicht wie eine
                // unserer Nummern aussieht, wird nur als Angabe mitgeführt und nie als Schlüssel benutzt.
                $angabe = $referenz;
                $referenz = 'OHNE-' . date('Ymd', Umgebung::jetzt()) . '-' . strtoupper(bin2hex(random_bytes(3)));
            }

            $eintraege = [];
            $summe = 0;
            foreach (array_values($dateien) as $i => $datei) {
                $inhalt = $datei['data'] ?? null;
                if (!is_string($inhalt) || $inhalt === '') {
                    continue;
                }
                $summe += strlen($inhalt);
                if ($summe > self::MAX_BYTES) {
                    return false;
                }
                $eintraege[] = [
                    'nr'     => $i + 1,
                    'name'   => self::dateiname((string) ($datei['name'] ?? '')),
                    'mime'   => self::zeile($datei['mime'] ?? '', 80),
                    'bytes'  => strlen($inhalt),
                    'sha256' => hash('sha256', $inhalt),
                    'inhalt' => $inhalt,
                ];
            }

            $kopf = [
                'version'         => 1,
                'eingang_am'      => Umgebung::jetzt(),
                'referenz'        => $referenz,
                'referenz_angabe' => self::zeile($angabe, 80),
                'art'             => $art,
                'leistung'        => self::zeile($angaben['leistung'] ?? '', 120),
                'leistung_slug'   => preg_match('/^[a-z0-9-]{1,40}$/D', (string) ($angaben['leistung_slug'] ?? '')) === 1 ? (string) $angaben['leistung_slug'] : '',
                'kundenart'       => stripos((string) ($angaben['kundenart'] ?? ''), 'gewerb') !== false || stripos((string) ($angaben['kundenart'] ?? ''), 'autohaus') !== false ? 'gewerbe' : 'privat',
                'name'            => self::zeile($angaben['name'] ?? '', 200),
                'email'           => self::zeile($angaben['email'] ?? '', 200),
                'telefon'         => self::zeile($angaben['telefon'] ?? '', 60),
                'plz'             => self::zeile($angaben['plz'] ?? '', 10),
                'ort'             => self::zeile($angaben['ort'] ?? '', 120),
                'fahrzeug'        => self::zeile($angaben['fahrzeug'] ?? '', 200),
                'anmerkung'       => mb_substr(trim((string) preg_replace('/[^\P{C}\n]+/u', ' ', (string) ($angaben['anmerkung'] ?? ''))), 0, 2000),
                'dateien'         => array_map(static fn (array $e): array => array_diff_key($e, ['inhalt' => true]), $eintraege),
            ];

            $eingang = Tresor::eingangOrdner();
            $name = date('Ymd-His', Umgebung::jetzt()) . '-' . bin2hex(random_bytes(6));
            $tmp = $eingang . '/.neu-' . $name;
            if (!@mkdir($tmp, 0700)) {
                return false;
            }
            try {
                foreach ($eintraege as $e) {
                    Tresor::schreibe($tmp . '/' . sprintf('%02d', $e['nr']) . '.bin', $e['inhalt']);
                }
                Tresor::schreibe($tmp . '/auftrag.bin', (string) json_encode($kopf, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
                if (!@rename($tmp, $eingang . '/' . $name)) {
                    throw new \RuntimeException('Eingang kann nicht bereitgestellt werden.');
                }
            } catch (\Throwable $e) {
                Tresor::loescheOrdner($tmp);
                throw $e;
            }
            return true;
        } catch (\Throwable $fehler) {
            error_log('KI-Sachbearbeiter: Annahme fehlgeschlagen (' . $fehler::class . ')');
            return false;
        }
    }

    /**
     * Fertig bereitgestellte Eingänge, älteste zuerst (der Name beginnt mit Datum und Uhrzeit).
     *
     * @return list<string> Ordnernamen
     */
    public static function wartende(): array
    {
        $liste = [];
        foreach (@scandir(Tresor::eingangOrdner()) ?: [] as $name) {
            if (preg_match('/^\d{8}-\d{6}-[a-f0-9]{12}$/D', $name) === 1) {
                $liste[] = $name;
            }
        }
        sort($liste);
        return $liste;
    }

    /**
     * Kopf eines Eingangs (die Angaben und die Liste der Dateien, ohne Inhalte). null, wenn er
     * nicht lesbar ist.
     *
     * @return array<string,mixed>|null
     */
    public static function kopf(string $name): ?array
    {
        if (preg_match('/^\d{8}-\d{6}-[a-f0-9]{12}$/D', $name) !== 1) {
            return null;
        }
        $json = Tresor::lies(Tresor::eingangOrdner() . '/' . $name . '/auftrag.bin');
        $kopf = is_string($json) ? json_decode($json, true) : null;
        return is_array($kopf) && is_array($kopf['dateien'] ?? null) ? $kopf : null;
    }

    /** Pfad der verschlüsselten Datei Nummer $nr eines Eingangs. */
    public static function dateiPfad(string $name, int $nr): string
    {
        return Tresor::eingangOrdner() . '/' . $name . '/' . sprintf('%02d', $nr) . '.bin';
    }

    public static function entferne(string $name): void
    {
        if (preg_match('/^\.?(?:neu-)?\d{8}-\d{6}-[a-f0-9]{12}$/D', $name) === 1) {
            Tresor::loescheOrdner(Tresor::eingangOrdner() . '/' . $name);
        }
    }

    /**
     * Räumt den Eingangsordner auf: liegen gebliebene Hilfsordner (abgebrochene Annahme) nach einer
     * Stunde, und Eingänge, die sich auch nach MAX_ALTER_TAGE nicht einsortieren ließen (nicht
     * lesbar, etwa weil ihr Schlüssel fehlt). Nichts soll hier unbefristet liegen bleiben – der
     * Auftrag selbst steht ohnehin im Postfach.
     *
     * @return int Zahl der entfernten, nie einsortierten Eingänge
     */
    public static function raeumeReste(): int
    {
        $eingang = Tresor::eingangOrdner();
        $entfernt = 0;
        foreach (@scandir($eingang) ?: [] as $name) {
            $alter = time() - (int) @filemtime($eingang . '/' . $name);
            if (str_starts_with($name, '.neu-') && $alter > 3600) {
                Tresor::loescheOrdner($eingang . '/' . $name);
            } elseif (preg_match('/^\d{8}-\d{6}-[a-f0-9]{12}$/D', $name) === 1 && $alter > self::MAX_ALTER_TAGE * 86400) {
                Tresor::loescheOrdner($eingang . '/' . $name);
                $entfernt++;
            }
        }
        return $entfernt;
    }

    private static function zeile(mixed $wert, int $max): string
    {
        $text = is_scalar($wert) ? (string) $wert : '';
        $text = preg_replace('/[\p{C}\s]+/u', ' ', $text) ?? '';
        return mb_substr(trim($text), 0, $max);
    }

    /** Dateiname nur aus unbedenklichen Zeichen (das Formular vergibt ihn ohnehin schon neu). */
    private static function dateiname(string $name): string
    {
        $name = preg_replace('/[^A-Za-z0-9._-]+/', '-', $name) ?? '';
        $name = trim($name, '-.');
        return $name === '' ? 'unterlage' : substr($name, 0, 80);
    }
}
