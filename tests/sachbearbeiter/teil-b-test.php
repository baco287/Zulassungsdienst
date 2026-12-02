<?php
/**
 * Teil B – Ablage: Verschlüsselung, Annahme aus dem Formular, Einsortieren, Bildaufbereitung.
 * Eingebunden von regeln-test.php (kein eigenes exit, keine eigenen require).
 */

declare(strict_types=1);

use KZP\Assistent\Sachbearbeiter\Ablage;
use KZP\Assistent\Sachbearbeiter\Annahme;
use KZP\Assistent\Sachbearbeiter\Bild;
use KZP\Assistent\Sachbearbeiter\Lauf;
use KZP\Assistent\Sachbearbeiter\Leser;
use KZP\Assistent\Sachbearbeiter\Testdaten;
use KZP\Assistent\Sachbearbeiter\Tresor;
use KZP\Assistent\Umgebung;

/** Durchsucht alle Dateien eines Ordners nach einer Zeichenfolge (true = gefunden). */
function ordner_enthaelt(string $ordner, string $nadel): bool
{
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($ordner, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $datei) {
        if ($datei->isFile() && str_contains((string) file_get_contents($datei->getPathname()), $nadel)) {
            return true;
        }
    }
    return false;
}

abschnitt('Tresor');
pruefe(Tresor::bereit(), 'AES-256-GCM steht zur Verfügung');
$geheim = Tresor::verschluessle('Erika Mustermann, WVWZZZ1KZ9W004711');
enthaelt_nicht('Mustermann', $geheim, 'verschlüsselter Inhalt enthält den Klartext nicht');
gleich('Erika Mustermann, WVWZZZ1KZ9W004711', Tresor::entschluessle($geheim), 'entschlüsselt wieder zum Original');
pruefe(Tresor::verschluessle('gleich') !== Tresor::verschluessle('gleich'), 'gleicher Inhalt ergibt jedes Mal andere Daten (eigener Zufallswert)');
$kaputt = $geheim;
$kaputt[strlen($kaputt) - 3] = $kaputt[strlen($kaputt) - 3] === 'A' ? 'B' : 'A';
gleich(null, Tresor::entschluessle($kaputt), 'veränderte Datei wird abgelehnt');
gleich(null, Tresor::entschluessle('irgendwas'), 'fremdes Format wird abgelehnt');
gleich('lokal', Tresor::schluesselQuelle(), 'ohne Deploy-Schlüssel gilt der Schlüssel im Datenordner');
putenv('KZP_AKTEN_SCHLUESSEL=' . str_repeat('ab', 32));
$ordnerMerker = Umgebung::datenOrdner();
// Der Schlüssel wird je Datenordner gemerkt: einmal „wechseln“, damit die Umgebungsvariable gelesen wird.
$r = new ReflectionProperty(Tresor::class, 'schluesselOrdner');
$r->setValue(null, '');
gleich('deploy', Tresor::schluesselQuelle(), 'ein hinterlegter Schlüssel hat Vorrang');
$mitDeploy = Tresor::verschluessle('neu');
gleich('Erika Mustermann, WVWZZZ1KZ9W004711', Tresor::entschluessle($geheim), 'ältere Dateien bleiben lesbar, wenn später ein Schlüssel hinterlegt wird');
putenv('KZP_AKTEN_SCHLUESSEL');
$r->setValue(null, '');
gleich(null, Tresor::entschluessle($mitDeploy), 'ohne den hinterlegten Schlüssel ist dessen Datei nicht lesbar');
pruefe(is_file(Umgebung::datenOrdner() . '/sachbearbeiter/.htaccess'), 'die Ablage trägt eine eigene Sperre');
gleich('0700', substr(sprintf('%o', fileperms(Tresor::ordner())), -4), 'der Ablageordner ist nur für den eigenen Benutzer zugänglich');

abschnitt('Annahme aus dem Formular');
$zb1 = Testdaten::dokument('zb1');
$angaben = [
    'referenz' => 'KZP-20261202-AB12', 'art' => 'auftrag', 'leistung' => 'Ummeldung', 'leistung_slug' => 'ummeldung',
    'kundenart' => 'Privatkunde', 'name' => 'Erika Mustermann', 'email' => 'erika@example.org', 'telefon' => '0170 0000000',
    'plz' => '12345', 'ort' => 'Musterstadt', 'fahrzeug' => 'Musterwagen', 'anmerkung' => "Zeile 1\nZeile 2",
];
$dateien = [['name' => '01-fahrzeugschein.jpg', 'mime' => 'image/jpeg', 'data' => $zb1['data'], 'size' => strlen($zb1['data'])]];
pruefe(!Annahme::eingeschaltet(), 'Auslieferungszustand: Annahme ist aus');
gleich(false, Annahme::uebernimm($angaben, $dateien), 'bei ausgeschalteter Annahme wird nichts übernommen');
gleich([], Annahme::wartende(), 'und nichts abgelegt');
Annahme::schalte(true);
pruefe(Annahme::eingeschaltet(), 'Annahme lässt sich einschalten');
gleich(true, Annahme::uebernimm($angaben, $dateien), 'eingeschaltet: Auftrag wird übernommen');
$wartend = Annahme::wartende();
gleich(1, count($wartend), 'ein Eingang liegt bereit');
$kopf = Annahme::kopf($wartend[0]);
gleich('KZP-20261202-AB12', $kopf['referenz'] ?? '', 'Referenz steht im Kopf');
gleich('privat', $kopf['kundenart'] ?? '', 'Kundenart wird vereinheitlicht');
gleich(hash('sha256', $zb1['data']), $kopf['dateien'][0]['sha256'] ?? '', 'SHA-256 der Datei wird bei der Annahme berechnet');
pruefe(!ordner_enthaelt(Tresor::ordner(), 'Mustermann'), 'im Eingangsordner steht kein Name im Klartext');
pruefe(!ordner_enthaelt(Tresor::ordner(), substr($zb1['data'], 0, 64)), 'und kein Bild im Klartext');
gleich(false, Annahme::uebernimm($angaben, array_fill(0, 13, $dateien[0])), 'mehr als zwölf Dateien werden nicht übernommen');
gleich(false, Annahme::uebernimm(['art' => 'unterlagen', 'referenz' => 'KZP-20261202-AB12'] + $angaben, []), 'Nachreichung ohne Datei wird nicht übernommen');

abschnitt('Einsortieren');
stelle_uhr(mktime(10, 0, 0, 12, 2, 2026));
$auftragId = Ablage::sortiereEin($wartend[0]);
pruefe(is_int($auftragId) && $auftragId > 0, 'Eingang wird einsortiert');
$auftrag = Ablage::auftrag((int) $auftragId);
gleich('ummeldung', $auftrag['vorgang'], 'Vorgang aus der Leistung des Formulars');
gleich('offen', $auftrag['status'], 'Auftrag ist offen');
gleich('nicht_analysiert', $auftrag['lage'], 'und noch nicht analysiert');
pruefe((int) $auftrag['loeschen_ab'] > Umgebung::jetzt() + 20 * 86400, 'Löschfrist ist gesetzt');
$d = Ablage::dateien((int) $auftragId);
gleich(1, count($d), 'eine Datei in der Akte');
gleich('wartet', $d[0]['status'], 'die Datei wartet auf die Verarbeitung');
gleich($zb1['data'], Tresor::lies(Tresor::pfad((int) $auftragId, (int) $d[0]['id'])), 'Original liegt verschlüsselt in der Akte und ist lesbar');
gleich([], Annahme::wartende(), 'der Eingangsordner ist wieder leer');
gleich(null, Ablage::sortiereEin($wartend[0]), 'ein schon einsortierter Eingang lässt sich nicht noch einmal einsortieren');

// Nachgereichte Unterlagen mit derselben Referenz kommen in dieselbe Akte.
$evb = Testdaten::dokument('evb');
Annahme::uebernimm(['art' => 'unterlagen', 'referenz' => 'KZP-20261202-AB12', 'name' => 'Erika Mustermann'], [['name' => '01-evb.jpg', 'mime' => 'image/jpeg', 'data' => $evb['data']]]);
gleich($auftragId, Ablage::sortiereEin(Annahme::wartende()[0]), 'Nachreichung mit bekannter Referenz landet in derselben Akte');
gleich(2, count(Ablage::dateien((int) $auftragId)), 'die Akte hat jetzt zwei Dateien');
// Eine selbst getippte „Referenz“ wird nie als Schlüssel benutzt.
Annahme::uebernimm(['art' => 'unterlagen', 'referenz' => 'meine Nummer vom Telefon', 'name' => 'Max Beispiel'], [['name' => '01-x.jpg', 'mime' => 'image/jpeg', 'data' => $evb['data']]]);
$fremdId = Ablage::sortiereEin(Annahme::wartende()[0]);
pruefe($fremdId !== $auftragId, 'Nachreichung ohne gültige Referenz wird eine eigene Akte');
$fremd = Ablage::auftrag((int) $fremdId);
pruefe(str_starts_with((string) $fremd['referenz'], 'OHNE-'), 'sie bekommt eine eigene Kennung');
gleich('', $fremd['vorgang'], 'ihr Vorgang ist offen');
Ablage::loescheAuftrag((int) $fremdId, 'test', 'Test');
Ablage::loescheAuftrag((int) $auftragId, 'test', 'Test');
gleich(null, Ablage::auftrag((int) $auftragId), 'Auftrag lässt sich vollständig löschen');
pruefe(!is_dir(Tresor::ordner() . '/akten/' . $auftragId), 'mit ihm verschwinden die Dateien');
Annahme::schalte(false);

abschnitt('Bildaufbereitung');
$f = Bild::faehigkeiten();
pruefe($f['gd'], 'GD ist vorhanden');
$gross = imagecreatetruecolor(3000, 2000);
imagefill($gross, 0, 0, 0xFFFFFF);
imagefilledrectangle($gross, 100, 100, 2900, 300, 0x003399);
ob_start();
imagepng($gross);
$png = (string) ob_get_clean();
$arbeit = Bild::arbeitsbild($png, 'image/png');
pruefe($arbeit !== null, 'aus einem PNG entsteht ein Arbeitsbild');
gleich([2000, 1333], [$arbeit['breite'], $arbeit['hoehe']], 'lange Kante 2000 Pixel, Seitenverhältnis bleibt');
gleich('image/jpeg', Lauf::inhaltstyp($arbeit['daten'], ''), 'das Arbeitsbild ist ein JPEG');
$klein = Bild::verkleinere($arbeit['daten'], Bild::VORFILTER_KANTE);
gleich(256, $klein['breite'], 'Kleinbild für den Vorfilter hat 256 Pixel');
gleich(null, Bild::arbeitsbild('kein Bild', 'image/jpeg'), 'Unlesbares ergibt kein Arbeitsbild');
gleich('', Bild::$grund, 'ohne besonderen Grund (nicht lesbar)');
// Ein Bild, das laut Kopf 100 Megapixel hat: wird gar nicht erst entpackt.
$riesig = "\x89PNG\r\n\x1a\n" . pack('N', 13) . 'IHDR' . pack('NN', 10000, 10000) . "\x08\x02\x00\x00\x00" . pack('N', 0);
gleich(null, Bild::arbeitsbild($riesig, 'image/png'), 'ein übergroßes Bild ergibt kein Arbeitsbild');
gleich('zu_gross', Bild::$grund, 'mit dem Grund „zu groß“ – es geht in die Prüfung von Hand, statt den Lauf abzubrechen');
pruefe(Bild::arbeitsbild($png, 'image/png') !== null && Bild::$grund === '', 'das nächste gewöhnliche Bild gelingt wieder');
pruefe(Bild::hoechstensMegapixel() >= 12, 'der Arbeitsspeicher reicht für gewöhnliche Handyfotos (mindestens 12 Megapixel)');
gleich(72 * 48, Bild::tokens(2000, 1333), 'Token-Schätzung nach der Formel der Dokumentation');
gleich(4784, Bild::tokens(8000, 8000), 'Token-Schätzung ist gedeckelt');
gleich('application/pdf', Lauf::inhaltstyp("%PDF-1.7\n...", 'image/jpeg'), 'der Inhalt entscheidet über den Typ, nicht die Angabe');
gleich('image/heic', Lauf::inhaltstyp("\0\0\0\x18ftypheic\0\0\0\0", ''), 'HEIC wird an der Kennung erkannt');
gleich('application/octet-stream', Lauf::inhaltstyp('<html><script>alert(1)</script></html>', 'image/jpeg'), 'HTML wird nie als Bild behandelt');
gleich(2, Leser::pdfSeiten("%PDF-1.4\n1 0 obj << /Type /Pages /Count 2 >>\n2 0 obj << /Type /Page >>\n3 0 obj << /Type /Page >>"), 'Seiten einer PDF werden gezählt');
gleich(-1, Leser::pdfSeiten("%PDF-1.4\ntrailer << /Encrypt 5 0 R >>"), 'verschlüsselte PDF wird erkannt');
gleich(0, Leser::pdfSeiten('keine PDF'), 'keine PDF');

abschnitt('Anbindung des Bestellformulars (api/auftrag.php)');
// auftrag.php lässt sich nicht einbinden (es beantwortet sofort eine Anfrage). Geprüft wird deshalb
// die Funktion selbst: ihr Quelltext wird herausgelöst und mit dem echten Pfad zum Assistenten geladen.
$quelltext = (string) file_get_contents(dirname(__DIR__, 2) . '/public/api/auftrag.php');
pruefe(preg_match('/\nfunction sachbearbeiterAnnahme\(.*?\n}\n/s', $quelltext, $treffer) === 1, 'auftrag.php enthält die Funktion sachbearbeiterAnnahme');
$aufruf = strpos($quelltext, 'sachbearbeiterAnnahme($ref, $kind, $f, $message, $files);');
$zustellung = strpos($quelltext, 'if (!$sent) {');
$antwort = strrpos($quelltext, "respond(['ok' => true, 'reference' => \$ref]);");
pruefe($aufruf !== false && $zustellung !== false && $antwort !== false && $zustellung < $aufruf && $aufruf < $antwort, 'sie wird erst nach geprüfter Zustellung und vor der Antwort aufgerufen');
eval(str_replace('dirname(__DIR__)', var_export(dirname(__DIR__, 2) . '/public', true), $treffer[0]));
$f = ['service' => 'Halterwechsel / Umschreibung', 'audience' => 'Autohaus / Gewerbe', 'name' => 'Erika Mustermann', 'email' => 'erika@example.org',
    'phone' => '0170 0000000', 'zip' => '12345', 'city' => 'Musterstadt', 'vehicle' => 'Musterwagen', 'reference' => ''];
$upload = [['name' => '01-schein.jpg', 'mime' => 'image/jpeg', 'data' => $zb1['data'], 'size' => strlen($zb1['data'])]];
ob_start();
sachbearbeiterAnnahme('KZP-20261202-ZZ99', 'auftrag', $f, 'Bitte mit Wunschkennzeichen.', $upload);
$ausgabe = (string) ob_get_clean();
gleich('', $ausgabe, 'die Funktion gibt nichts aus');
gleich([], Annahme::wartende(), 'bei ausgeschalteter Annahme legt das Formular nichts ab (bisheriges Verhalten)');
Annahme::schalte(true);
$_POST['analyse_service'] = 'halterwechsel';
sachbearbeiterAnnahme('KZP-20261202-ZZ99', 'auftrag', $f, 'Bitte mit Wunschkennzeichen.', $upload);
unset($_POST['analyse_service']);
$wartend = Annahme::wartende();
gleich(1, count($wartend), 'bei eingeschalteter Annahme liegt der Auftrag im Eingang');
$kopf = Annahme::kopf($wartend[0]);
gleich(['KZP-20261202-ZZ99', 'auftrag', 'halterwechsel', 'gewerbe', 'Erika Mustermann', '12345', 'Bitte mit Wunschkennzeichen.', 1],
    [$kopf['referenz'], $kopf['art'], $kopf['leistung_slug'], $kopf['kundenart'], $kopf['name'], $kopf['plz'], $kopf['anmerkung'], count($kopf['dateien'])],
    'die Angaben des Formulars kommen vollständig und richtig zugeordnet an');
// Auch mit unbrauchbaren Eingaben darf die Funktion nie werfen oder etwas ausgeben.
ob_start();
sachbearbeiterAnnahme("KZP-\0kaputt", 'unterlagen', ['service' => '', 'audience' => '', 'name' => str_repeat('x', 5000), 'email' => '', 'phone' => '', 'zip' => '', 'city' => '', 'vehicle' => '', 'reference' => ''], "\xff\xfe", [['name' => '../../etc/passwd', 'mime' => 'x', 'data' => 'abc', 'size' => 3]]);
gleich('', (string) ob_get_clean(), 'unbrauchbare Eingaben: keine Ausgabe, kein Abbruch');
$alle = Annahme::wartende();
gleich(2, count($alle), 'auch dieser Eingang wurde angenommen');
// Beide Eingänge tragen dieselbe (gestellte) Uhrzeit im Namen – den neuen an seiner Referenz erkennen.
$koepfe = array_values(array_filter(array_map([Annahme::class, 'kopf'], $alle), static fn (?array $k): bool => $k !== null && $k['referenz'] !== 'KZP-20261202-ZZ99'));
$kopf = $koepfe[0] ?? ['referenz' => '', 'dateien' => [['name' => '']], 'name' => ''];
pruefe(str_starts_with((string) $kopf['referenz'], 'OHNE-'), 'eine unbrauchbare Referenz wird nie als Schlüssel benutzt');
gleich('etc-passwd', $kopf['dateien'][0]['name'], 'ein Dateiname mit Pfad wird entschärft');
gleich(200, mb_strlen((string) $kopf['name']), 'überlange Angaben werden gekürzt');
foreach ($alle as $eingang) {
    Annahme::entferne($eingang);
}
Annahme::schalte(false);
