<?php
/**
 * KI-Sachbearbeiter – Leser: die beiden Claude-Aufrufe (Vorfilter und Auswertung) samt Buchung.
 *
 * Jeder Aufruf läuft durch rufe():
 *   1. Kosten::darfAufrufen() – ist die KI aus oder ein Limit erreicht, startet nichts.
 *   2. Der Höchstpreis wird VOR dem Aufruf gebucht (zählt sofort gegen das Limit) …
 *   3. … und danach durch die echten Token-Zahlen ersetzt. Bleibt die Antwort aus, bleibt die
 *      Schätzung stehen: Anthropic rechnet solche Aufrufe unter Umständen trotzdem ab.
 *   4. Liegt der Fehler am Konto (Schlüssel abgelehnt, Ausgabenlimit beim Anbieter), wird die KI
 *      für alle Aufrufe gesperrt – dieselbe Sperre, die auch der E-Mail-Assistent beachtet.
 *
 * WAS AN DIE KI GEHT: ein einzelnes Bild (das Arbeitsbild: JPEG, lange Kante höchstens Bild::ARBEIT_KANTE) oder eine
 * PDF, dazu der feste Anweisungstext. Keine Angaben aus dem Auftrag, kein Name, keine Referenz.
 * Der Vorfilter bekommt nur das Kleinbild (Bild::VORFILTER_KANTE).
 *
 * MODELLE: Standard ist Claude Haiku 5.5 (ohne „Nachdenken“, niedriger Aufwand – es geht um
 * Ablesen, nicht um Schlussfolgern). Für das Nachlesen unsicherer Kernangaben Claude Sonnet 5.5.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Budget;
use KZP\Assistent\Claude;
use KZP\Assistent\Kern;
use KZP\Assistent\Umgebung;

final class Leser
{
    public const MODELLE = ['claude-haiku-5-5', 'claude-sonnet-5-5'];
    public const MODELL_STANDARD = 'claude-haiku-5-5';
    public const MODELL_STARK = 'claude-sonnet-5-5';

    public const MAX_TOKENS_VORFILTER = 100;
    public const MAX_TOKENS_AUSWERTUNG = 4000;

    /** Längere PDFs gehen nicht an die KI (Kostengrenze); ein Mitarbeiter sieht sie von Hand durch. */
    public const PDF_MAX_SEITEN = 12;
    /**
     * Schätzwert je PDF-Seite für die Vorab-Buchung: bis 3000 Tokens Text und höchstens 1568 Tokens
     * Seitenbild (Dokumentation „PDF support“, Stand 02.12.2026).
     */
    public const PDF_TOKENS_JE_SEITE = 4600;

    /**
     * Den Anweisungstext der Auswertung zwischenspeichern (Prompt-Cache, fünf Minuten)? Lohnt, sobald
     * in kurzer Folge mehrere Dateien ausgewertet werden: Der erste Aufruf zahlt ein Viertel mehr auf
     * den Anweisungstext, jeder weitere nur noch ein Zehntel. Der Verarbeitungslauf setzt das.
     */
    public static bool $cache = false;
    /**
     * Länge von Anweisungstext und Ausgabeschema in Tokens, großzügig gerundet (gemessen am 02.12.2026:
     * rund 5.700). Nur für die Vorab-Buchung des Höchstpreises; abgerechnet wird nach den Zahlen der Antwort.
     */
    private const SYSTEM_TOKENS = 6000;

    /**
     * Kann jetzt ein Aufruf starten? Wie Kosten::darfAufrufen(), dazu: Sind die Bibliotheken da?
     *
     * @return array{ok:bool,grund:string}
     */
    public static function bereit(): array
    {
        $darf = Kosten::darfAufrufen();
        if ($darf['ok'] && (!class_exists(Claude::class) || (Claude::$ersatz === null && !Umgebung::$bibliotheken))) {
            return ['ok' => false, 'grund' => 'bibliotheken'];
        }
        return $darf;
    }

    /** Eingestelltes Modell für die Auswertung; Unbekanntes zählt als Standard. */
    public static function modell(): string
    {
        $modell = Ablage::einstellung('sb_modell');
        return in_array($modell, self::MODELLE, true) ? $modell : self::MODELL_STANDARD;
    }

    /**
     * Vorfilter: Zeigt das Kleinbild einen Ausweis?
     *
     * @return array{art:string, grund:string, inhalt:?string}  art: ok | gesperrt | fehler;
     *         inhalt: ausweis | kein_ausweis | nicht_erkennbar
     */
    public static function vorfilter(string $kleinbildJpeg, int $breite, int $hoehe, int $auftragId, int $dateiId, int $hoechstensSek = 60): array
    {
        $antwort = self::rufe(
            'vorfilter',
            self::MODELL_STANDARD,
            Prompt::vorfilter(),
            [self::bildBlock($kleinbildJpeg), ['type' => 'text', 'text' => 'Ist das ein Ausweisdokument?']],
            Schema::vorfilter(),
            ['max_tokens' => self::MAX_TOKENS_VORFILTER, 'zeitlimit' => max(5, min(20, $hoechstensSek)), 'aufwand' => 'low', 'denken' => false],
            Bild::tokens($breite, $hoehe) + 400,
            $auftragId,
            $dateiId
        );
        if ($antwort['art'] !== 'ok') {
            return ['art' => $antwort['art'], 'grund' => $antwort['grund'], 'inhalt' => null];
        }
        $inhalt = Schema::pruefeVorfilter($antwort['antwort']['daten'] ?? null);
        return $inhalt === null
            ? ['art' => 'fehler', 'grund' => 'kein_json', 'inhalt' => null]
            : ['art' => 'ok', 'grund' => '', 'inhalt' => $inhalt];
    }

    /**
     * Auswertung eines Bilds oder einer PDF.
     *
     * @param array{typ:string, daten:string, breite?:int, hoehe?:int, seiten?:int} $quelle typ: bild | pdf
     * @param int $hoechstensSek so lange darf der Aufruf höchstens dauern (Rest des Zeitbudgets eines Laufs)
     * @return array{art:string, grund:string, ergebnis:?array<string,mixed>, modell:string}
     */
    public static function auswertung(string $modell, array $quelle, string $zweck, int $auftragId, int $dateiId, int $hoechstensSek = 60): array
    {
        $pdf = $quelle['typ'] === 'pdf';
        $block = $pdf ? self::pdfBlock($quelle['daten']) : self::bildBlock($quelle['daten']);
        $tokens = self::SYSTEM_TOKENS + ($pdf
            ? max(1, (int) ($quelle['seiten'] ?? 1)) * self::PDF_TOKENS_JE_SEITE
            : Bild::tokens((int) ($quelle['breite'] ?? Bild::ARBEIT_KANTE), (int) ($quelle['hoehe'] ?? Bild::ARBEIT_KANTE)));

        $antwort = self::rufe(
            $zweck,
            $modell,
            Prompt::auswertung(),
            [$block, ['type' => 'text', 'text' => Prompt::nutzer($pdf)]],
            Schema::auswertung(),
            // Ablesen statt Schlussfolgern: niedriger Aufwand, beim Standardmodell ohne Nachdenken.
            ['max_tokens' => self::MAX_TOKENS_AUSWERTUNG, 'zeitlimit' => max(5, min($pdf ? 50 : 35, $hoechstensSek)), 'aufwand' => 'low', 'denken' => false,
                'cache' => self::$cache ? '5m' : ''],
            $tokens,
            $auftragId,
            $dateiId
        );
        if ($antwort['art'] !== 'ok') {
            return ['art' => $antwort['art'], 'grund' => $antwort['grund'], 'ergebnis' => null, 'modell' => $modell];
        }
        $ergebnis = Schema::pruefeAuswertung($antwort['antwort']['daten'] ?? null);
        return $ergebnis === null
            ? ['art' => 'fehler', 'grund' => 'kein_json', 'ergebnis' => null, 'modell' => $modell]
            : ['art' => 'ok', 'grund' => '', 'ergebnis' => $ergebnis, 'modell' => $modell];
    }

    /**
     * Ein Aufruf mit Limitprüfung und Buchung.
     *
     * @param list<array<string,mixed>> $inhalt
     * @param array<string,mixed> $schema
     * @param array<string,mixed> $optionen
     * @return array{art:string, grund:string, antwort:?array<string,mixed>}
     *         art: ok | gesperrt (kein Aufruf, grund aus Kosten::GRUENDE) | fehler (grund = fehler_art von Claude::rufe)
     */
    private static function rufe(string $zweck, string $modell, string $system, array $inhalt, array $schema, array $optionen, int $eingabeTokens, int $auftragId, int $dateiId): array
    {
        $darf = self::bereit();
        if (!$darf['ok']) {
            return ['art' => 'gesperrt', 'grund' => $darf['grund'], 'antwort' => null];
        }

        $maxTokens = (int) ($optionen['max_tokens'] ?? Claude::MAX_TOKENS);
        $bezug = ['zweck' => $zweck, 'modell' => $modell, 'auftrag_id' => $auftragId, 'datei_id' => $dateiId];
        $hoechstpreis = Kosten::hoechstpreis($modell, $eingabeTokens, $maxTokens);
        $vorab = Kosten::buche($bezug + ['kosten_mikro_usd' => $hoechstpreis, 'geschaetzt' => 1, 'fehler' => 'Aufruf läuft']);

        $antwort = Claude::rufeMitInhalt($modell, $system, $inhalt, $schema, $optionen);

        $http = (int) ($antwort['http'] ?? 0);
        $art = (string) ($antwort['fehler_art'] ?? '');
        $abgeschickt = $antwort['abgeschickt'] ?? null;
        $ohneAntwort = $http === 0 && ($abgeschickt === null ? $art === 'voruebergehend' : (int) $abgeschickt > 0);
        if ($ohneAntwort) {
            // Abgeschickt, aber ohne Antwort: Der Höchstpreis bleibt als Schätzung stehen.
            Kosten::ersetze($vorab, $bezug + [
                'kosten_mikro_usd' => $hoechstpreis, 'geschaetzt' => 1, 'dauer_ms' => (int) ($antwort['dauer_ms'] ?? 0),
                'fehler' => 'Keine Antwort erhalten – Höchstpreis geschätzt',
            ]);
        } else {
            Kosten::ersetze($vorab, $bezug + $antwort + ['geschaetzt' => 0]);
        }
        // Die Bibliothek wiederholt einen Aufruf von selbst. Jeder Versuch, der abgeschickt wurde und
        // ohne Antwort blieb, kann berechnet worden sein – auch wenn ein späterer Versuch geklappt hat.
        // Einer davon steckt bei „ohne Antwort“ schon in der Zeile oben.
        $verloren = max(0, (int) ($antwort['verlorene_versuche'] ?? 0)) - ($ohneAntwort ? 1 : 0);
        for ($i = 0; $i < min(5, $verloren); $i++) {
            Kosten::buche($bezug + ['kosten_mikro_usd' => $hoechstpreis, 'geschaetzt' => 1, 'fehler' => 'Wiederholter Versuch ohne Antwort – Höchstpreis geschätzt']);
        }

        if (!empty($antwort['ok'])) {
            return ['art' => 'ok', 'grund' => '', 'antwort' => $antwort];
        }
        self::reagiereAufAnbieterfehler($art);
        return ['art' => 'fehler', 'grund' => $art !== '' ? $art : 'anfrage', 'antwort' => $antwort];
    }

    /** Fehler, die am Konto beim Anbieter liegen, sperren die KI für alle (wie im E-Mail-Assistenten). */
    private static function reagiereAufAnbieterfehler(string $art): void
    {
        $jetzt = Umgebung::jetzt();
        try {
            if ($art === 'limit_anbieter') {
                $monatserster = (new \DateTimeImmutable('@' . $jetzt))
                    ->setTimezone(new \DateTimeZone('Europe/Berlin'))
                    ->modify('first day of next month')
                    ->setTime(0, 0)
                    ->getTimestamp();
                Budget::sperre('Ausgabenlimit bei Anthropic erreicht', $monatserster);
                Kern::stoerung('limit_anbieter');
            } elseif ($art === 'schluessel') {
                Budget::sperre('API-Schlüssel von Anthropic abgelehnt', $jetzt + 6 * 3600);
                Kern::stoerung('schluessel');
            }
        } catch (\Throwable $fehler) {
            error_log('KI-Sachbearbeiter: Sperre nach Anbieterfehler nicht gesetzt (' . $fehler::class . ')');
        }
    }

    /** @return array<string,mixed> Bildblock in der Schreibweise des SDK */
    private static function bildBlock(string $jpeg): array
    {
        return ['type' => 'image', 'source' => ['type' => 'base64', 'mediaType' => 'image/jpeg', 'data' => base64_encode($jpeg)]];
    }

    /** @return array<string,mixed> */
    private static function pdfBlock(string $pdf): array
    {
        return ['type' => 'document', 'source' => ['type' => 'base64', 'mediaType' => 'application/pdf', 'data' => base64_encode($pdf)]];
    }

    /**
     * Seitenzahl einer PDF, aus der Datei gelesen (ohne sie zu rendern).
     *    > 0  Seitenzahl
     *      0  keine erkennbare PDF
     *     -1  verschlüsselt oder geschützt
     *     -2  Seitenzahl nicht bestimmbar – dann geht die Datei NICHT an die KI: Eine Schätzung
     *         „wird schon eine Seite sein“ könnte ein dickes Dokument unbemerkt teuer machen.
     *
     * Gezählt werden die Seitenobjekte – im Klartext und in komprimierten Objektströmen, wie sie
     * neuere PDFs verwenden. Findet sich so nichts, gilt die Angabe aus dem Seitenbaum (/Count).
     */
    public static function pdfSeiten(string $pdf): int
    {
        if (!str_starts_with(ltrim(substr($pdf, 0, 1024)), '%PDF-')) {
            return 0;
        }
        if (preg_match('/\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<</', $pdf) === 1) {
            return -1;
        }
        $muster = '/\/Type\s*\/Page(?![a-zA-Z])/';
        $anzahl = (int) preg_match_all($muster, $pdf);
        $zaehler = [];
        if (preg_match_all('/\/Count\s+(\d{1,5})/', $pdf, $m) > 0) {
            $zaehler = array_map('intval', $m[1]);
        }
        foreach (self::objektstroeme($pdf) as $inhalt) {
            $anzahl += (int) preg_match_all($muster, $inhalt);
            if (preg_match_all('/\/Count\s+(\d{1,5})/', $inhalt, $m) > 0) {
                $zaehler = array_merge($zaehler, array_map('intval', $m[1]));
            }
        }
        // Stehen beide Angaben da, gilt die größere: lieber eine Datei zu viel von Hand als eine zu teuer.
        $ausBaum = $zaehler === [] ? 0 : max($zaehler);
        if ($anzahl > 0 || $ausBaum > 0) {
            return max($anzahl, $ausBaum);
        }
        return -2;
    }

    /**
     * Entpackte Inhalte der Objektströme einer PDF (/Type /ObjStm, FlateDecode). Mit festen Grenzen,
     * damit eine präparierte Datei den Speicher nicht sprengt: höchstens 400 Ströme, je höchstens
     * 4 MB entpackt.
     *
     * @return list<string>
     */
    private static function objektstroeme(string $pdf): array
    {
        if (!function_exists('inflate_init') || !str_contains($pdf, '/ObjStm')) {
            return [];
        }
        $inhalte = [];
        $ab = 0;
        while (count($inhalte) < 400 && ($stelle = strpos($pdf, '/ObjStm', $ab)) !== false) {
            $ab = $stelle + 7;
            $beginn = strpos($pdf, 'stream', $stelle);
            if ($beginn === false || $beginn - $stelle > 2000) {
                continue;
            }
            $beginn += 6;
            // Nach „stream“ folgt ein Zeilenende (CR LF oder LF), dann die Daten.
            if (substr($pdf, $beginn, 2) === "\r\n") {
                $beginn += 2;
            } elseif (in_array($pdf[$beginn] ?? '', ["\n", "\r"], true)) {
                $beginn++;
            }
            $schluss = strpos($pdf, 'endstream', $beginn);
            if ($schluss === false) {
                break;
            }
            $ab = $schluss + 9;
            $roh = substr($pdf, $beginn, $schluss - $beginn);
            $entpackt = '';
            try {
                $strom = @inflate_init(ZLIB_ENCODING_DEFLATE);
                if ($strom === false) {
                    continue;
                }
                foreach (str_split($roh, 65536) as $stueck) {
                    $teil = @inflate_add($strom, $stueck);
                    if ($teil === false) {
                        break;
                    }
                    $entpackt .= $teil;
                    if (strlen($entpackt) > 4 * 1024 * 1024 || inflate_get_status($strom) === ZLIB_STREAM_END) {
                        break;
                    }
                }
            } catch (\Throwable) {
                // Nicht entpackbar: zählt dann eben nicht mit.
            }
            if ($entpackt !== '') {
                $inhalte[] = $entpackt;
            }
        }
        return $inhalte;
    }
}
