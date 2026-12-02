<?php
/**
 * Kostenlose Tests des KI-Sachbearbeiters (kein Netz, kein Claude-Aufruf, keine echten Dokumente).
 *
 *   php tests/sachbearbeiter/regeln-test.php
 *
 * Bindet alle Dateien tests/sachbearbeiter/teil-*-test.php ein. Läuft im Deploy vor dem Hochladen.
 * Die Dokumente sind künstlich (Testdaten.php), die KI ist durch einen Ersatz vertreten
 * (KiErsatz unten), der Datenordner ist frisch und wird am Ende gelöscht. Echte Modellaufrufe
 * stehen getrennt in modell-test.php.
 */

declare(strict_types=1);

require dirname(__DIR__) . '/assistent/hilfe.php';

frischer_datenordner();
putenv('KZP_ASSISTENT_WISSEN=' . dirname(__DIR__) . '/assistent/wissen-test.json');
putenv('KZP_ASSISTENT_VERSAND=datei');
// Platzhalter statt eines echten Schlüssels, BEVOR irgendeine Klasse geladen wird (siehe tests/assistent/regeln-test.php).
putenv('ANTHROPIC_API_KEY=test-schluessel-kein-echter');

require dirname(__DIR__, 2) . '/public/assistent/intern/sachbearbeiter/start.php';

use KZP\Assistent\Claude;
use KZP\Assistent\Sachbearbeiter\Katalog;

/**
 * Steht in den Tests an der Stelle von Claude: liefert vorbereitete Antworten der Reihe nach und
 * merkt sich jeden Aufruf. Ohne vorbereitete Antwort: Vorfilter „kein_ausweis“, Auswertung ohne Dokument.
 */
final class KiErsatz
{
    /** @var list<array{art:string,modell:string,bytes:int,cache:bool}> */
    public static array $aufrufe = [];
    /** @var list<string|array<string,mixed>> */
    public static array $vorfilter = [];
    /** @var list<array<string,mixed>> */
    public static array $auswertung = [];

    public static function an(): void
    {
        self::$aufrufe = [];
        self::$vorfilter = [];
        self::$auswertung = [];
        Claude::$ersatz = static function (string $modell, string $system, mixed $nutzer, array $schema, bool $cache): array {
            $vorfilter = isset($schema['properties']['inhalt']);
            $bytes = is_array($nutzer) ? strlen((string) ($nutzer[0]['source']['data'] ?? '')) : 0;
            self::$aufrufe[] = ['art' => $vorfilter ? 'vorfilter' : 'auswertung', 'modell' => $modell, 'bytes' => $bytes, 'cache' => $cache];
            $antwort = $vorfilter
                ? (array_shift(self::$vorfilter) ?? 'kein_ausweis')
                : (array_shift(self::$auswertung) ?? ['dokumente' => [], 'anweisungsversuch' => false]);
            if (is_array($antwort) && isset($antwort['fehler_art'])) {
                return $antwort + ['ok' => false, 'http' => 0];
            }
            return [
                'ok' => true,
                'daten' => $vorfilter ? ['inhalt' => $antwort] : $antwort,
                'usage' => ['input_tokens' => $vorfilter ? 400 : 6000, 'output_tokens' => $vorfilter ? 10 : 500],
                'http' => 200, 'stop' => 'end_turn', 'request_id' => 'req_test', 'dauer_ms' => 5, 'abgeschickt' => 1,
            ];
        };
    }

    /** Zahl der Aufrufe einer Art seit an() bzw. seit dem letzten Leeren. */
    public static function zahl(string $art = ''): int
    {
        return count(array_filter(self::$aufrufe, static fn (array $a): bool => $art === '' || $a['art'] === $art));
    }

    /**
     * Antwort der Auswertung für ein Dokument aus seinen Soll-Werten.
     *
     * @param array<string,string> $soll
     * @param array<string,string> $lesbarkeit je Feld abweichend von „sicher“
     * @return array<string,mixed>
     */
    public static function antwort(string $art, array $soll, array $lesbarkeit = [], array $mehr = []): array
    {
        $felder = [];
        foreach ($soll as $name => $wert) {
            $felder[] = ['name' => $name, 'wert' => $wert, 'lesbarkeit' => $lesbarkeit[$name] ?? 'sicher', 'fundstelle' => Katalog::fundstelle($art, $name)];
        }
        return [
            'dokumente' => [$mehr + ['art' => $art, 'seiten' => '1', 'erkennung' => 'sicher', 'bildqualitaet' => 'gut', 'vollstaendig' => true, 'felder' => $felder, 'auffaelligkeiten' => []]],
            'anweisungsversuch' => false,
        ];
    }
}

/** Stellt die Uhr der Tests (Sekunden seit 1970); 0 = wieder die echte Uhr. */
function stelle_uhr(int $zeit): void
{
    putenv($zeit > 0 ? 'KZP_ASSISTENT_JETZT=' . $zeit : 'KZP_ASSISTENT_JETZT');
}

$teile = glob(__DIR__ . '/teil-*-test.php') ?: [];
sort($teile);
foreach ($teile as $teil) {
    require $teil;
}

testabschluss();
