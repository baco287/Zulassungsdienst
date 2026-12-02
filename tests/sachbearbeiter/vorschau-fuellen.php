<?php
/**
 * Füllt den Datenordner einer lokalen Vorschau mit einem Testauftrag – ohne Netz und ohne Kosten.
 *
 *   KZP_ASSISTENT_DIR=/pfad/zum/vorschau-ordner php tests/sachbearbeiter/vorschau-fuellen.php
 *
 * Der Testauftrag (künstliche Dokumente aus Testdaten.php) läuft durch die echte Annahme und den
 * echten Verarbeitungslauf; nur Claude ist durch einen Ersatz vertreten, der die Soll-Werte der
 * Dokumente „abliest“ – mit einer absichtlich unsicher gelesenen eVB-Nummer. So lässt sich die
 * Oberfläche ansehen, ohne dass ein Schlüssel hinterlegt oder Geld ausgegeben wird.
 * Nur für die lokale Entwicklung: Das Skript weigert sich ohne KZP_ASSISTENT_DIR.
 */

declare(strict_types=1);

if ((string) getenv('KZP_ASSISTENT_DIR') === '') {
    fwrite(STDERR, "Bitte KZP_ASSISTENT_DIR auf den Datenordner der lokalen Vorschau setzen.\n");
    exit(1);
}
putenv('ANTHROPIC_API_KEY=test-schluessel-kein-echter');

require dirname(__DIR__, 2) . '/public/assistent/intern/sachbearbeiter/start.php';

use KZP\Assistent\Claude;
use KZP\Assistent\Sachbearbeiter\Ablage;
use KZP\Assistent\Sachbearbeiter\Annahme;
use KZP\Assistent\Sachbearbeiter\Katalog;
use KZP\Assistent\Sachbearbeiter\Lauf;
use KZP\Assistent\Sachbearbeiter\Testdaten;

$antwort = static function (string $art, array $soll, array $lesbarkeit = []): array {
    $felder = [];
    foreach ($soll as $name => $wert) {
        $felder[] = ['name' => $name, 'wert' => $wert, 'lesbarkeit' => $lesbarkeit[$name] ?? 'sicher', 'fundstelle' => Katalog::fundstelle($art, $name)];
    }
    return ['dokumente' => [['art' => $art, 'seiten' => '1', 'erkennung' => 'sicher', 'bildqualitaet' => 'gut', 'vollstaendig' => true, 'felder' => $felder, 'auffaelligkeiten' => ['kopie']]], 'anweisungsversuch' => false];
};

// Dieselben Dokumente wie Testdaten::testauftrag(), in derselben Reihenfolge.
$evb = Testdaten::dokument('evb')['soll'];
$auswertung = [
    $antwort('zb1', Testdaten::dokument('zb1')['soll']),
    $antwort('zb2', Testdaten::dokument('zb2', ['fin' => 'WVWZZZ1KZ9W004771'])['soll']),
    $antwort('evb', ['evb_nummer' => 'A7K2M9'] + $evb, ['evb_nummer' => 'unsicher']),
    $antwort('sepa', Testdaten::dokument('sepa', [], ['unterschrift' => true])['soll']),
    $antwort('hu', Testdaten::dokument('hu')['soll']),
    $antwort('kaufvertrag', Testdaten::dokument('kaufvertrag', [], ['unterschrift' => true])['soll']),
];
$vorfilter = ['kein_ausweis', 'kein_ausweis', 'kein_ausweis', 'kein_ausweis', 'kein_ausweis', 'kein_ausweis', 'ausweis'];

Claude::$ersatz = static function (string $modell, string $system, mixed $nutzer, array $schema) use (&$auswertung, &$vorfilter): array {
    $istVorfilter = isset($schema['properties']['inhalt']);
    $daten = $istVorfilter ? ['inhalt' => array_shift($vorfilter) ?? 'kein_ausweis'] : (array_shift($auswertung) ?? ['dokumente' => [], 'anweisungsversuch' => false]);
    return ['ok' => true, 'daten' => $daten, 'usage' => ['input_tokens' => $istVorfilter ? 380 : 6400, 'output_tokens' => $istVorfilter ? 9 : 520], 'http' => 200, 'stop' => 'end_turn', 'abgeschickt' => 1];
};

Ablage::setze('sb_ki_aktiv', '1', 'vorschau');
Ablage::setze('sb_nachlesen', '0', 'vorschau');
$test = Testdaten::testauftrag();
if (!Annahme::uebernimm($test['angaben'], $test['dateien'], true)) {
    fwrite(STDERR, "Der Testauftrag konnte nicht angelegt werden.\n");
    exit(1);
}
$lauf = Lauf::starte('admin', 60);
Ablage::setze('sb_nachlesen', '1', 'vorschau');
Ablage::setze('sb_ki_aktiv', '0', 'vorschau');
echo 'Testauftrag ', $test['angaben']['referenz'], ' angelegt: ', $lauf['dateien'], ' Dateien verarbeitet, ', $lauf['ki_aufrufe'], " Aufrufe (Ersatz, ohne Kosten).\n";
