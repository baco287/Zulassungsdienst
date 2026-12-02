<?php
/**
 * KI-Sachbearbeiter – Prüfregeln ohne KI: Schreibweise und formale Plausibilität einzelner
 * Angaben, Vergleichsschlüssel und Namensvergleich.
 *
 * Alles hier ist reine Rechnung – gleiche Eingabe, gleiches Ergebnis, kein Netz, keine Kosten.
 *
 * WAS EINE FORMALE PRÜFUNG BEDEUTET: Sie sagt nur, ob eine Angabe so aussehen KANN. Eine eVB-Nummer
 * mit sieben Zeichen kann trotzdem ungültig oder abgelaufen sein; eine IBAN mit richtiger Prüfziffer
 * sagt nichts über Kontoinhaber oder Lastschriftberechtigung; eine FIN mit 17 Zeichen muss nicht zu
 * einem echten Fahrzeug gehören. Die Texte der Hinweise sind entsprechend vorsichtig – nirgends
 * steht „gültig“, nur „formal plausibel“.
 *
 * NICHTS WIRD ERRATEN: Eine Angabe wird nur in eine einheitliche Schreibweise gebracht (Großbuchstaben,
 * Leerzeichen, Datumsform). Zeichen werden nie ersetzt – steht in einer FIN ein „O“, bleibt es stehen
 * und die Angabe gilt als unsicher.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

final class Pruefung
{
    /** Längste gespeicherte Angabe. Längere Antworten des Modells deuten auf Text statt eines Feldwerts hin. */
    public const MAX_ZEICHEN = 200;

    /** Zeichen, die beim Abfotografieren und Lesen leicht verwechselt werden (für den Hinweis „vermutlich Lesefehler“). */
    private const VERWECHSLUNG = [
        ['0', 'O', 'D', 'Q'], ['1', 'I', 'L', '7'], ['5', 'S'], ['8', 'B', '3'], ['2', 'Z'], ['6', 'G'], ['U', 'V'], ['4', 'A'],
    ];

    /**
     * Bringt eine Angabe in die einheitliche Schreibweise und prüft ihr Format.
     *
     * @return array{wert:string, ok:bool, hinweis:string}  ok = formal plausibel; hinweis nennt den Grund, wenn nicht
     */
    public static function format(string $typ, string $roh): array
    {
        $wert = self::sauber($roh);
        if ($wert === '') {
            return ['wert' => '', 'ok' => false, 'hinweis' => 'Keine Angabe.'];
        }
        return match ($typ) {
            'fin'            => self::fin($wert),
            'kennzeichen'    => self::kennzeichen($wert),
            'datum'          => self::datum($wert),
            'monat'          => self::monat($wert),
            'hsn'            => self::muster(preg_replace('/\s+/', '', $wert) ?? $wert, '/^\d{4}$/D', 'Die HSN hat vier Ziffern.'),
            'tsn'            => self::tsn($wert),
            'evb'            => self::evb($wert),
            'iban'           => self::iban($wert),
            'bic'            => self::muster(strtoupper(preg_replace('/\s+/', '', $wert) ?? $wert), '/^[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?$/D', 'Ein BIC hat 8 oder 11 Zeichen.'),
            'dokumentnummer' => self::dokumentnummer($wert),
            'zb2nummer'      => self::muster(strtoupper(preg_replace('/[\s.\-]+/', '', $wert) ?? $wert), '/^[A-Z0-9]{8}$/D', 'Die Nummer der Zulassungsbescheinigung Teil II hat acht Zeichen (Buchstaben und Ziffern).'),
            'zb1nummer'      => self::zb1nummer($wert),
            'janein'         => self::janein($wert),
            'name'           => self::freitext($wert, true),
            default          => self::freitext($wert, false),
        };
    }

    /** Einzeilig, ohne Steuerzeichen, Ränder gekürzt, auf MAX_ZEICHEN begrenzt. */
    public static function sauber(string $roh): string
    {
        if (preg_match('//u', $roh) !== 1) {
            $roh = mb_convert_encoding($roh, 'UTF-8', 'UTF-8');
        }
        $text = preg_replace('/[\p{C}\s]+/u', ' ', $roh) ?? '';
        return mb_substr(trim($text), 0, self::MAX_ZEICHEN);
    }

    // -- Einzelne Formate ---------------------------------------------------------

    /**
     * FIN: 17 Zeichen aus Großbuchstaben und Ziffern, ohne I, O und Q, die letzten vier Stellen
     * Ziffern (§ 59 Abs. 2 StVZO, DIN ISO 3779; Zeichenregeln aus Anhang I Teil B der VO (EU) Nr. 19/2011).
     * Sehr alte Fahrzeuge haben kürzere Nummern (höchstens 14 Stellen) – auch die gelten hier als
     * „bitte prüfen“, weil eine zu kurz gelesene FIN der häufigere Fall ist.
     */
    private static function fin(string $wert): array
    {
        $fin = strtoupper(preg_replace('/[\s.\-]+/', '', $wert) ?? $wert);
        if (preg_match('/^[A-Z0-9]+$/D', $fin) !== 1) {
            return ['wert' => $fin, 'ok' => false, 'hinweis' => 'Die FIN enthält Zeichen, die dort nicht vorkommen.'];
        }
        if (strlen($fin) !== 17) {
            return ['wert' => $fin, 'ok' => false, 'hinweis' => 'Eine FIN hat 17 Zeichen (nur sehr alte Fahrzeuge weniger) – gelesen wurden ' . strlen($fin) . '.'];
        }
        if (preg_match('/[IOQ]/', $fin) === 1) {
            return ['wert' => $fin, 'ok' => false, 'hinweis' => 'I, O und Q kommen in einer FIN nicht vor – vermutlich wurde 1 oder 0 verlesen. Bitte am Original prüfen.'];
        }
        if (preg_match('/\d{4}$/D', $fin) !== 1) {
            return ['wert' => $fin, 'ok' => false, 'hinweis' => 'Die letzten vier Stellen einer FIN sind Ziffern. Bitte am Original prüfen.'];
        }
        return ['wert' => $fin, 'ok' => true, 'hinweis' => ''];
    }

    /**
     * Deutsches Kennzeichen: Unterscheidungszeichen (1–3 Buchstaben), Erkennungsnummer (1–2 Buchstaben
     * und 1–4 Ziffern ohne führende Null), optional E oder H; zusammen höchstens 8 Zeichen.
     * Einheitliche Schreibweise: „B-AB 1234“, „M-X 12E“.
     */
    private static function kennzeichen(string $wert): array
    {
        $k = self::gross($wert);
        $k = trim(preg_replace('/[\s\x{00B7}\x{2022}\x{2219}*._:]+/u', ' ', $k) ?? $k);
        // Nur lateinische Buchstaben, Umlaute und die Ziffern 0–9: Andere Zeichen (ß, Ligaturen, fremde
        // Ziffern) werden nicht „passend gemacht“, sondern machen die Angabe unplausibel.
        if (preg_match('/^[A-ZÄÖÜ0-9 \-]+$/Du', $k) !== 1) {
            return ['wert' => $k, 'ok' => false, 'hinweis' => 'Enthält Zeichen, die in einem Kennzeichen nicht vorkommen. Bitte am Original prüfen.'];
        }
        if (preg_match('/^([A-ZÄÖÜ]{1,3})\s*[- ]\s*([A-Z]{1,2})\s*-?\s*([1-9][0-9]{0,3})\s*([EH])?$/Du', $k, $m) === 1) {
            $laenge = mb_strlen($m[1]) + strlen($m[2]) + strlen($m[3]) + strlen($m[4] ?? '');
            $schoen = $m[1] . '-' . $m[2] . ' ' . $m[3] . ($m[4] ?? '');
            if ($laenge > 8) {
                return ['wert' => $schoen, 'ok' => false, 'hinweis' => 'Ein Kennzeichen hat höchstens acht Zeichen.'];
            }
            return ['wert' => $schoen, 'ok' => true, 'hinweis' => ''];
        }
        if (preg_match('/^[A-ZÄÖÜ]{2,5}[1-9][0-9]{0,3}[EH]?$/Du', $k) === 1) {
            return ['wert' => $k, 'ok' => false, 'hinweis' => 'Die Trennung zwischen Ortskürzel und Buchstaben ist nicht erkennbar.'];
        }
        return ['wert' => $k, 'ok' => false, 'hinweis' => 'Kein übliches Kennzeichenformat (Sonderkennzeichen, Kurzzeit- oder Auslandskennzeichen?). Bitte prüfen.'];
    }

    /**
     * Datum als TT.MM.JJJJ; gelesen werden auch J-M-T und zweistellige Jahre. Ein zweistelliges Jahr
     * wird ausgeschrieben, gilt aber nie als plausibel: Ob „28“ 1928 oder 2028 meint, entscheidet
     * ein Mensch am Original.
     */
    private static function datum(string $wert): array
    {
        $w = trim($wert);
        $tag = $monat = $jahr = 0;
        $kurzesJahr = false;
        if (preg_match('/^(\d{1,2})\s*[.\/\-]\s*(\d{1,2})\s*[.\/\-]\s*(\d{4}|\d{2})$/D', $w, $m) === 1) {
            [$tag, $monat, $jahr] = [(int) $m[1], (int) $m[2], self::jahr($m[3])];
            $kurzesJahr = strlen($m[3]) === 2;
        } elseif (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $w, $m) === 1) {
            [$jahr, $monat, $tag] = [(int) $m[1], (int) $m[2], (int) $m[3]];
        } else {
            return ['wert' => $w, 'ok' => false, 'hinweis' => 'Kein lesbares Datum (erwartet TT.MM.JJJJ).'];
        }
        $schoen = sprintf('%02d.%02d.%04d', $tag, $monat, $jahr);
        if (!checkdate($monat, $tag, $jahr)) {
            return ['wert' => $w, 'ok' => false, 'hinweis' => 'Dieses Datum gibt es nicht.'];
        }
        $heuteJahr = (int) date('Y', \KZP\Assistent\Umgebung::jetzt());
        if ($jahr < 1900 || $jahr > $heuteJahr + 3) {
            return ['wert' => $schoen, 'ok' => false, 'hinweis' => 'Das Jahr ist unplausibel.'];
        }
        if ($kurzesJahr) {
            return ['wert' => $schoen, 'ok' => false, 'hinweis' => 'Das Jahr steht nur zweistellig da – bitte am Original prüfen, welches Jahrhundert gemeint ist.'];
        }
        return ['wert' => $schoen, 'ok' => true, 'hinweis' => ''];
    }

    /** Monat und Jahr als MM/JJJJ (nächste Hauptuntersuchung). */
    private static function monat(string $wert): array
    {
        $w = trim($wert);
        if (preg_match('/^(\d{1,2})\s*[.\/\-]\s*(\d{4}|\d{2})$/D', $w, $m) === 1) {
            [$monat, $jahr] = [(int) $m[1], self::jahr($m[2])];
        } elseif (preg_match('/^\d{1,2}\s*[.\/\-]\s*(\d{1,2})\s*[.\/\-]\s*(\d{4}|\d{2})$/D', $w, $m) === 1) {
            // Ein volles Datum: Für die HU zählen Monat und Jahr.
            [$monat, $jahr] = [(int) $m[1], self::jahr($m[2])];
        } else {
            return ['wert' => $w, 'ok' => false, 'hinweis' => 'Kein lesbarer Monat (erwartet MM/JJJJ).'];
        }
        if ($monat < 1 || $monat > 12 || $jahr < 1990 || $jahr > (int) date('Y', \KZP\Assistent\Umgebung::jetzt()) + 6) {
            return ['wert' => $w, 'ok' => false, 'hinweis' => 'Monat oder Jahr ist unplausibel.'];
        }
        if (strlen($m[2]) === 2) {
            return ['wert' => sprintf('%02d/%04d', $monat, $jahr), 'ok' => false, 'hinweis' => 'Das Jahr steht nur zweistellig da – bitte am Original prüfen.'];
        }
        return ['wert' => sprintf('%02d/%04d', $monat, $jahr), 'ok' => true, 'hinweis' => ''];
    }

    private static function jahr(string $ziffern): int
    {
        $jahr = (int) $ziffern;
        if (strlen($ziffern) === 2) {
            $grenze = ((int) date('Y', \KZP\Assistent\Umgebung::jetzt()) + 6) % 100;
            $jahr += $jahr <= $grenze ? 2000 : 1900;
        }
        return $jahr;
    }

    /** TSN: drei Zeichen. Das Feld 2.2 der Zulassungsbescheinigung trägt dahinter weitere Zeichen – die gehören nicht dazu. */
    private static function tsn(string $wert): array
    {
        $t = strtoupper(preg_replace('/\s+/', '', $wert) ?? $wert);
        if (preg_match('/^[A-Z0-9]{3}$/D', $t) === 1) {
            return ['wert' => $t, 'ok' => true, 'hinweis' => ''];
        }
        if (preg_match('/^[A-Z0-9]{4,10}$/D', $t) === 1) {
            return ['wert' => $t, 'ok' => false, 'hinweis' => 'Die TSN sind nur die ersten drei Zeichen von Feld 2.2. Bitte kürzen und prüfen.'];
        }
        return ['wert' => $t, 'ok' => false, 'hinweis' => 'Die TSN hat drei Zeichen (Buchstaben oder Ziffern).'];
    }

    /** eVB-Nummer: sieben Zeichen aus Großbuchstaben und Ziffern. Sagt nichts über die Gültigkeit beim Versicherer. */
    private static function evb(string $wert): array
    {
        $e = strtoupper(preg_replace('/[\s\-]+/', '', $wert) ?? $wert);
        if (preg_match('/^[A-Z0-9]{7}$/D', $e) === 1) {
            return ['wert' => $e, 'ok' => true, 'hinweis' => ''];
        }
        return ['wert' => $e, 'ok' => false, 'hinweis' => 'Eine eVB-Nummer hat sieben Zeichen (Buchstaben und Ziffern) – gelesen wurden ' . strlen($e) . '.'];
    }

    /** IBAN mit Prüfziffer (ISO 13616, Rest 1 bei Teilung durch 97). Sagt nichts über Kontoinhaber oder Mandat. */
    private static function iban(string $wert): array
    {
        $i = strtoupper(preg_replace('/[\s.\-]+/', '', $wert) ?? $wert);
        // Erst prüfen, dann gruppieren: Was keine Folge aus Buchstaben und Ziffern ist (etwa ein Satz
        // des Modells statt einer IBAN), bleibt unverändert stehen und wird nicht in Viererblöcke zerlegt.
        if (preg_match('/^[A-Z0-9]+$/D', $i) !== 1) {
            return ['wert' => $wert, 'ok' => false, 'hinweis' => 'Das ist keine IBAN.'];
        }
        $schoen = trim(chunk_split($i, 4, ' '));
        if (preg_match('/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/D', $i) !== 1) {
            return ['wert' => $schoen, 'ok' => false, 'hinweis' => 'Das ist keine vollständige IBAN.'];
        }
        // Gültige Prüfziffern liegen zwischen 02 und 98 (ISO 13616); 00, 01 und 99 kommen nie vor.
        $pruefziffer = (int) substr($i, 2, 2);
        if ($pruefziffer < 2 || $pruefziffer > 98) {
            return ['wert' => $schoen, 'ok' => false, 'hinweis' => 'Die Prüfziffer der IBAN ist unzulässig – vermutlich ist ein Zeichen verlesen.'];
        }
        if (str_starts_with($i, 'DE') && strlen($i) !== 22) {
            return ['wert' => $schoen, 'ok' => false, 'hinweis' => 'Eine deutsche IBAN hat 22 Zeichen – gelesen wurden ' . strlen($i) . '.'];
        }
        if (!self::ibanPruefziffer($i)) {
            return ['wert' => $schoen, 'ok' => false, 'hinweis' => 'Die Prüfziffer der IBAN stimmt nicht – vermutlich ist ein Zeichen verlesen.'];
        }
        return ['wert' => $schoen, 'ok' => true, 'hinweis' => ''];
    }

    public static function ibanPruefziffer(string $iban): bool
    {
        $umgestellt = substr($iban, 4) . substr($iban, 0, 4);
        $rest = 0;
        foreach (str_split($umgestellt) as $zeichen) {
            $zahl = ctype_digit($zeichen) ? $zeichen : (string) (ord($zeichen) - 55);
            foreach (str_split($zahl) as $ziffer) {
                $rest = ($rest * 10 + (int) $ziffer) % 97;
            }
        }
        return $rest === 1;
    }

    /**
     * Nummer der Zulassungsbescheinigung Teil I: Unterscheidungszeichen – Merkmal – Stelle – Tag des
     * Jahres/Jahr – laufende Nummer, z. B. „N-S-0-244/23-00001“ (KBA-Leitfaden, Stand Juli 2026).
     * Ältere Bescheinigungen tragen andere Nummern; was nicht ins Muster passt, gilt als „bitte prüfen“.
     */
    private static function zb1nummer(string $wert): array
    {
        $n = self::gross(preg_replace('/\s+/', '', $wert) ?? $wert);
        if (preg_match('/^[A-ZÄÖÜ]{1,3}-[A-Z]-[0-9A-Z]-[0-9]{3}\/[0-9]{2}-[0-9]{5}$/Du', $n) === 1) {
            return ['wert' => $n, 'ok' => true, 'hinweis' => ''];
        }
        return ['wert' => $n, 'ok' => false, 'hinweis' => 'Die Nummer passt nicht zum heutigen Aufbau (z. B. N-S-0-244/23-00001). Bei älteren Bescheinigungen ist das möglich – bitte am Original prüfen.'];
    }

    /** Nummer eines sonstigen Dokuments: Buchstaben und Ziffern, 6 bis 14 Zeichen. */
    private static function dokumentnummer(string $wert): array
    {
        $n = strtoupper(preg_replace('/[\s.\-\/]+/', '', $wert) ?? $wert);
        if (preg_match('/^[A-Z0-9]{6,14}$/D', $n) === 1) {
            return ['wert' => $n, 'ok' => true, 'hinweis' => ''];
        }
        return ['wert' => $n, 'ok' => false, 'hinweis' => 'Ungewöhnliche Dokumentnummer – bitte am Original prüfen.'];
    }

    private static function janein(string $wert): array
    {
        $w = mb_strtolower(trim($wert));
        if (in_array($w, ['ja', 'j', 'yes', 'true', 'vorhanden', 'sichtbar'], true)) {
            return ['wert' => 'ja', 'ok' => true, 'hinweis' => ''];
        }
        if (in_array($w, ['nein', 'n', 'no', 'false', 'fehlt', 'nicht vorhanden', 'nicht sichtbar', 'verdeckt'], true)) {
            return ['wert' => 'nein', 'ok' => true, 'hinweis' => ''];
        }
        return ['wert' => 'unklar', 'ok' => false, 'hinweis' => 'Nicht eindeutig erkennbar – bitte am Original prüfen.'];
    }

    /** Freier Text und Namen: nichts zu prüfen außer „sieht nicht nach einem Feldwert aus“. */
    private static function freitext(string $wert, bool $name): array
    {
        if ($name && preg_match('/\p{L}/u', $wert) !== 1) {
            return ['wert' => $wert, 'ok' => false, 'hinweis' => 'Kein Name erkennbar.'];
        }
        if (preg_match('#https?://|www\.#i', $wert) === 1) {
            return ['wert' => $wert, 'ok' => false, 'hinweis' => 'Enthält eine Internetadresse – das ist kein üblicher Inhalt für diese Angabe.'];
        }
        return ['wert' => $wert, 'ok' => true, 'hinweis' => ''];
    }

    /**
     * Großschreibung nur für lateinische Buchstaben und ä, ö, ü. Bewusst nicht mb_strtoupper: Das
     * würde „ß“ zu „SS“ und Ligaturen zu zwei Buchstaben machen – also Zeichen verändern, die so
     * nicht auf dem Dokument stehen.
     */
    private static function gross(string $text): string
    {
        return strtoupper(strtr($text, ['ä' => 'Ä', 'ö' => 'Ö', 'ü' => 'Ü']));
    }

    private static function muster(string $wert, string $ausdruck, string $hinweis): array
    {
        $ok = preg_match($ausdruck, $wert) === 1;
        return ['wert' => $wert, 'ok' => $ok, 'hinweis' => $ok ? '' : $hinweis];
    }

    // -- Vergleiche über Dokumente hinweg -----------------------------------------

    /**
     * Schlüssel, mit dem zwei Angaben desselben Typs verglichen werden: ohne Leerzeichen und
     * Trennzeichen, groß geschrieben. Leer, wenn es nichts zu vergleichen gibt.
     */
    public static function vergleichsschluessel(string $typ, string $wert): string
    {
        $w = mb_strtoupper(trim($wert));
        if ($w === '' || $w === 'UNKLAR') {
            return '';
        }
        if ($typ === 'datum' || $typ === 'monat') {
            return self::format($typ, $wert)['wert'];
        }
        return preg_replace('/[^\p{L}\p{N}]+/u', '', $w) ?? '';
    }

    /**
     * true, wenn sich zwei gleich lange Angaben nur in höchstens zwei Zeichen unterscheiden, die
     * leicht verwechselt werden (0/O, 1/I, 5/S, 8/B …) – dann ist ein Lesefehler wahrscheinlicher
     * als ein falsches Dokument.
     */
    public static function vermutlichLesefehler(string $a, string $b): bool
    {
        $a = self::vergleichsschluessel('text', $a);
        $b = self::vergleichsschluessel('text', $b);
        if ($a === '' || $a === $b || mb_strlen($a) !== mb_strlen($b)) {
            return false;
        }
        $unterschiede = 0;
        $za = mb_str_split($a);
        $zb = mb_str_split($b);
        foreach ($za as $i => $zeichen) {
            if ($zeichen === $zb[$i]) {
                continue;
            }
            $unterschiede++;
            $verwechselbar = false;
            foreach (self::VERWECHSLUNG as $gruppe) {
                if (in_array($zeichen, $gruppe, true) && in_array($zb[$i], $gruppe, true)) {
                    $verwechselbar = true;
                    break;
                }
            }
            if (!$verwechselbar || $unterschiede > 2) {
                return false;
            }
        }
        return true;
    }

    /**
     * Passen zwei Namen zusammen? Verglichen werden die Wörter ohne Rücksicht auf Reihenfolge,
     * Groß-/Kleinschreibung, Umlaut-Schreibweise und Titel: „Mustermann, Max“ = „Max Mustermann“,
     * „Müller“ = „Mueller“. Die kürzere Angabe muss vollständig in der längeren stecken
     * („Max Mustermann“ passt zu „Max Peter Mustermann“).
     *
     * null, wenn eine Seite leer ist (nichts zu vergleichen).
     */
    public static function nameGleich(string $a, string $b): ?bool
    {
        $wa = self::namensWoerter($a);
        $wb = self::namensWoerter($b);
        if ($wa === [] || $wb === []) {
            return null;
        }
        [$kurz, $lang] = count($wa) <= count($wb) ? [$wa, $wb] : [$wb, $wa];
        foreach ($kurz as $wort) {
            if (!in_array($wort, $lang, true)) {
                return false;
            }
        }
        return true;
    }

    /** @return list<string> */
    public static function namensWoerter(string $name): array
    {
        $n = mb_strtolower(self::sauber($name));
        $n = strtr($n, [
            'ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss',
            'á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'å' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
            'í' => 'i', 'ì' => 'i', 'î' => 'i', 'ï' => 'i', 'ı' => 'i', 'ó' => 'o', 'ò' => 'o', 'ô' => 'o', 'õ' => 'o', 'ø' => 'o',
            'ú' => 'u', 'ù' => 'u', 'û' => 'u', 'ç' => 'c', 'č' => 'c', 'ć' => 'c', 'ñ' => 'n', 'ń' => 'n', 'ş' => 's', 'š' => 's',
            'ś' => 's', 'ž' => 'z', 'ź' => 'z', 'ż' => 'z', 'ğ' => 'g', 'ł' => 'l', 'ý' => 'y', 'đ' => 'd',
        ]);
        $woerter = preg_split('/[^\p{L}\p{N}]+/u', $n, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $ohne = ['dr', 'prof', 'herr', 'frau', 'dipl', 'ing', 'med', 'jun', 'sen'];
        $woerter = array_values(array_unique(array_filter(
            $woerter,
            static fn (string $w): bool => mb_strlen($w) >= 2 && !in_array($w, $ohne, true)
        )));
        sort($woerter);
        return $woerter;
    }

    /** true, wenn ein Monat der Form MM/JJJJ vor dem laufenden Monat liegt (HU abgelaufen). */
    public static function monatVergangen(string $monatJahr, int $jetzt): ?bool
    {
        if (preg_match('/^(\d{2})\/(\d{4})$/D', $monatJahr, $m) !== 1) {
            return null;
        }
        $jetztMonat = (int) date('Y', $jetzt) * 12 + (int) date('n', $jetzt);
        return ((int) $m[2] * 12 + (int) $m[1]) < $jetztMonat;
    }
}
