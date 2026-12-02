<?php
/**
 * KI-Sachbearbeiter – Bild: macht aus einem hochgeladenen Foto ein Arbeitsbild.
 *
 * Handyfotos sind groß (12 Megapixel und mehr), oft gedreht gespeichert und manchmal im
 * HEIC-Format. Die KI braucht davon nur einen Bruchteil: Das Arbeitsbild ist ein aufrecht
 * gedrehtes JPEG mit höchstens ARBEIT_KANTE Pixeln an der langen Seite. Es dient
 *   - der Auswertung (weniger Tokens, feste und bekannte Größe),
 *   - der Anzeige im Admin-Bereich (schnell, in jedem Browser darstellbar),
 *   - als Quelle des Kleinbilds für den Vorfilter (VORFILTER_KANTE: Schrift ist darauf nicht mehr
 *     lesbar, ein Ausweis mit Passbild aber noch als solcher zu erkennen).
 * Beim Neu-Kodieren fallen auch alle Metadaten des Fotos weg (Aufnahmeort, Gerät).
 *
 * GD genügt für JPEG, PNG und WEBP. HEIC kann nur Imagick lesen (wenn der Server es mitbringt);
 * sonst bleibt eine HEIC-Datei ohne Arbeitsbild und geht in die Prüfung von Hand.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

final class Bild
{
    /**
     * Lange Kante des Arbeitsbilds in Pixeln. Dasselbe Bild geht an die KI: Die aktuellen Modelle
     * (Claude Haiku 5.5, Sonnet 5.5) nehmen Bilder bis 2576 Pixel und 4784 Bild-Tokens unverkleinert
     * an (Dokumentation „Vision“, Stand 02.12.2026). 2000 × 1500 Pixel sind 3888 Tokens – darunter
     * bleibt Kleingedrucktes auf einem ganz fotografierten Fahrzeugschein lesbar, darüber rechnet
     * die API ohnehin herunter.
     */
    public const ARBEIT_KANTE = 2000;

    /** Lange Kante des Kleinbilds für den Vorfilter. */
    public const VORFILTER_KANTE = 256;

    /** Größer wird nicht dekodiert (Schutz vor Speichermangel und Dekompressionsbomben). */
    private const MAX_PIXEL = 50000000;

    private const JPEG_GUETE = 85;

    /**
     * Speicher je Bildpunkt beim Aufbereiten mit GD: 4 Byte für das entpackte Bild, noch einmal so
     * viel für die gedrehte Kopie eines Hochkantfotos, dazu Verwaltung. Plus ein fester Sockel für
     * das Programm selbst und die Datei im Speicher (Original, entschlüsselte Kopie).
     */
    private const BYTES_JE_PIXEL = 9;
    private const SPEICHER_SOCKEL = 64 * 1024 * 1024;
    private const SPEICHER_HOECHSTENS = 768 * 1024 * 1024;

    /**
     * Warum das letzte arbeitsbild() kein Bild geliefert hat: '' (nicht lesbar) oder 'zu_gross'
     * (mehr Bildpunkte, als erlaubt sind oder als in den Arbeitsspeicher dieses Servers passen).
     */
    public static string $grund = '';

    /** Was auf diesem Server geht: ['gd' => bool, 'imagick' => bool, 'heic' => bool]. */
    public static function faehigkeiten(): array
    {
        $imagick = class_exists(\Imagick::class);
        $heic = false;
        if ($imagick) {
            try {
                $heic = \Imagick::queryFormats('HEI*') !== [];
            } catch (\Throwable) {
                $heic = false;
            }
        }
        return ['gd' => function_exists('imagecreatefromstring') && function_exists('imagejpeg'), 'imagick' => $imagick, 'heic' => $heic];
    }

    /** true, wenn der Inhalt ein Bildformat ist, aus dem sich ein Arbeitsbild machen lässt. */
    public static function istBild(string $mime): bool
    {
        return in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'], true);
    }

    /**
     * Arbeitsbild aus dem Original. null, wenn sich das Bild nicht lesen lässt.
     *
     * @return array{daten:string,breite:int,hoehe:int}|null
     */
    public static function arbeitsbild(string $original, string $mime, int $kante = self::ARBEIT_KANTE): ?array
    {
        self::$grund = '';
        $faehig = self::faehigkeiten();
        $heic = in_array($mime, ['image/heic', 'image/heif'], true);
        try {
            if ($heic) {
                return $faehig['heic'] ? self::mitImagick($original, $kante) : null;
            }
            if ($faehig['gd']) {
                $bild = self::mitGd($original, $mime, $kante);
                if ($bild !== null) {
                    self::$grund = '';
                    return $bild;
                }
            }
            $bild = $faehig['imagick'] ? self::mitImagick($original, $kante) : null;
            if ($bild !== null) {
                self::$grund = '';
            }
            return $bild;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Verkleinert ein JPEG (das Arbeitsbild) auf eine kürzere lange Kante.
     *
     * @return array{daten:string,breite:int,hoehe:int}|null
     */
    public static function verkleinere(string $jpeg, int $kante): ?array
    {
        $faehig = self::faehigkeiten();
        try {
            if ($faehig['gd']) {
                $bild = self::mitGd($jpeg, 'image/jpeg', $kante, false);
                if ($bild !== null) {
                    return $bild;
                }
            }
            return $faehig['imagick'] ? self::mitImagick($jpeg, $kante) : null;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Bis zu wie vielen Megapixeln kann dieser Server ein Foto mit GD aufbereiten? Hängt am
     * Arbeitsspeicher, den PHP hier bekommt (für den Selbsttest).
     */
    public static function hoechstensMegapixel(): int
    {
        $vorher = (string) ini_get('memory_limit');
        $grenze = self::hebeSpeicher(self::SPEICHER_HOECHSTENS);
        // Nur gemessen, nicht gebraucht: das Limit wieder zurückstellen.
        @ini_set('memory_limit', $vorher);
        if ($grenze === 0) {
            return intdiv(self::MAX_PIXEL, 1000000);
        }
        return (int) max(0, min(self::MAX_PIXEL, intdiv(max(0, $grenze - self::SPEICHER_SOCKEL), self::BYTES_JE_PIXEL)) / 1000000);
    }

    /**
     * Hebt das Speicherlimit auf mindestens $bedarf Bytes an, wo der Server das erlaubt, und gibt
     * das danach geltende Limit zurück (0 = unbegrenzt).
     */
    private static function hebeSpeicher(int $bedarf): int
    {
        $grenze = self::bytes((string) ini_get('memory_limit'));
        if ($grenze > 0 && $grenze < $bedarf) {
            @ini_set('memory_limit', (string) min($bedarf, self::SPEICHER_HOECHSTENS));
            $grenze = self::bytes((string) ini_get('memory_limit'));
        }
        return $grenze;
    }

    /**
     * Zahl der Tokens, die ein Bild dieser Größe bei Claude kostet: ⌈Breite ÷ 28⌉ × ⌈Höhe ÷ 28⌉,
     * höchstens 4784 (Dokumentation „Vision“, Stand 02.12.2026). Für die Kostenschätzung vor dem
     * Aufruf; abgerechnet wird nach den Zahlen der Antwort.
     */
    public static function tokens(int $breite, int $hoehe): int
    {
        return min(4784, (int) (ceil(max(1, $breite) / 28) * ceil(max(1, $hoehe) / 28)));
    }

    /** @return array{daten:string,breite:int,hoehe:int}|null */
    private static function mitGd(string $original, string $mime, int $kante, bool $drehen = true): ?array
    {
        $masse = @getimagesizefromstring($original);
        if (!is_array($masse) || $masse[0] < 1 || $masse[1] < 1) {
            return null;
        }
        if ($masse[0] * $masse[1] > self::MAX_PIXEL) {
            self::$grund = 'zu_gross';
            return null;
        }
        // Ein 12-Megapixel-Foto braucht entpackt und gedreht rund 110 MB (plus Sockel). Reicht der Arbeitsspeicher
        // nicht (und lässt er sich nicht anheben), wird das Bild gar nicht erst entpackt: Speichermangel
        // lässt sich nicht abfangen und risse den ganzen Lauf mit.
        $bedarf = (int) ($masse[0] * $masse[1] * self::BYTES_JE_PIXEL + self::SPEICHER_SOCKEL + 2 * strlen($original));
        $grenze = self::hebeSpeicher($bedarf);
        if ($grenze > 0 && $grenze < $bedarf) {
            self::$grund = 'zu_gross';
            return null;
        }
        $bild = @imagecreatefromstring($original);
        if ($bild === false) {
            return null;
        }
        if ($drehen && $mime === 'image/jpeg') {
            $bild = self::aufrecht($bild, $original);
        }
        $breite = imagesx($bild);
        $hoehe = imagesy($bild);
        $faktor = min(1.0, $kante / max($breite, $hoehe));
        $neuB = max(1, (int) round($breite * $faktor));
        $neuH = max(1, (int) round($hoehe * $faktor));
        $ziel = imagecreatetruecolor($neuB, $neuH);
        if ($ziel === false) {
            return null;
        }
        // Durchsichtiges (PNG, WEBP) auf Weiß – JPEG kennt keine Durchsichtigkeit.
        imagefill($ziel, 0, 0, (int) imagecolorallocate($ziel, 255, 255, 255));
        imagecopyresampled($ziel, $bild, 0, 0, 0, 0, $neuB, $neuH, $breite, $hoehe);
        // Das große Bild gleich freigeben (GD-Bilder sind Objekte; es gibt kein imagedestroy mehr).
        unset($bild);
        ob_start();
        $ok = imagejpeg($ziel, null, self::JPEG_GUETE);
        $daten = (string) ob_get_clean();
        return ($ok && $daten !== '') ? ['daten' => $daten, 'breite' => $neuB, 'hoehe' => $neuH] : null;
    }

    /** Dreht ein JPEG nach seiner EXIF-Angabe aufrecht (Handys speichern Hochkantfotos oft quer). */
    private static function aufrecht(\GdImage $bild, string $original): \GdImage
    {
        if (!function_exists('exif_read_data')) {
            return $bild;
        }
        $strom = fopen('php://memory', 'r+');
        if ($strom === false) {
            return $bild;
        }
        try {
            fwrite($strom, $original);
            rewind($strom);
            $exif = @exif_read_data($strom);
        } catch (\Throwable) {
            $exif = false;
        } finally {
            fclose($strom);
        }
        $lage = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;
        $winkel = match ($lage) {
            3, 4 => 180,
            5, 6 => 270,
            7, 8 => 90,
            default => 0,
        };
        if ($winkel !== 0) {
            $gedreht = imagerotate($bild, $winkel, 0);
            if ($gedreht !== false) {
                $bild = $gedreht;
            }
        }
        if (in_array($lage, [2, 4, 5, 7], true)) {
            imageflip($bild, IMG_FLIP_HORIZONTAL);
        }
        return $bild;
    }

    /** @return array{daten:string,breite:int,hoehe:int}|null */
    private static function mitImagick(string $original, int $kante): ?array
    {
        // Grenzen für ImageMagick: Speicher begrenzt, und NICHTS auf die Festplatte – sonst lägen Teile
        // eines Kundendokuments unverschlüsselt in einer Auslagerungsdatei im Temp-Ordner des Servers.
        \Imagick::setResourceLimit(\Imagick::RESOURCETYPE_MEMORY, 256 * 1024 * 1024);
        \Imagick::setResourceLimit(\Imagick::RESOURCETYPE_MAP, 256 * 1024 * 1024);
        \Imagick::setResourceLimit(\Imagick::RESOURCETYPE_DISK, 0);

        // Erst nur die Maße lesen: Ein übergroßes Bild wird gar nicht erst entpackt.
        $mass = new \Imagick();
        try {
            $mass->pingImageBlob($original);
            $pixel = $mass->getImageWidth() * $mass->getImageHeight();
        } finally {
            $mass->clear();
        }
        if ($pixel < 1) {
            return null;
        }
        if ($pixel > self::MAX_PIXEL) {
            self::$grund = 'zu_gross';
            return null;
        }

        $im = new \Imagick();
        try {
            $im->readImageBlob($original);
            $im->setIteratorIndex(0);
            if (method_exists($im, 'autoOrient')) {
                $im->autoOrient();
            }
            $breite = $im->getImageWidth();
            $hoehe = $im->getImageHeight();
            if ($breite < 1 || $hoehe < 1) {
                return null;
            }
            if (max($breite, $hoehe) > $kante) {
                $im->thumbnailImage($breite >= $hoehe ? $kante : 0, $breite >= $hoehe ? 0 : $kante);
            }
            $im->setImageBackgroundColor('white');
            $flach = $im->mergeImageLayers(\Imagick::LAYERMETHOD_FLATTEN);
            $flach->stripImage();
            $flach->setImageFormat('jpeg');
            $flach->setImageCompressionQuality(self::JPEG_GUETE);
            $daten = $flach->getImageBlob();
            $ergebnis = ['daten' => $daten, 'breite' => $flach->getImageWidth(), 'hoehe' => $flach->getImageHeight()];
            $flach->clear();
            return $daten !== '' ? $ergebnis : null;
        } finally {
            $im->clear();
        }
    }

    private static function bytes(string $wert): int
    {
        $wert = trim($wert);
        if ($wert === '' || $wert === '-1') {
            return 0;
        }
        $zahl = (int) $wert;
        return match (strtolower(substr($wert, -1))) {
            'g' => $zahl * 1024 * 1024 * 1024,
            'm' => $zahl * 1024 * 1024,
            'k' => $zahl * 1024,
            default => $zahl,
        };
    }
}
