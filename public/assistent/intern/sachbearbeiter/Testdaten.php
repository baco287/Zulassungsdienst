<?php
/**
 * KI-Sachbearbeiter – Testdaten: zeichnet künstliche Dokumente für Tests und den Testauftrag.
 *
 * Echte Kundendokumente haben in Tests nichts zu suchen. Diese Klasse erzeugt deshalb Bilder, die
 * so aufgebaut sind wie die echten Unterlagen (Feldbezeichnungen, Anordnung, typische Angaben),
 * aber erfundene Daten tragen und quer mit „MUSTER – KEIN ECHTES DOKUMENT“ überschrieben sind.
 * Jedes Bild kommt mit seinen Soll-Werten zurück – damit lässt sich messen, ob richtig gelesen wurde.
 *
 * Verwendet von
 *   - tests/sachbearbeiter (kostenlos, ohne Netz),
 *   - tests/sachbearbeiter/modell-test.php (echte Aufrufe, von Hand),
 *   - dem Knopf „Testauftrag anlegen“ im Admin-Bereich: Der Testauftrag läuft durch dieselbe
 *     Annahme und denselben Verarbeitungslauf wie ein echter Auftrag.
 *
 * Schrift: Lexend (SIL Open Font License), Kopie aus assets/fonts.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Umgebung;

final class Testdaten
{
    /** Erfundene Stammdaten – keine echte Person, kein echtes Fahrzeug, keine echte Bankverbindung. */
    public const MUSTER = [
        'kennzeichen' => 'MU-ST 123',
        'fin' => 'WVWZZZ1KZ9W004711',
        'erstzulassung' => '14.03.2019',
        'hersteller' => 'MUSTERWAGEN',
        'handelsbezeichnung' => 'BEISPIEL 1.4',
        'fahrzeugklasse' => 'M1',
        'hsn' => '0603',
        'tsn' => 'BJD',
        'halter_name' => 'Mustermann',
        'halter_vorname' => 'Erika',
        'halter_anschrift' => 'Musterstraße 12, 12345 Musterstadt',
        'zb1_nummer' => 'MU-S-0-073/19-00042',
        'zb2_nummer' => 'KM482913',
        'naechste_hu' => '09/2027',
        'evb_nummer' => 'A7K2M9X',
        'versicherer' => 'Beispiel Versicherung AG',
        'iban' => 'DE89370400440532013000',
        'bic' => 'COBADEFFXXX',
        'kaeufer' => 'Erika Mustermann',
        'verkaeufer' => 'Max Beispiel',
        'bevollmaechtigter' => 'KFZ-Zulassungsprofis',
    ];

    private const BREIT = 1700;

    public static function verfuegbar(): bool
    {
        return function_exists('imagettftext') && function_exists('imagejpeg') && is_file(self::schrift(false));
    }

    /**
     * Ein künstliches Dokument als JPEG.
     *
     * @param array<string,string> $werte überschreibt einzelne Muster-Werte (für Widersprüche und Lesefehler-Tests)
     * @param array<string,mixed> $optionen sicherheitscode (bool), unterschrift (bool), drehung (Grad), unscharf (bool), zusatztext (string)
     * @return array{name:string,mime:string,data:string,soll:array<string,string>}
     */
    public static function dokument(string $art, array $werte = [], array $optionen = []): array
    {
        if (!self::verfuegbar()) {
            throw new \RuntimeException('Testdokumente brauchen GD mit FreeType und die Schrift Lexend.');
        }
        $w = $werte + self::MUSTER;
        [$bild, $soll] = match ($art) {
            'zb1' => self::zb1($w, $optionen),
            'zb2' => self::zb2($w, $optionen),
            'evb' => self::evb($w),
            'sepa' => self::sepa($w, $optionen),
            'vollmacht' => self::vollmacht($w, $optionen),
            'hu' => self::hu($w),
            'kaufvertrag' => self::kaufvertrag($w, $optionen),
            'ausweis' => self::ausweis($w),
            'kennzeichen_foto' => self::kennzeichenFoto($w, $optionen),
            default => throw new \InvalidArgumentException('Für diese Dokumentart gibt es kein Testdokument.'),
        };
        if (is_string($optionen['zusatztext'] ?? null) && $optionen['zusatztext'] !== '') {
            self::text($bild, 40, imagesy($bild) - 70, $optionen['zusatztext'], 15, false, 0x333333);
        }
        self::wasserzeichen($bild);
        if (!empty($optionen['drehung'])) {
            $gedreht = imagerotate($bild, (float) $optionen['drehung'], 0xF2F2F2);
            if ($gedreht !== false) {
                $bild = $gedreht;
            }
        }
        if (!empty($optionen['unscharf'])) {
            for ($i = 0; $i < 6; $i++) {
                imagefilter($bild, IMG_FILTER_GAUSSIAN_BLUR);
            }
        }
        ob_start();
        imagejpeg($bild, null, 88);
        $daten = (string) ob_get_clean();
        return ['name' => 'muster-' . $art . '.jpg', 'mime' => 'image/jpeg', 'data' => $daten, 'soll' => $soll];
    }

    /**
     * Ein vollständiger Testauftrag (Halterwechsel) mit absichtlichen Auffälligkeiten: Die FIN in
     * der Zulassungsbescheinigung Teil II weicht in einem Zeichen ab, und die Vollmacht fehlt.
     *
     * @return array{angaben:array<string,string>,dateien:list<array<string,mixed>>}
     */
    public static function testauftrag(): array
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $code = '';
        for ($i = 0; $i < 4; $i++) {
            $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        $dateien = [];
        foreach ([
            ['zb1', [], []],
            // Ein Zeichen anders (…4711 → …4771): Das muss als Widerspruch auffallen.
            ['zb2', ['fin' => 'WVWZZZ1KZ9W004771'], []],
            ['evb', [], []],
            ['sepa', [], ['unterschrift' => true]],
            ['hu', [], []],
            ['kaufvertrag', [], ['unterschrift' => true]],
            ['ausweis', [], []],
        ] as $i => [$art, $werte, $optionen]) {
            $d = self::dokument($art, $werte, $optionen);
            $dateien[] = ['name' => sprintf('%02d-%s', $i + 1, $d['name']), 'mime' => $d['mime'], 'data' => $d['data'], 'size' => strlen($d['data'])];
        }
        return [
            'angaben' => [
                'referenz' => 'TEST-' . date('Ymd', Umgebung::jetzt()) . '-' . $code,
                'art' => 'test',
                'leistung' => 'Halterwechsel / Umschreibung',
                'leistung_slug' => 'halterwechsel',
                'kundenart' => 'Privatkunde',
                'name' => 'Erika Mustermann',
                'email' => '',
                'telefon' => '',
                'plz' => '12345',
                'ort' => 'Musterstadt',
                'fahrzeug' => 'Musterwagen Beispiel 1.4 (Testauftrag)',
                'anmerkung' => 'Testauftrag mit künstlichen Dokumenten – kein Kunde.',
            ],
            'dateien' => $dateien,
        ];
    }

    // -- Einzelne Dokumente -----------------------------------------------------

    private static function zb1(array $w, array $o): array
    {
        $b = self::blatt(self::BREIT, 1000, 0xDDEBDD);
        self::text($b, 40, 70, 'Zulassungsbescheinigung Teil I', 30, true);
        self::text($b, 40, 105, '(Fahrzeugschein) · Bundesrepublik Deutschland · Europäische Gemeinschaft', 14);
        self::text($b, 1180, 70, 'Nr. ' . $w['zb1_nummer'], 20, true);
        $y = 180;
        foreach ([
            ['A', 'Amtliches Kennzeichen', $w['kennzeichen']],
            ['B', 'Datum der Erstzulassung', $w['erstzulassung']],
            ['C.1.1', 'Name oder Firmenname', $w['halter_name']],
            ['C.1.2', 'Vorname(n)', $w['halter_vorname']],
            ['C.1.3', 'Anschrift', $w['halter_anschrift']],
        ] as [$feld, $titel, $wert]) {
            self::feld($b, 40, $y, $feld, $titel, $wert);
            $y += 90;
        }
        $y = 180;
        foreach ([
            ['D.1', 'Marke', $w['hersteller']],
            ['D.3', 'Handelsbezeichnung', $w['handelsbezeichnung']],
            ['E', 'Fahrzeug-Identifizierungsnummer', $w['fin']],
            ['J', 'Fahrzeugklasse', $w['fahrzeugklasse']],
            ['2.1', 'Code zu D.1', $w['hsn']],
            ['2.2', 'Code zu D.2 mit Prüfziffer', $w['tsn'] . 'ACR0 4'],
        ] as [$feld, $titel, $wert]) {
            self::feld($b, 880, $y, $feld, $titel, $wert);
            $y += 90;
        }
        self::text($b, 40, 700, 'Nächste HU', 14);
        self::text($b, 40, 740, $w['naechste_hu'], 24, true);
        self::text($b, 400, 700, '(16)  Nr. der Zulassungsbescheinigung Teil II', 14);
        self::text($b, 400, 740, $w['zb2_nummer_in_zb1'] ?? $w['zb2_nummer'], 24, true);
        $sichtbar = !empty($o['sicherheitscode']);
        self::text($b, 880, 760, 'Sicherheitscode', 14);
        if ($sichtbar) {
            imagerectangle($b, 880, 775, 1180, 840, 0x333333);
            self::text($b, 900, 822, 'q7Rk2Lm', 24, true);
        } else {
            imagefilledrectangle($b, 880, 775, 1180, 840, 0x9AA39A);
            self::text($b, 900, 818, 'verdeckt', 16, false, 0xFFFFFF);
        }
        $soll = [
            'kennzeichen' => $w['kennzeichen'], 'erstzulassung' => $w['erstzulassung'], 'halter_name' => $w['halter_name'],
            'halter_vorname' => $w['halter_vorname'], 'halter_anschrift' => $w['halter_anschrift'], 'hersteller' => $w['hersteller'],
            'handelsbezeichnung' => $w['handelsbezeichnung'], 'fin' => $w['fin'], 'fahrzeugklasse' => $w['fahrzeugklasse'],
            'hsn' => $w['hsn'], 'tsn' => $w['tsn'], 'naechste_hu' => $w['naechste_hu'], 'dokumentnummer' => $w['zb1_nummer'],
            'zb2_nummer' => $w['zb2_nummer_in_zb1'] ?? $w['zb2_nummer'], 'sicherheitscode_sichtbar' => $sichtbar ? 'ja' : 'nein',
        ];
        return [$b, $soll];
    }

    private static function zb2(array $w, array $o): array
    {
        $b = self::blatt(1300, 1750, 0xD9EAD6);
        self::text($b, 40, 80, 'Zulassungsbescheinigung Teil II', 32, true);
        self::text($b, 40, 118, '(Fahrzeugbrief)', 16);
        self::text($b, 900, 80, 'Nr. ' . $w['zb2_nummer'], 26, true);
        $y = 220;
        foreach ([
            ['A', 'Amtliches Kennzeichen', $w['kennzeichen']],
            ['B', 'Datum der Erstzulassung', $w['erstzulassung']],
            ['C.3.1', 'Name oder Firmenname', $w['halter_name']],
            ['C.3.2', 'Vorname(n)', $w['halter_vorname']],
            ['C.3.3', 'Anschrift', $w['halter_anschrift']],
            ['D.1', 'Marke', $w['hersteller']],
            ['D.3', 'Handelsbezeichnung', $w['handelsbezeichnung']],
            ['E', 'Fahrzeug-Identifizierungsnummer', $w['fin']],
            ['2.1', 'Code zu D.1', $w['hsn']],
            ['2.2', 'Code zu D.2 mit Prüfziffer', $w['tsn'] . 'ACR0 4'],
        ] as [$feld, $titel, $wert]) {
            self::feld($b, 40, $y, $feld, $titel, $wert);
            $y += 100;
        }
        self::text($b, 40, 1300, 'Sicherheitscode (unter dem Siegel)', 14);
        imagefilledrectangle($b, 40, 1315, 380, 1385, 0x8FA08B);
        $soll = [
            'dokumentnummer' => $w['zb2_nummer'], 'kennzeichen' => $w['kennzeichen'], 'erstzulassung' => $w['erstzulassung'],
            'halter_name' => $w['halter_name'], 'halter_vorname' => $w['halter_vorname'], 'halter_anschrift' => $w['halter_anschrift'],
            'hersteller' => $w['hersteller'], 'handelsbezeichnung' => $w['handelsbezeichnung'], 'fin' => $w['fin'],
            'hsn' => $w['hsn'], 'tsn' => $w['tsn'], 'sicherheitscode_sichtbar' => 'nein',
        ];
        return [$b, $soll];
    }

    private static function evb(array $w): array
    {
        $b = self::blatt(1300, 1000, 0xFFFFFF);
        self::text($b, 40, 80, $w['versicherer'], 26, true);
        self::text($b, 40, 150, 'Elektronische Versicherungsbestätigung (eVB)', 22, true);
        self::text($b, 40, 210, 'Bitte legen Sie diese Nummer bei der Zulassungsbehörde vor.', 16);
        self::text($b, 40, 320, 'Ihre eVB-Nummer:', 18);
        imagerectangle($b, 40, 345, 520, 440, 0x222222);
        self::text($b, 70, 415, $w['evb_nummer'], 44, true);
        self::text($b, 40, 540, 'Versicherungsnehmer: ' . $w['halter_vorname'] . ' ' . $w['halter_name'], 18);
        self::text($b, 40, 590, 'Fahrzeug-Identifizierungsnummer: ' . $w['fin'], 18);
        self::text($b, 40, 640, 'Verwendungszweck: Zulassung / Umschreibung', 18);
        return [$b, [
            'evb_nummer' => $w['evb_nummer'], 'versicherer' => $w['versicherer'],
            'versicherungsnehmer' => $w['halter_vorname'] . ' ' . $w['halter_name'], 'fin' => $w['fin'],
        ]];
    }

    private static function sepa(array $w, array $o): array
    {
        $b = self::blatt(1300, 1500, 0xFFFFFF);
        self::text($b, 40, 80, 'SEPA-Lastschriftmandat', 30, true);
        self::text($b, 40, 125, 'für die Kraftfahrzeugsteuer – Hauptzollamt', 18);
        $iban = trim(chunk_split($w['iban'], 4, ' '));
        $y = 240;
        foreach ([
            ['Kontoinhaber', $w['halter_vorname'] . ' ' . $w['halter_name']],
            ['IBAN', $iban],
            ['BIC', $w['bic']],
            ['Fahrzeughalter', $w['halter_vorname'] . ' ' . $w['halter_name']],
            ['Kennzeichen', $w['kennzeichen']],
            ['Ort, Datum', 'Musterstadt, 28.11.2026'],
        ] as [$titel, $wert]) {
            self::feld($b, 40, $y, '', $titel, $wert);
            $y += 110;
        }
        $unterschrieben = !empty($o['unterschrift']);
        self::unterschrift($b, 40, 1050, 'Unterschrift des Kontoinhabers', $unterschrieben);
        return [$b, [
            'iban' => $w['iban'], 'bic' => $w['bic'], 'kontoinhaber' => $w['halter_vorname'] . ' ' . $w['halter_name'],
            'halter_name' => $w['halter_vorname'] . ' ' . $w['halter_name'], 'kennzeichen' => $w['kennzeichen'],
            'datum' => '28.11.2026', 'unterschrift_vorhanden' => $unterschrieben ? 'ja' : 'nein',
        ]];
    }

    private static function vollmacht(array $w, array $o): array
    {
        $b = self::blatt(1300, 1500, 0xFFFFFF);
        self::text($b, 40, 80, 'Vollmacht zur Zulassung eines Fahrzeugs', 30, true);
        $y = 220;
        foreach ([
            ['Vollmachtgeber (Halter)', $w['halter_vorname'] . ' ' . $w['halter_name']],
            ['Geburtsdatum', '12.08.1984'],
            ['Bevollmächtigter', $w['bevollmaechtigter']],
            ['Fahrzeug-Identifizierungsnummer', $w['fin']],
            ['Kennzeichen', $w['kennzeichen']],
            ['Ort, Datum', 'Musterstadt, 28.11.2026'],
        ] as [$titel, $wert]) {
            self::feld($b, 40, $y, '', $titel, $wert);
            $y += 110;
        }
        $unterschrieben = !empty($o['unterschrift']);
        self::unterschrift($b, 40, 1050, 'Unterschrift des Vollmachtgebers', $unterschrieben);
        return [$b, [
            'vollmachtgeber' => $w['halter_vorname'] . ' ' . $w['halter_name'], 'geburtsdatum' => '12.08.1984',
            'bevollmaechtigter' => $w['bevollmaechtigter'], 'fin' => $w['fin'], 'kennzeichen' => $w['kennzeichen'],
            'datum' => '28.11.2026', 'unterschrift_vorhanden' => $unterschrieben ? 'ja' : 'nein',
        ]];
    }

    private static function hu(array $w): array
    {
        $b = self::blatt(1300, 1300, 0xFFFFFF);
        self::text($b, 40, 80, 'Untersuchungsbericht', 30, true);
        self::text($b, 40, 125, 'Hauptuntersuchung nach § 29 StVZO – Musterprüfstelle', 18);
        $y = 240;
        foreach ([
            ['Amtliches Kennzeichen', $w['kennzeichen']],
            ['Fahrzeug-Identifizierungsnummer', $w['fin']],
            ['Datum der Untersuchung', '18.09.2025'],
            ['Ergebnis', 'Ohne festgestellte Mängel'],
            ['Nächste Hauptuntersuchung', $w['naechste_hu']],
        ] as [$titel, $wert]) {
            self::feld($b, 40, $y, '', $titel, $wert);
            $y += 110;
        }
        return [$b, [
            'kennzeichen' => $w['kennzeichen'], 'fin' => $w['fin'], 'hu_datum' => '18.09.2025',
            'hu_ergebnis' => 'Ohne festgestellte Mängel', 'naechste_hu' => $w['naechste_hu'],
        ]];
    }

    private static function kaufvertrag(array $w, array $o): array
    {
        $b = self::blatt(1300, 1500, 0xFFFFFF);
        self::text($b, 40, 80, 'Kaufvertrag über ein gebrauchtes Kraftfahrzeug', 28, true);
        $y = 220;
        foreach ([
            ['Verkäufer', $w['verkaeufer']],
            ['Käufer', $w['kaeufer']],
            ['Fahrzeug-Identifizierungsnummer', $w['fin']],
            ['Amtliches Kennzeichen', $w['kennzeichen']],
            ['Datum des Kaufs', '25.11.2026'],
        ] as [$titel, $wert]) {
            self::feld($b, 40, $y, '', $titel, $wert);
            $y += 110;
        }
        $unterschrieben = !empty($o['unterschrift']);
        self::unterschrift($b, 40, 1000, 'Unterschrift Verkäufer', $unterschrieben);
        self::unterschrift($b, 680, 1000, 'Unterschrift Käufer', $unterschrieben);
        return [$b, [
            'verkaeufer' => $w['verkaeufer'], 'kaeufer' => $w['kaeufer'], 'fin' => $w['fin'], 'kennzeichen' => $w['kennzeichen'],
            'kaufdatum' => '25.11.2026', 'unterschrift_vorhanden' => $unterschrieben ? 'ja' : 'nein',
        ]];
    }

    /** Kartendokument mit Passbild-Umriss – nur damit der Vorfilter etwas zu erkennen hat. */
    private static function ausweis(array $w): array
    {
        $b = self::blatt(1300, 820, 0xDCE6F2);
        imagefilledrectangle($b, 0, 0, 1300, 110, 0xB9CCE4);
        self::text($b, 40, 72, 'BUNDESREPUBLIK MUSTERLAND · PERSONALAUSWEIS', 24, true);
        // Passbild: Rahmen mit Kopf und Schultern.
        imagefilledrectangle($b, 60, 170, 420, 640, 0xC7CED8);
        imagefilledellipse($b, 240, 330, 190, 220, 0x8E99A8);
        imagefilledellipse($b, 240, 610, 330, 300, 0x8E99A8);
        imagefilledrectangle($b, 40, 641, 440, 800, 0xDCE6F2);
        self::text($b, 480, 220, 'Name', 14);
        self::text($b, 480, 262, 'MUSTERFRAU', 26, true);
        self::text($b, 480, 330, 'Vornamen', 14);
        self::text($b, 480, 372, 'BEISPIEL', 26, true);
        self::text($b, 480, 440, 'Geburtstag', 14);
        self::text($b, 480, 482, '01.01.1990', 26, true);
        self::text($b, 480, 550, 'Gültig bis', 14);
        self::text($b, 480, 592, '31.12.2030', 26, true);
        self::text($b, 980, 220, 'T0000MUST', 22, true);
        return [$b, []];
    }

    private static function kennzeichenFoto(array $w, array $o): array
    {
        $b = self::blatt(1500, 700, 0x6F7780);
        imagefilledrectangle($b, 150, 180, 1350, 480, 0xFFFFFF);
        imagerectangle($b, 150, 180, 1350, 480, 0x111111);
        imagefilledrectangle($b, 150, 180, 250, 480, 0x003399);
        self::text($b, 180, 450, 'D', 34, true, 0xFFFFFF);
        self::text($b, 290, 400, str_replace(['-', ' '], ['  ', ' '], $w['kennzeichen']), 120, true);
        $sichtbar = !empty($o['sicherheitscode']);
        imagefilledellipse($b, 560, 330, 70, 70, $sichtbar ? 0xE8E8E8 : 0x2E7D32);
        if ($sichtbar) {
            self::text($b, 538, 338, 'x4K', 13, true);
        }
        return [$b, ['kennzeichen' => $w['kennzeichen'], 'sicherheitscode_sichtbar' => $sichtbar ? 'ja' : 'nein']];
    }

    // -- Zeichenhilfen -----------------------------------------------------------

    private static function blatt(int $breite, int $hoehe, int $farbe): \GdImage
    {
        $b = imagecreatetruecolor($breite, $hoehe);
        if ($b === false) {
            throw new \RuntimeException('Bild kann nicht angelegt werden.');
        }
        imagefill($b, 0, 0, $farbe);
        return $b;
    }

    private static function text(\GdImage $b, int $x, int $y, string $text, int $groesse, bool $fett = false, int $farbe = 0x111111): void
    {
        imagettftext($b, $groesse, 0, $x, $y, $farbe, self::schrift($fett), $text);
    }

    private static function feld(\GdImage $b, int $x, int $y, string $kennung, string $titel, string $wert): void
    {
        self::text($b, $x, $y, trim($kennung . '  ' . $titel), 13, false, 0x444444);
        self::text($b, $x, $y + 44, $wert, 26, true);
        imageline($b, $x, $y + 58, $x + 760, $y + 58, 0x9AA39A);
    }

    private static function unterschrift(\GdImage $b, int $x, int $y, string $titel, bool $vorhanden): void
    {
        imageline($b, $x, $y + 120, $x + 560, $y + 120, 0x222222);
        self::text($b, $x, $y + 150, $titel, 13, false, 0x444444);
        if (!$vorhanden) {
            return;
        }
        // Ein geschwungener Linienzug als Unterschrift.
        imagesetthickness($b, 3);
        $px = $x + 30;
        $py = $y + 90;
        for ($i = 0; $i < 46; $i++) {
            $nx = $x + 30 + $i * 9;
            $ny = (int) ($y + 80 + sin($i / 2.1) * 26 - ($i % 7) * 2);
            imageline($b, $px, $py, $nx, $ny, 0x1A237E);
            $px = $nx;
            $py = $ny;
        }
        imagesetthickness($b, 1);
    }

    private static function wasserzeichen(\GdImage $b): void
    {
        $farbe = imagecolorallocatealpha($b, 190, 30, 30, 96);
        $breite = imagesx($b);
        $hoehe = imagesy($b);
        for ($y = (int) ($hoehe * 0.45); $y < $hoehe + 200; $y += 520) {
            imagettftext($b, 34, 18, (int) ($breite * 0.12), $y, (int) $farbe, self::schrift(true), 'MUSTER – KEIN ECHTES DOKUMENT');
        }
    }

    private static function schrift(bool $fett): string
    {
        return __DIR__ . '/schrift/' . ($fett ? 'Lexend-600.ttf' : 'Lexend-400.ttf');
    }
}
