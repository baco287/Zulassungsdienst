<?php
/**
 * Teil A – Regeln ohne KI: Formatprüfungen, Vergleiche, Katalog, Schema-Prüfung, Anforderungsmatrix.
 * Eingebunden von regeln-test.php (kein eigenes exit, keine eigenen require).
 */

declare(strict_types=1);

use KZP\Assistent\Sachbearbeiter\Katalog;
use KZP\Assistent\Sachbearbeiter\Matrix;
use KZP\Assistent\Sachbearbeiter\Prompt;
use KZP\Assistent\Sachbearbeiter\Pruefung;
use KZP\Assistent\Sachbearbeiter\Schema;

abschnitt('Formatprüfung: FIN');
$f = Pruefung::format('fin', 'wvwzzz1kz9w004711');
gleich(['wert' => 'WVWZZZ1KZ9W004711', 'ok' => true, 'hinweis' => ''], $f, 'gültige FIN wird groß geschrieben und angenommen');
gleich('WVWZZZ1KZ9W004711', Pruefung::format('fin', 'WVW ZZZ 1KZ 9W0 04711')['wert'], 'Leerzeichen in der FIN werden entfernt');
pruefe(!Pruefung::format('fin', 'WVWZZZ1KZ9W00471')['ok'], 'FIN mit 16 Zeichen ist nicht plausibel');
$o = Pruefung::format('fin', 'WVWZZZ1KZ9WO04711');
pruefe(!$o['ok'], 'FIN mit dem Buchstaben O ist nicht plausibel');
gleich('WVWZZZ1KZ9WO04711', $o['wert'], 'das O wird NICHT stillschweigend zu 0 gemacht');
enthaelt('I, O und Q', $o['hinweis'], 'der Hinweis nennt den Grund');
pruefe(!Pruefung::format('fin', 'WVWZZZ1KZ9W0047AB')['ok'], 'FIN ohne vier Ziffern am Ende ist nicht plausibel');

abschnitt('Formatprüfung: Kennzeichen');
gleich('B-AB 1234', Pruefung::format('kennzeichen', 'b ab 1234')['wert'], 'Schreibweise wird vereinheitlicht');
gleich('B-AB 1234', Pruefung::format('kennzeichen', 'B-AB1234')['wert'], 'fehlendes Leerzeichen wird ergänzt');
pruefe(Pruefung::format('kennzeichen', 'M-X 12E')['ok'], 'E-Kennzeichen wird angenommen');
gleich('MÜ-AB 12', Pruefung::format('kennzeichen', 'mü-ab 12')['wert'], 'Umlaut im Ortskürzel bleibt erhalten');
pruefe(Pruefung::format('kennzeichen', 'MU-ST 123')['ok'], 'Musterkennzeichen ist plausibel');
pruefe(!Pruefung::format('kennzeichen', 'BAB1234')['ok'], 'ohne erkennbare Trennung nicht plausibel');
pruefe(!Pruefung::format('kennzeichen', 'HH-AB 12345')['ok'], 'fünf Ziffern sind nicht plausibel');
pruefe(!Pruefung::format('kennzeichen', 'ABC-DE 1234')['ok'], 'mehr als acht Zeichen sind nicht plausibel');
pruefe(!Pruefung::format('kennzeichen', 'B-AB 0123')['ok'], 'führende Null ist nicht plausibel');
pruefe(!Pruefung::format('kennzeichen', 'WVWZZZ1KZ9W004711')['ok'], 'eine FIN ist kein Kennzeichen');

abschnitt('Formatprüfung: Datum, Monat, HSN, TSN');
gleich('03.05.2026', Pruefung::format('datum', '3.5.26')['wert'], 'kurzes Datum wird ausgeschrieben');
gleich('14.03.2019', Pruefung::format('datum', '2019-03-14')['wert'], 'ISO-Datum wird umgestellt');
pruefe(!Pruefung::format('datum', '31.02.2024')['ok'], 'den 31. Februar gibt es nicht');
pruefe(!Pruefung::format('datum', 'gestern')['ok'], 'Text ist kein Datum');
gleich('09/2027', Pruefung::format('monat', '9/27')['wert'], 'Monat wird vereinheitlicht');
gleich('09/2027', Pruefung::format('monat', '09.2027')['wert'], 'Monat mit Punkt');
pruefe(!Pruefung::format('monat', '13/2027')['ok'], 'Monat 13 gibt es nicht');
pruefe(Pruefung::format('hsn', '0603')['ok'], 'HSN mit vier Ziffern');
pruefe(!Pruefung::format('hsn', '603')['ok'], 'HSN mit drei Ziffern nicht plausibel');
pruefe(Pruefung::format('tsn', 'bjd')['ok'], 'TSN mit drei Zeichen');
$tsn = Pruefung::format('tsn', 'BJDACR0 4');
pruefe(!$tsn['ok'], 'das ganze Feld 2.2 ist keine TSN');
enthaelt('ersten drei Zeichen', $tsn['hinweis'], 'Hinweis erklärt die TSN');

abschnitt('Formatprüfung: eVB, IBAN, Dokumentnummern');
gleich('A7K2M9X', Pruefung::format('evb', 'a7k2m9x')['wert'], 'eVB wird groß geschrieben');
pruefe(!Pruefung::format('evb', 'A7K2M9')['ok'], 'eVB mit sechs Zeichen nicht plausibel');
$iban = Pruefung::format('iban', 'de89 3704 0044 0532 0130 00');
pruefe($iban['ok'], 'IBAN mit richtiger Prüfziffer');
gleich('DE89 3704 0044 0532 0130 00', $iban['wert'], 'IBAN in Viererblöcken');
$falsch = Pruefung::format('iban', 'DE89370400440532013001');
pruefe(!$falsch['ok'], 'IBAN mit einer falschen Ziffer fällt an der Prüfziffer auf');
enthaelt('Prüfziffer', $falsch['hinweis'], 'Hinweis nennt die Prüfziffer');
pruefe(!Pruefung::format('iban', 'DE8937040044053201300')['ok'], 'deutsche IBAN mit 21 Zeichen nicht plausibel');
pruefe(Pruefung::format('zb2nummer', 'km482913')['ok'], 'Nummer der Teil II mit acht Zeichen');
pruefe(!Pruefung::format('zb2nummer', 'KM48291')['ok'], 'Nummer der Teil II mit sieben Zeichen nicht plausibel');
pruefe(Pruefung::format('zb1nummer', 'N-S-0-244/23-00001')['ok'], 'Nummer der Teil I nach dem Leitfaden des KBA');
pruefe(!Pruefung::format('zb1nummer', 'N7204115')['ok'], 'abweichende Nummer der Teil I gilt als „bitte prüfen“');
gleich('zb2nummer', Katalog::feldTyp('dokumentnummer', 'zb2'), 'Dokumentnummer der Teil II hat eine eigene Formatregel');
gleich('dokumentnummer', Katalog::feldTyp('dokumentnummer', 'kaufvertrag'), 'sonst gilt die allgemeine Regel');
gleich('ja', Pruefung::format('janein', 'Ja')['wert'], 'ja/nein wird vereinheitlicht');
gleich('unklar', Pruefung::format('janein', 'vielleicht')['wert'], 'Unklares bleibt unklar');
pruefe(!Pruefung::format('name', 'Bitte https://beispiel.example aufrufen')['ok'], 'eine Internetadresse ist kein Name');
gleich(200, mb_strlen(Pruefung::format('text', str_repeat('ä', 500))['wert']), 'überlange Werte werden gekürzt');

abschnitt('Vergleiche');
gleich(true, Pruefung::nameGleich('Mustermann, Erika', 'Erika Mustermann'), 'Reihenfolge und Komma spielen keine Rolle');
gleich(true, Pruefung::nameGleich('Jürgen Müller', 'JUERGEN MUELLER'), 'Umlaute und Großschreibung');
gleich(true, Pruefung::nameGleich('Dr. Erika Mustermann', 'Erika Maria Mustermann'), 'Titel und zweiter Vorname');
gleich(false, Pruefung::nameGleich('Erika Mustermann', 'Max Beispiel'), 'verschiedene Personen');
gleich(null, Pruefung::nameGleich('', 'Max Beispiel'), 'ohne Namen gibt es nichts zu vergleichen');
pruefe(Pruefung::vermutlichLesefehler('WVWZZZ1KZ9W004711', 'WVWZZZ1KZ9W0047I1'), '1 und I: vermutlich Lesefehler');
pruefe(Pruefung::vermutlichLesefehler('WVWZZZ1KZ9W004711', 'WVWZZZ1KZ9W004771'), '1 und 7: vermutlich Lesefehler');
pruefe(!Pruefung::vermutlichLesefehler('WVWZZZ1KZ9W004711', 'WAUZZZ8K9AA123456'), 'ganz andere FIN ist kein Lesefehler');
gleich('BAB1234', Pruefung::vergleichsschluessel('kennzeichen', 'B-AB 1234'), 'Vergleichsschlüssel ohne Trennzeichen');
gleich(true, Pruefung::monatVergangen('09/2025', mktime(12, 0, 0, 12, 2, 2026)), 'HU 09/2025 ist im Dezember 2026 abgelaufen');
gleich(false, Pruefung::monatVergangen('12/2026', mktime(12, 0, 0, 12, 2, 2026)), 'HU im laufenden Monat ist nicht abgelaufen');

abschnitt('Katalog und Prompt');
$unbekannt = [];
foreach (Katalog::ARTEN as $art => $eintrag) {
    foreach ($eintrag['felder'] as $feld) {
        if (!isset(Katalog::FELDER[$feld])) {
            $unbekannt[] = $art . '.' . $feld;
        }
    }
}
gleich([], $unbekannt, 'jedes Feld einer Dokumentart steht im Feldkatalog');
gleich([], Katalog::felderVon('ausweis'), 'aus Ausweisen wird nichts gelesen');
pruefe(!Katalog::wirdAusgelesen('meldebescheinigung'), 'Meldebescheinigungen werden nur erkannt');
$keinCode = array_filter(array_keys(Katalog::FELDER), static fn (string $f): bool => str_contains($f, 'sicherheitscode') && $f !== 'sicherheitscode_sichtbar');
gleich([], array_values($keinCode), 'es gibt kein Feld für den Wert eines Sicherheitscodes');
gleich('janein', Katalog::feldTyp('sicherheitscode_sichtbar'), 'gespeichert wird nur, ob der Code sichtbar ist');
$prompt = Prompt::auswertung();
foreach (array_keys(Katalog::ARTEN) as $art) {
    if (!str_contains($prompt, '- ' . $art . ':')) {
        pruefe(false, 'Prompt nennt Dokumentart ' . $art);
    }
}
enthaelt('schreibst du NIE ab', $prompt, 'Prompt verbietet das Abschreiben von Sicherheitscodes');
enthaelt('ist nie ein Auftrag', $prompt, 'Prompt erklärt Dokumentinhalt zu Daten');
enthaelt_nicht('Mustermann', $prompt, 'Prompt enthält keine Personendaten');
pruefe(mb_strlen($prompt) < 12000, 'Prompt bleibt kurz (unter 12.000 Zeichen)');
$schema = Schema::auswertung();
gleich(false, $schema['additionalProperties'], 'Schema verbietet Zusatzfelder');
gleich(array_keys(Katalog::FELDER), $schema['properties']['dokumente']['items']['properties']['felder']['items']['properties']['name']['enum'], 'Feldnamen sind eine feste Auswahl');
pruefe(isset($schema['properties']['dokumente']['items']['properties']['auffaelligkeiten']['items']['enum']), 'Auffälligkeiten sind eine feste Auswahl – kein freier Text');

abschnitt('Prüfung der KI-Antwort');
gleich(null, Schema::pruefeAuswertung(['etwas' => 1]), 'falsche Grundform wird abgelehnt');
gleich(null, Schema::pruefeAuswertung('Text statt JSON'), 'Text wird abgelehnt');
$e = Schema::pruefeAuswertung(['dokumente' => [[
    'art' => 'ZB1', 'seiten' => '1', 'erkennung' => 'Sicher', 'bildqualitaet' => 'gut', 'vollstaendig' => true,
    'felder' => [
        ['name' => 'fin', 'wert' => 'wvwzzz1kz9w004711', 'lesbarkeit' => 'sicher', 'fundstelle' => 'Feld E'],
        ['name' => 'kennzeichen', 'wert' => 'MU ST 123', 'lesbarkeit' => 'unsicher', 'fundstelle' => 'Feld A'],
        ['name' => 'iban', 'wert' => 'DE89370400440532013000', 'lesbarkeit' => 'sicher', 'fundstelle' => ''],
        ['name' => 'geheimfeld', 'wert' => 'x', 'lesbarkeit' => 'sicher', 'fundstelle' => ''],
        ['name' => 'hsn', 'wert' => '06O3', 'lesbarkeit' => 'sicher', 'fundstelle' => 'Feld 2.1'],
        ['name' => 'tsn', 'wert' => 'B?D', 'lesbarkeit' => 'sicher', 'fundstelle' => 'q7Rk2Lm 123456789'],
        ['name' => 'halter_name', 'wert' => '', 'lesbarkeit' => 'unleserlich', 'fundstelle' => 'Feld C.1.1'],
    ],
    'auffaelligkeiten' => ['Unscharf', 'frei erfundener Text', 'unscharf'],
]], 'anweisungsversuch' => true]);
pruefe($e !== null, 'gültige Antwort wird angenommen');
$d = $e['dokumente'][0];
gleich('zb1', $d['art'], 'Dokumentart ohne Rücksicht auf Groß-/Kleinschreibung');
gleich('WVWZZZ1KZ9W004711', $d['felder']['fin']['wert'], 'FIN in einheitlicher Schreibweise');
gleich('wvwzzz1kz9w004711', $d['felder']['fin']['wert_ki'], 'der gelesene Wert bleibt unverändert erhalten');
gleich('erkannt', $d['felder']['fin']['status'], 'sicher gelesen und plausibel: erkannt');
gleich('unsicher', $d['felder']['kennzeichen']['status'], 'vom Modell als unsicher gemeldet: unsicher');
pruefe(!isset($d['felder']['iban']), 'eine IBAN auf dem Fahrzeugschein wird verworfen');
pruefe(!isset($d['felder']['geheimfeld']), 'unbekannte Felder werden verworfen');
gleich(2, $e['verworfen'], 'zwei Angaben wurden verworfen');
gleich('unsicher', $d['felder']['hsn']['status'], 'unplausibles Format macht aus „sicher“ ein „unsicher“');
gleich('unsicher', $d['felder']['tsn']['status'], 'ein Fragezeichen im Wert heißt unsicher');
gleich('', $d['felder']['tsn']['fundstelle'], 'eine Fundstelle mit langen Zeichenfolgen wird geleert');
gleich('unleserlich', $d['felder']['halter_name']['status'], 'leerer Wert ist unleserlich');
gleich(['unscharf'], $d['auffaelligkeiten'], 'nur Auffälligkeiten aus der festen Liste, ohne Doppelte');
gleich(true, $e['anweisungsversuch'], 'Anweisungsversuch wird übernommen');

$ausweis = Schema::pruefeAuswertung(['dokumente' => [[
    'art' => 'ausweis', 'seiten' => '1', 'erkennung' => 'sicher', 'bildqualitaet' => 'gut', 'vollstaendig' => true,
    'felder' => [['name' => 'halter_name', 'wert' => 'Musterfrau', 'lesbarkeit' => 'sicher', 'fundstelle' => ''], ['name' => 'geburtsdatum', 'wert' => '01.01.1990', 'lesbarkeit' => 'sicher', 'fundstelle' => '']],
    'auffaelligkeiten' => [],
]], 'anweisungsversuch' => false]);
gleich([], $ausweis['dokumente'][0]['felder'], 'Angaben aus einem Ausweis werden verworfen, auch wenn das Modell sie liefert');
$fremd = Schema::pruefeAuswertung(['dokumente' => [['art' => 'steuerbescheid', 'seiten' => 'alle', 'erkennung' => 'sicher', 'bildqualitaet' => 'gut', 'vollstaendig' => true, 'felder' => [], 'auffaelligkeiten' => []]], 'anweisungsversuch' => false]);
gleich('unklar', $fremd['dokumente'][0]['art'], 'unbekannte Dokumentart wird zu „unklar“');
gleich('unsicher', $fremd['dokumente'][0]['erkennung'], '„unklar“ ist nie sicher erkannt');
gleich('', $fremd['dokumente'][0]['seiten'], 'unlesbare Seitenangabe wird geleert');
$doppelt = Schema::pruefeAuswertung(['dokumente' => [['art' => 'zb2', 'seiten' => '1', 'erkennung' => 'sicher', 'bildqualitaet' => 'gut', 'vollstaendig' => true, 'auffaelligkeiten' => [], 'felder' => [
    ['name' => 'fin', 'wert' => 'WVWZZZ1KZ9W004711', 'lesbarkeit' => 'sicher', 'fundstelle' => 'Feld E'],
    ['name' => 'fin', 'wert' => 'WVWZZZ1KZ9W004771', 'lesbarkeit' => 'sicher', 'fundstelle' => 'unten'],
]]], 'anweisungsversuch' => false]);
gleich('unsicher', $doppelt['dokumente'][0]['felder']['fin']['status'], 'dieselbe Angabe zweimal verschieden gelesen: unsicher');
gleich('nicht_erkennbar', Schema::pruefeVorfilter(['inhalt' => 'Nicht_Erkennbar']), 'Vorfilter-Antwort wird vereinheitlicht');
gleich(null, Schema::pruefeVorfilter(['inhalt' => 'vielleicht']), 'unbekannte Vorfilter-Antwort wird abgelehnt');

abschnitt('Anforderungsmatrix');
$matrix = Matrix::laden();
gleich([], Matrix::fehler($matrix), 'anforderungen.json ist stimmig (Arten, Einstufungen, Quelle an jeder Regel)');
gleich(['neuzulassung', 'wiederzulassung', 'ummeldung', 'halterwechsel', 'adressaenderung', 'abmeldung'], array_keys(Matrix::vorgaenge()), 'die sechs Hauptvorgänge sind hinterlegt');
gleich('halterwechsel', Matrix::vorgangFuer('', 'Halterwechsel / Umschreibung'), 'Vorgang aus dem Namen der Leistung');
gleich('abmeldung', Matrix::vorgangFuer('abmeldung', ''), 'Vorgang aus dem Kürzel der Leistung');
gleich('', Matrix::vorgangFuer('kurzzeitkennzeichen', 'Kurzzeitkennzeichen'), 'für Kurzzeitkennzeichen gibt es keine Regeln');
pruefe(Matrix::fehler(['version' => '1', 'stand' => 'x', 'vorgaenge' => ['a' => ['name' => 'A', 'unterlagen' => [['id' => 'x', 'titel' => 'X', 'arten' => ['gibtesnicht'], 'pflicht' => 'manchmal', 'quelle' => '']]]]]) !== [], 'fehlerhafte Matrix wird erkannt');

$da = static fn (array $arten): array => array_fill_keys($arten, ['vorhanden' => true, 'unleserlich' => false, 'widerspruch' => false, 'nur_erkannt' => false, 'dateien' => [1]]);
$stand = static function (array $zeilen): array {
    $s = [];
    foreach ($zeilen as $z) {
        $s[$z['id']] = $z['stand'];
    }
    return $s;
};
$s = $stand(Matrix::werteAus('halterwechsel', 'privat', $da(['zb1', 'zb2', 'evb'])));
gleich('vorhanden', $s['zb1'], 'Halterwechsel: Teil I vorhanden');
gleich('fehlend', $s['sepa'], 'Halterwechsel: SEPA-Mandat fehlt');
gleich('fehlend', $s['vollmacht'], 'Halterwechsel: Vollmacht fehlt');
gleich('manuell', $s['hu'], 'Halterwechsel: HU-Nachweis ist fallabhängig – Mitarbeiter prüft');
gleich('nicht_erforderlich', $s['gewerbe'], 'Privatkunde: Gewerbenachweis nicht erforderlich');
gleich('nicht_erforderlich', $s['kaufvertrag'], 'Kaufvertrag gilt nicht als fehlend');
$s = $stand(Matrix::werteAus('halterwechsel', 'gewerbe', $da(['zb1'])));
gleich('fehlend', $s['gewerbe'], 'Gewerbekunde: Gewerbenachweis fehlt');
$s = $stand(Matrix::werteAus('abmeldung', 'privat', $da(['zb1', 'kennzeichen_foto', 'sepa', 'vollmacht'])));
gleich('vorhanden', $s['zb1'], 'Abmeldung: Teil I vorhanden');
gleich('nicht_erforderlich', $s['vollmacht'], 'Abmeldung: eine vorhandene Vollmacht ist nicht erforderlich');
gleich('nicht_erforderlich', $s['zusatz_sepa'], 'Abmeldung: ein SEPA-Mandat ist nicht vorgesehen und gilt nie als fehlend');
pruefe(!in_array('fehlend', array_values($stand(Matrix::werteAus('abmeldung', 'privat', $da(['zb1', 'kennzeichen_foto'])))), true), 'Abmeldung mit Teil I und Kennzeichenfotos: nichts fehlt');
$arten = $da(['zb1']);
$arten['ausweis'] = ['vorhanden' => true, 'unleserlich' => false, 'widerspruch' => false, 'nur_erkannt' => true, 'dateien' => [2]];
$arten['zb1']['widerspruch'] = true;
$s = $stand(Matrix::werteAus('adressaenderung', 'privat', $arten));
gleich('manuell', $s['ausweis'], 'ein vorhandener Ausweis ist „manuell zu prüfen“');
gleich('widerspruechlich', $s['zb1'], 'Dokument in einem offenen Widerspruch ist „widersprüchlich“');
$arten = $da(['zb1']);
$arten['zb1']['unleserlich'] = true;
gleich('unleserlich', $stand(Matrix::werteAus('adressaenderung', 'privat', $arten))['zb1'], 'unleserliches Dokument ist „unleserlich“');
gleich([], Matrix::werteAus('', 'privat', $da(['zb1'])), 'ohne Vorgang keine Unterlagenliste');
// Fahrzeugnachweis = Teil II ODER CoC: Ist eines davon lesbar, ist der Nachweis lesbar.
$arten = $da(['zb2', 'coc']);
$arten['coc']['unleserlich'] = true;
gleich('vorhanden', $stand(Matrix::werteAus('neuzulassung', 'privat', $arten))['fahrzeugnachweis'], 'unleserlich ist eine Unterlage nur, wenn keine der passenden Dokumentarten lesbar vorliegt');
$arten['zb2']['unleserlich'] = true;
gleich('unleserlich', $stand(Matrix::werteAus('neuzulassung', 'privat', $arten))['fahrzeugnachweis'], 'sind alle unleserlich, ist sie es auch');
// „Vorhanden“ heißt zunächst nur: von der KI erkannt. Ob ein Mensch das Dokument gesehen hat, steht daneben.
$arten = $da(['zb1']);
$zeilen = array_column(Matrix::werteAus('adressaenderung', 'privat', $arten), null, 'id');
gleich([false, 'Erkannt – noch nicht bestätigt'], [$zeilen['zb1']['gesehen'], $zeilen['zb1']['stand_name']], 'von der KI erkannt, von niemandem bestätigt');
$arten['zb1']['gesehen'] = true;
$zeilen = array_column(Matrix::werteAus('adressaenderung', 'privat', $arten), null, 'id');
gleich([true, 'Vorhanden'], [$zeilen['zb1']['gesehen'], $zeilen['zb1']['stand_name']], 'von einem Menschen bestätigt');
$arten['ausweis'] = ['vorhanden' => true, 'unleserlich' => false, 'widerspruch' => false, 'nur_erkannt' => true, 'gesehen' => true, 'dateien' => [2]];
gleich('vorhanden', $stand(Matrix::werteAus('adressaenderung', 'privat', $arten))['ausweis'], 'ein am Original geprüfter Ausweis gilt als vorhanden');

abschnitt('Formatprüfung: keine stillen Umdeutungen');
pruefe(!Pruefung::format('kennzeichen', "B-AB 1\u{0662}\u{0663}")['ok'], 'Kennzeichen mit Ziffern aus einer anderen Schrift ist nicht plausibel');
pruefe(!Pruefung::format('kennzeichen', 'ß-AB 12')['ok'], 'aus „ß“ wird kein „SS“ gemacht');
gleich('ß-AB 12', Pruefung::format('kennzeichen', 'ß-AB 12')['wert'], 'der Wert bleibt, wie er gelesen wurde');
pruefe(!Pruefung::format('zb1nummer', "N-S-0-\u{0662}44/23-0000\u{0661}")['ok'], 'Nummer der Teil I mit fremden Ziffern ist nicht plausibel');
pruefe(!Pruefung::format('iban', 'DE99370400440532013014')['ok'], 'IBAN mit Prüfziffer 99 ist unzulässig (auch wenn die Rechnung aufginge)');
gleich('nicht lesbar – verdeckt', Pruefung::format('iban', 'nicht lesbar – verdeckt')['wert'], 'was keine IBAN ist, wird nicht in Viererblöcke zerlegt');
$kurz = Pruefung::format('datum', '15.03.28');
gleich(['15.03.2028', false], [$kurz['wert'], $kurz['ok']], 'zweistelliges Jahr: ausgeschrieben, aber nicht „plausibel“ – das Jahrhundert entscheidet ein Mensch');
pruefe(!Pruefung::format('monat', '9/27')['ok'], 'auch bei Monat/Jahr');
pruefe(Pruefung::format('monat', '09/2027')['ok'], 'vierstellig ist in Ordnung');

abschnitt('KI-Antwort: Ja/Nein-Angaben und Rohform');
$f = Schema::bewerteFeld('sicherheitscode_sichtbar', 'ja', 'sicher', 'gut', 'zb1');
gleich(['ja', 'ja', 'erkannt'], [$f['wert'], $f['wert_ki'], $f['status']], 'ja bleibt ja');
$f = Schema::bewerteFeld('sicherheitscode_sichtbar', 'Code lautet aB3xY9z', 'sicher', 'gut', 'zb1');
gleich(['unklar', 'unklar'], [$f['wert'], $f['wert_ki']], 'schreibt das Modell etwas anderes in eine Ja/Nein-Angabe, bleibt davon nichts – auch nicht als „Wert der KI“');
$geprueft = Schema::pruefeAuswertung(['dokumente' => [[
    'art' => 'zb1', 'seiten' => '1', 'erkennung' => 'unsicher', 'bildqualitaet' => 'eingeschraenkt', 'vollstaendig' => false, 'auffaelligkeiten' => ['unscharf'],
    'felder' => [
        ['name' => 'fin', 'wert' => 'wvwzzz1kz9w004711', 'lesbarkeit' => 'unsicher', 'fundstelle' => 'Feld E'],
        ['name' => 'kennzeichen', 'wert' => '', 'lesbarkeit' => 'unleserlich', 'fundstelle' => 'Feld A'],
    ],
]], 'anweisungsversuch' => true]);
$wieder = Schema::pruefeAuswertung(Schema::rohform($geprueft));
gleich($geprueft, $wieder, 'das gespeicherte Rohergebnis der KI ergibt beim Wiedereinlesen genau dasselbe geprüfte Ergebnis');
gleich('wvwzzz1kz9w004711', Schema::rohform($geprueft)['dokumente'][0]['felder'][0]['wert'], 'gespeichert wird, was die KI geschrieben hat – nicht die bereinigte Fassung');

abschnitt('Widerspruch: geklärt ist genau diese Lage');
$k = \KZP\Assistent\Sachbearbeiter\Akte::widerspruchSchluessel('fin', ['A', 'B'], [1, 2]);
gleich($k, \KZP\Assistent\Sachbearbeiter\Akte::widerspruchSchluessel('fin', ['B', 'A'], [2, 1]), 'die Reihenfolge spielt keine Rolle');
pruefe($k !== \KZP\Assistent\Sachbearbeiter\Akte::widerspruchSchluessel('fin', ['A', 'C'], [1, 2]), 'ändert sich ein Wert, gilt die Klärung nicht mehr');
pruefe($k !== \KZP\Assistent\Sachbearbeiter\Akte::widerspruchSchluessel('fin', ['A', 'B'], [1, 2, 3]), 'kommt ein Dokument mit demselben abweichenden Wert hinzu, auch nicht');
