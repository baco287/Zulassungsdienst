<?php
/**
 * KI-Sachbearbeiter – Tresor: verschlüsselte Ablage der Kundendokumente außerhalb des Web-Ordners.
 *
 * ORT: <Datenordner>/sachbearbeiter/ (neben assistent.sqlite, nie per Adresse abrufbar, vom Deploy
 * nie angefasst). Darin
 *   eingang/   frisch angenommene Aufträge, bis der Verarbeitungslauf sie einsortiert (Annahme.php)
 *   akten/<Auftragsnummer>/<Dateinummer>.bin        Original, verschlüsselt
 *   akten/<Auftragsnummer>/<Dateinummer>.bild.bin   verkleinertes Arbeitsbild (JPEG), verschlüsselt
 *
 * VERSCHLÜSSELUNG: AES-256-GCM je Datei mit eigenem Zufallswert. Der Schlüssel kommt – wenn der
 * Deploy ihn hinterlegt hat – aus intern/zugang-daten.php (Feld „akten_schluessel“, GitHub-Secret
 * AKTEN_SCHLUESSEL) und liegt damit NICHT im selben Ordner wie die Dokumente: Wer nur den
 * Datenordner in die Hand bekommt (Sicherung, Fehlkonfiguration), kann nichts lesen. Fehlt das
 * Secret, entsteht beim ersten Gebrauch ein Schlüssel im Datenordner (sachbearbeiter/schluessel.key);
 * das schützt nur noch gegen versehentliches Ausliefern einzelner Dateien. Jede Datei merkt sich,
 * mit welchem der beiden Schlüssel sie geschrieben wurde – ein später hinterlegtes Secret macht
 * ältere Dateien nicht unlesbar.
 *
 * Diese Klasse hängt nur an Umgebung.php. Das Bestellformular (api/auftrag.php) bindet sie über
 * Annahme.php ein, ohne den übrigen Assistenten zu laden.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Umgebung;

final class Tresor
{
    private const KENNUNG = 'KZPT1';
    private const VERFAHREN = 'aes-256-gcm';

    /** @var array<string,?string> Schlüssel je Quelle („D“ Deploy, „L“ lokal im Datenordner) */
    private static array $schluessel = [];
    private static string $schluesselOrdner = '';

    /** Wurzel der Ablage; wird mit 0700 und eigener Sperre angelegt. */
    public static function ordner(): string
    {
        $ordner = Umgebung::datenOrdner() . '/sachbearbeiter';
        self::lege($ordner);
        if (!is_file($ordner . '/.htaccess')) {
            @file_put_contents($ordner . '/.htaccess', "# Kundendokumente: nie direkt abrufbar.\nRequire all denied\n", LOCK_EX);
        }
        return $ordner;
    }

    public static function eingangOrdner(): string
    {
        $ordner = self::ordner() . '/eingang';
        self::lege($ordner);
        return $ordner;
    }

    public static function aktenOrdner(int $auftragId): string
    {
        if ($auftragId < 1) {
            throw new \InvalidArgumentException('Ungültige Auftragsnummer.');
        }
        $ordner = self::ordner() . '/akten/' . $auftragId;
        self::lege($ordner);
        return $ordner;
    }

    /**
     * Vorhandene Aktenordner (ohne einen anzulegen).
     *
     * @return array<int,int> Auftragsnummer => Zeitpunkt der letzten Änderung des Ordners
     */
    public static function aktenListe(): array
    {
        $wurzel = self::ordner() . '/akten';
        $liste = [];
        foreach (@scandir($wurzel) ?: [] as $name) {
            if (preg_match('/^[1-9]\d{0,11}$/D', $name) === 1 && is_dir($wurzel . '/' . $name)) {
                $liste[(int) $name] = (int) @filemtime($wurzel . '/' . $name);
            }
        }
        return $liste;
    }

    /** Pfad einer abgelegten Datei: $art „original“ oder „bild“. */
    public static function pfad(int $auftragId, int $dateiId, string $art = 'original'): string
    {
        if ($dateiId < 1) {
            throw new \InvalidArgumentException('Ungültige Dateinummer.');
        }
        return self::aktenOrdner($auftragId) . '/' . $dateiId . ($art === 'bild' ? '.bild.bin' : '.bin');
    }

    /** true, wenn Verschlüsselung möglich ist (openssl mit AES-256-GCM). */
    public static function bereit(): bool
    {
        return function_exists('openssl_encrypt') && in_array(self::VERFAHREN, openssl_get_cipher_methods(), true);
    }

    /** Verschlüsselt $klar; wirft, wenn das nicht geht – unverschlüsselt wird nie abgelegt. */
    public static function verschluessle(string $klar): string
    {
        if (!self::bereit()) {
            throw new \RuntimeException('Verschlüsselung nicht verfügbar.');
        }
        [$quelle, $schluessel] = self::aktuellerSchluessel();
        $zufall = random_bytes(12);
        $kopf = self::KENNUNG . $quelle;
        $marke = '';
        $geheim = openssl_encrypt($klar, self::VERFAHREN, $schluessel, OPENSSL_RAW_DATA, $zufall, $marke, $kopf, 16);
        if (!is_string($geheim) || strlen($marke) !== 16) {
            throw new \RuntimeException('Verschlüsselung fehlgeschlagen.');
        }
        return $kopf . $zufall . $marke . $geheim;
    }

    /** Entschlüsselt; null bei fremdem Format, falschem Schlüssel oder veränderter Datei. */
    public static function entschluessle(string $blob): ?string
    {
        $kopfLaenge = strlen(self::KENNUNG) + 1;
        if (!self::bereit() || strlen($blob) < $kopfLaenge + 28 || !str_starts_with($blob, self::KENNUNG)) {
            return null;
        }
        $quelle = $blob[$kopfLaenge - 1];
        $schluessel = self::schluesselVon($quelle);
        if ($schluessel === null) {
            return null;
        }
        $klar = openssl_decrypt(
            substr($blob, $kopfLaenge + 28),
            self::VERFAHREN,
            $schluessel,
            OPENSSL_RAW_DATA,
            substr($blob, $kopfLaenge, 12),
            substr($blob, $kopfLaenge + 12, 16),
            substr($blob, 0, $kopfLaenge)
        );
        return is_string($klar) ? $klar : null;
    }

    /** Schreibt verschlüsselt und in einem Zug (erst Hilfsdatei, dann umbenennen). */
    public static function schreibe(string $pfad, string $klar): void
    {
        $tmp = $pfad . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, self::verschluessle($klar), LOCK_EX) === false) {
            @unlink($tmp);
            throw new \RuntimeException('Datei kann nicht abgelegt werden.');
        }
        @chmod($tmp, 0600);
        if (!@rename($tmp, $pfad)) {
            @unlink($tmp);
            throw new \RuntimeException('Datei kann nicht abgelegt werden.');
        }
    }

    public static function lies(string $pfad): ?string
    {
        if (!is_file($pfad)) {
            return null;
        }
        $blob = @file_get_contents($pfad);
        return is_string($blob) ? self::entschluessle($blob) : null;
    }

    /**
     * Löscht einen Ordner der Ablage samt Inhalt. Nur unterhalb von ordner() und nie die Wurzel
     * selbst – ein Fehler im Aufrufer soll nie etwas anderes treffen. Verknüpfungen werden entfernt,
     * nicht verfolgt.
     */
    public static function loescheOrdner(string $pfad): void
    {
        $wurzel = realpath(self::ordner());
        $ziel = realpath($pfad);
        if ($wurzel === false || $ziel === false || !is_dir($ziel) || is_link($pfad)
            || !str_starts_with($ziel, $wurzel . DIRECTORY_SEPARATOR)) {
            return;
        }
        $eintraege = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($ziel, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($eintraege as $eintrag) {
            ($eintrag->isDir() && !$eintrag->isLink()) ? @rmdir($eintrag->getPathname()) : @unlink($eintrag->getPathname());
        }
        @rmdir($ziel);
    }

    /** Woher der Schlüssel für neue Dateien kommt: „deploy“ (getrennt von den Dokumenten) oder „lokal“. */
    public static function schluesselQuelle(): string
    {
        return self::aktuellerSchluessel()[0] === 'D' ? 'deploy' : 'lokal';
    }

    /** @return array{0:string,1:string} Quelle und Schlüssel für neue Dateien */
    private static function aktuellerSchluessel(): array
    {
        $deploy = self::schluesselVon('D');
        if ($deploy !== null) {
            return ['D', $deploy];
        }
        $lokal = self::schluesselVon('L');
        if ($lokal === null) {
            throw new \RuntimeException('Kein Schlüssel für die Ablage.');
        }
        return ['L', $lokal];
    }

    private static function schluesselVon(string $quelle): ?string
    {
        // Tests wechseln den Datenordner: Dann gilt auch ein anderer Schlüssel.
        $ordner = Umgebung::datenOrdner();
        if (self::$schluesselOrdner !== $ordner) {
            self::$schluessel = [];
            self::$schluesselOrdner = $ordner;
        }
        if (!array_key_exists($quelle, self::$schluessel)) {
            self::$schluessel[$quelle] = match ($quelle) {
                'D' => self::deploySchluessel(),
                'L' => self::lokalerSchluessel(),
                default => null,
            };
        }
        return self::$schluessel[$quelle];
    }

    /** Schlüssel aus intern/zugang-daten.php (64 Hex-Zeichen) oder der Umgebung (Tests, lokale Arbeit). */
    private static function deploySchluessel(): ?string
    {
        $hex = getenv('KZP_AKTEN_SCHLUESSEL');
        if (!is_string($hex) || $hex === '') {
            $hex = '';
            $datei = dirname(__DIR__) . '/zugang-daten.php';
            if (is_file($datei)) {
                ob_start();
                try {
                    $inhalt = (static fn (string $p): mixed => include $p)($datei);
                } catch (\Throwable) {
                    $inhalt = null;
                } finally {
                    ob_end_clean();
                }
                if (is_array($inhalt) && is_string($inhalt['akten_schluessel'] ?? null)) {
                    $hex = $inhalt['akten_schluessel'];
                }
            }
        }
        $hex = trim($hex);
        return preg_match('/^[a-f0-9]{64}$/Di', $hex) === 1 ? (string) hex2bin($hex) : null;
    }

    /** Schlüssel im Datenordner; entsteht beim ersten Gebrauch unter einer Sperre. */
    private static function lokalerSchluessel(): ?string
    {
        $pfad = self::ordner() . '/schluessel.key';
        $datei = @fopen($pfad, 'c+');
        if ($datei === false) {
            return null;
        }
        try {
            flock($datei, LOCK_EX);
            $hex = trim((string) stream_get_contents($datei));
            if (preg_match('/^[a-f0-9]{64}$/D', $hex) !== 1) {
                $hex = bin2hex(random_bytes(32));
                ftruncate($datei, 0);
                rewind($datei);
                fwrite($datei, $hex);
                fflush($datei);
            }
        } finally {
            flock($datei, LOCK_UN);
            fclose($datei);
        }
        @chmod($pfad, 0600);
        return (string) hex2bin($hex);
    }

    private static function lege(string $ordner): void
    {
        if (!is_dir($ordner) && !@mkdir($ordner, 0700, true) && !is_dir($ordner)) {
            throw new \RuntimeException('Ablage kann nicht angelegt werden.');
        }
    }
}
