<?php
/**
 * Teil D – Admin-Bereich: Listen, Akte, Bestätigen und Korrigieren mit Protokoll, Widersprüche klären,
 * Abschluss nur ohne Hindernisse (jede Pflichtunterlage und Kernangabe von einem Menschen bestätigt),
 * Handarbeit an wartenden Dateien, Löschen, Einstellungen, Testauftrag.
 * Eingebunden von regeln-test.php (kein eigenes exit, keine eigenen require).
 */

declare(strict_types=1);

use KZP\Assistent\Sachbearbeiter\Ablage;
use KZP\Assistent\Sachbearbeiter\Akte;
use KZP\Assistent\Sachbearbeiter\Annahme;
use KZP\Assistent\Sachbearbeiter\Kosten;
use KZP\Assistent\Sachbearbeiter\Lauf;
use KZP\Assistent\Sachbearbeiter\Testdaten;
use KZP\Assistent\Sachbearbeiter\Tresor;
use KZP\Assistent\Sachbearbeiter\Verwaltung;

/** Führt eine Aktion wie die Oberfläche aus (mit Namen der bearbeitenden Person). */
function aktion(array $eingabe, string $bearbeiter = 'Testerin'): array
{
    return Verwaltung::fuehreAus($eingabe + ['bearbeiter' => $bearbeiter], 'admin')['daten'];
}

function feld_von(int $auftragId, string $art, string $name): ?array
{
    $stmt = Ablage::db()->prepare('SELECT f.* FROM sb_feld f JOIN sb_dokument d ON d.id = f.dokument_id WHERE f.auftrag_id = ? AND d.art = ? AND f.name = ?');
    $stmt->execute([$auftragId, $art, $name]);
    $zeile = $stmt->fetch();
    return is_array($zeile) ? $zeile : null;
}

function dokument_von(int $auftragId, string $art): array
{
    return array_values(array_filter(Ablage::dokumente($auftragId), static fn (array $d): bool => $d['art'] === $art))[0];
}

/** Bestätigt alle offenen Kernangaben mit Wert, wie die Oberfläche es tut (mit dem gesehenen Wert; „trotzdem“ bei ungewöhnlichem Format). */
function bestaetige_kernangaben(int $auftragId): void
{
    foreach (Ablage::felder($auftragId) as $f) {
        if (!\KZP\Assistent\Sachbearbeiter\Katalog::feldKritisch((string) $f['name']) || in_array($f['status'], ['bestaetigt', 'korrigiert'], true) || (string) $f['wert'] === '') {
            continue;
        }
        $r = aktion(['aktion' => 'feld_bestaetigen', 'feld_id' => (int) $f['id'], 'wert' => (string) $f['wert']]);
        if (!$r['ok'] && !empty($r['bestaetigen'])) {
            $r = aktion(['aktion' => 'feld_bestaetigen', 'feld_id' => (int) $f['id'], 'wert' => (string) $f['wert'], 'trotzdem' => true]);
        }
        if (!$r['ok']) {
            pruefe(false, 'Kernangabe ' . $f['name'] . ' lässt sich bestätigen');
        }
    }
}

abschnitt('Admin: Auftrag vorbereiten');
stelle_uhr(mktime(10, 0, 0, 12, 3, 2026));
KiErsatz::an();
Ablage::setze('sb_ki_aktiv', '1', 'test');
$soll = test_auftrag('KZP-20261203-KKK1', 'ummeldung', [
    ['zb1', ['kennzeichen' => 'MU-KK 11', 'fin' => 'WVWZZZ1KZ9W005555']],
    ['zb2', ['kennzeichen' => 'MU-KK 11', 'fin' => 'WVWZZZ1KZ9W005556', 'zb2_nummer' => 'KM482913']],
    ['vollmacht', ['kennzeichen' => 'MU-KK 11', 'fin' => 'WVWZZZ1KZ9W005555'], ['unterschrift' => true]],
    ['ausweis'],
], 'Erika Mustermann');
KiErsatz::$vorfilter = ['kein_ausweis', 'kein_ausweis', 'kein_ausweis', 'ausweis'];
KiErsatz::$auswertung = [
    KiErsatz::antwort('zb1', $soll[0]['soll']),
    KiErsatz::antwort('zb2', $soll[1]['soll']),
    KiErsatz::antwort('vollmacht', $soll[2]['soll']),
];
Lauf::starte('test');
$id = auftrag_id('KZP-20261203-KKK1');
gleich('widerspruch', Ablage::auftrag($id)['lage'], 'Ausgangslage: Widerspruch (FIN weicht ab)');

abschnitt('Admin: Listen und Akte');
$start = Verwaltung::start('admin');
gleich(1, $start['zaehler']['offen'], 'ein offener Auftrag');
gleich(1, $start['zaehler']['neu'], 'er ist neu (noch nicht geöffnet)');
gleich(1, $start['zaehler']['widerspruch'], 'er steht in der Liste „Mit Widerspruch“');
gleich(0, $start['zaehler']['vorgeprueft'], 'nicht unter „Vorgeprüft“');
pruefe(preg_match('/^[a-f0-9]{64}$/', $start['csrf']) === 1, 'Start liefert das Token für schreibende Aufrufe');
pruefe(!$start['annahme'], 'die Annahme ist aus');
$liste = Verwaltung::liste('widerspruch', 1);
gleich('KZP-20261203-KKK1', $liste['eintraege'][0]['referenz'], 'die Liste zeigt den Auftrag');
gleich(0, Verwaltung::liste('abgeschlossen', 1)['gesamt'], 'nichts abgeschlossen');
$akte = Verwaltung::akte($id, 'admin:Testerin');
gleich('Ummeldung', $akte['auftrag']['vorgang_name'], 'die Akte nennt den Vorgang');
gleich(4, count($akte['dateien']), 'vier Dateien');
gleich('bild', $akte['dateien'][0]['ansicht'], 'Bilder sind ansehbar');
pruefe($akte['schritte'] !== [], 'die Akte empfiehlt nächste Schritte');
pruefe($akte['hindernisse'] !== [], 'und nennt, was dem Abschluss entgegensteht');
gleich(0, Verwaltung::start('admin')['zaehler']['neu'], 'nach dem Öffnen ist der Auftrag nicht mehr „neu“');
$zugriffe = (int) Ablage::db()->query("SELECT COUNT(*) FROM sb_protokoll WHERE art = 'akte_geoeffnet'")->fetchColumn();
gleich(1, $zugriffe, 'das Öffnen der Akte ist vermerkt');
Verwaltung::akte($id, 'admin:Testerin');
gleich(1, (int) Ablage::db()->query("SELECT COUNT(*) FROM sb_protokoll WHERE art = 'akte_geoeffnet'")->fetchColumn(), 'in derselben Stunde nur einmal je Person');
$bild = Verwaltung::dokument((int) $akte['dateien'][0]['id'], 'bild', 'admin:Testerin');
gleich('image/jpeg', $bild['mime'] ?? '', 'die Ansicht eines Dokuments ist ein JPEG');
$original = Verwaltung::dokument((int) $akte['dateien'][0]['id'], 'original', 'admin:Testerin');
gleich(false, $original['inline'] ?? null, 'Originalbilder werden zum Herunterladen angeboten, nicht im Browser ausgeführt');
gleich(null, Verwaltung::dokument(999999, 'bild', 'admin:Testerin'), 'unbekannte Datei: nichts');
pruefe((int) Ablage::db()->query("SELECT COUNT(*) FROM sb_protokoll WHERE art = 'dokument_angesehen'")->fetchColumn() === 2, 'das Ansehen von Dokumenten ist vermerkt');

abschnitt('Admin: Bestätigen und Korrigieren');
$finZb1 = feld_von($id, 'zb1', 'fin');
$ohneNamen = Verwaltung::fuehreAus(['aktion' => 'feld_bestaetigen', 'feld_id' => (int) $finZb1['id'], 'wert' => (string) $finZb1['wert']], 'admin')['daten'];
gleich(false, $ohneNamen['ok'], 'ohne Namen der bearbeitenden Person geht nichts');
gleich('erkannt', feld_von($id, 'zb1', 'fin')['status'], 'und es wurde nichts geändert');
$r = aktion(['aktion' => 'feld_bestaetigen', 'feld_id' => (int) $finZb1['id'], 'wert' => 'WVWZZZ1KZ9W00XXXX']);
gleich(false, $r['ok'], 'bestätigt wird nur, was die Person gesehen hat: Steht inzwischen etwas anderes da, wird abgelehnt');
gleich('erkannt', feld_von($id, 'zb1', 'fin')['status'], 'und nichts bestätigt');
$r = aktion(['aktion' => 'feld_bestaetigen', 'feld_id' => (int) $finZb1['id']]);
gleich(false, $r['ok'], 'ohne den gesehenen Wert wird nichts bestätigt');
$r = aktion(['aktion' => 'feld_bestaetigen', 'feld_id' => (int) $finZb1['id'], 'wert' => (string) $finZb1['wert']]);
gleich(true, $r['ok'], 'Angabe lässt sich bestätigen');
$nach = feld_von($id, 'zb1', 'fin');
gleich('bestaetigt', $nach['status'], 'Stand „bestätigt“');
gleich('admin:Testerin', $nach['geprueft_von'], 'mit Namen der Person');
// Korrektur: die FIN der Teil II wurde falsch gelesen.
$dokZb2 = dokument_von($id, 'zb2');
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokZb2['id'], 'name' => 'fin', 'wert' => 'WVWZZZ1KZ9W00555']);
gleich(true, $r['bestaetigen'] ?? false, 'unplausibler Wert: Rückfrage statt stillem Speichern');
gleich('WVWZZZ1KZ9W005556', feld_von($id, 'zb2', 'fin')['wert'], 'der Wert ist noch der alte');
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokZb2['id'], 'name' => 'fin', 'wert' => 'wvwzzz1kz9w005555']);
gleich(true, $r['ok'], 'plausibler Wert wird gespeichert');
$nach = feld_von($id, 'zb2', 'fin');
gleich('WVWZZZ1KZ9W005555', $nach['wert'], 'in einheitlicher Schreibweise');
gleich('korrigiert', $nach['status'], 'Stand „korrigiert“');
gleich('WVWZZZ1KZ9W005556', $nach['wert_ki'], 'der Wert der KI bleibt erhalten');
$stmt = Ablage::db()->prepare("SELECT * FROM sb_protokoll WHERE auftrag_id = ? AND art = 'feld_korrigiert'");
$stmt->execute([$id]);
$p = $stmt->fetch();
gleich(['WVWZZZ1KZ9W005556', 'WVWZZZ1KZ9W005555', 'fin', 'admin:Testerin'], [$p['alt'], $p['neu'], $p['feld'], $p['nutzer']], 'die Korrektur steht mit altem und neuem Wert im Protokoll');
gleich('vorgeprueft', Ablage::auftrag($id)['lage'], 'nach der Korrektur ist der Widerspruch weg; bei der Ummeldung fehlt nichts Erforderliches mehr');
// Angabe von Hand ergänzen und wieder entfernen.
$dokVollmacht = dokument_von($id, 'vollmacht');
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokVollmacht['id'], 'name' => 'iban', 'wert' => 'DE89370400440532013000']);
gleich(false, $r['ok'], 'eine IBAN lässt sich nicht an eine Vollmacht hängen');
// Eine von der KI gelesene Angabe leeren: Die Zeile bleibt, mit dem Wert der KI – als „steht nicht auf dem Dokument“.
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokVollmacht['id'], 'name' => 'geburtsdatum', 'wert' => '']);
$geleert = feld_von($id, 'vollmacht', 'geburtsdatum');
gleich(['', 'korrigiert', '12.08.1984'], [$geleert['wert'], $geleert['status'], $geleert['wert_ki']], 'leerer Wert: Angabe gilt als „steht nicht drauf“, der Wert der KI bleibt erhalten');
gleich(1, (int) Ablage::wert("SELECT COUNT(*) FROM sb_protokoll WHERE auftrag_id = ? AND art = 'feld_geleert' AND alt = '12.08.1984'", [$id]), 'mit dem alten Wert im Protokoll');
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokVollmacht['id'], 'name' => 'geburtsdatum', 'wert' => '12.8.84']);
gleich(true, $r['bestaetigen'] ?? false, 'zweistelliges Jahr: Rückfrage (welches Jahrhundert?)');
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokVollmacht['id'], 'name' => 'geburtsdatum', 'wert' => '12.8.1984']);
gleich('12.08.1984', feld_von($id, 'vollmacht', 'geburtsdatum')['wert'], 'Angabe wieder eingetragen');
gleich('bestaetigt', feld_von($id, 'vollmacht', 'geburtsdatum')['status'], 'derselbe Wert, den die KI gelesen hatte: gilt als bestätigt');
// Eine Angabe ganz von Hand: kein KI-Wert; Leeren entfernt sie wieder – mit Protokoll.
$dateiVollmacht = (int) $dokVollmacht['datei_id'];
aktion(['aktion' => 'dokument_anlegen', 'datei_id' => $dateiVollmacht, 'art' => 'gewerbe']);
$dokGewerbe = dokument_von($id, 'gewerbe');
aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokGewerbe['id'], 'name' => 'firma', 'wert' => 'Muster Autohaus GmbH']);
gleich(['Muster Autohaus GmbH', '', 'korrigiert'], [feld_von($id, 'gewerbe', 'firma')['wert'], feld_von($id, 'gewerbe', 'firma')['wert_ki'], feld_von($id, 'gewerbe', 'firma')['status']], 'von Hand eingetragen: kein KI-Wert, Stand „korrigiert“');
aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokGewerbe['id'], 'name' => 'firma', 'wert' => '']);
gleich(null, feld_von($id, 'gewerbe', 'firma'), 'eine von Hand eingetragene Angabe lässt sich wieder entfernen');
gleich(1, (int) Ablage::wert("SELECT COUNT(*) FROM sb_protokoll WHERE auftrag_id = ? AND art = 'feld_entfernt' AND alt = 'Muster Autohaus GmbH'", [$id]), 'ihr Wert steht danach im Protokoll');
aktion(['aktion' => 'dokument_entfernen', 'dokument_id' => (int) $dokGewerbe['id']]);

abschnitt('Admin: Dokumentart, Unterlagen, Widersprüche');
$dateiAusweis = array_values(array_filter(Ablage::dateien($id), static fn (array $d): bool => $d['status_grund'] === 'ausweis'))[0];
$r = aktion(['aktion' => 'neu_auswerten', 'datei_id' => (int) $dateiAusweis['id']]);
gleich(false, $r['ok'], 'ein Ausweis lässt sich auch auf Knopfdruck nicht an die KI geben');
// Halter in den Papieren passt nicht zum Auftraggeber → Widerspruch, den ein Mensch klären kann.
Ablage::db()->prepare("UPDATE sb_auftrag SET name = 'Max Beispiel' WHERE id = ?")->execute([$id]);
$b = Akte::bewerte($id);
$halter = array_values(array_filter($b['widersprueche'], static fn (array $w): bool => $w['feld'] === 'halter_name'));
gleich(2, count($halter), 'Ummeldung: Halter in Teil I und Teil II passt nicht zum Auftraggeber');
gleich('widerspruch', $b['lage'], 'Lage „Widerspruch“');
$r = aktion(['aktion' => 'widerspruch_klaeren', 'auftrag_id' => $id, 'schluessel' => $halter[0]['schluessel'], 'notiz' => '']);
gleich(false, $r['ok'], 'Klären ohne Begründung geht nicht');
foreach ($halter as $w) {
    aktion(['aktion' => 'widerspruch_klaeren', 'auftrag_id' => $id, 'schluessel' => $w['schluessel'], 'notiz' => 'Ehemann bestellt für die Halterin, telefonisch geklärt']);
}
$b = Akte::bewerte($id);
gleich(0, count(array_filter($b['widersprueche'], static fn (array $w): bool => $w['geklaert'] === null)), 'beide Widersprüche sind geklärt');
gleich(2, count($b['widersprueche']), 'sie bleiben mit Begründung in der Akte sichtbar');
$r = aktion(['aktion' => 'widerspruch_klaeren', 'auftrag_id' => $id, 'schluessel' => 'fin:erfunden', 'notiz' => 'egal']);
gleich(false, $r['ok'], 'einen Widerspruch, den es nicht gibt, kann man nicht klären');
// Abschluss: noch nicht möglich.
$r = aktion(['aktion' => 'abschliessen', 'auftrag_id' => $id]);
gleich(false, $r['ok'], 'Abschluss wird abgelehnt, solange etwas offen ist');
pruefe(count($r['hindernisse'] ?? []) >= 1, 'mit den Gründen');
gleich('offen', Ablage::auftrag($id)['status'], 'der Auftrag bleibt offen');
// Ummeldung: Ausweis liegt vor (manuell), Vollmacht vorhanden; nichts „fehlt“ mehr? Kernangaben bestätigen.
$b = Akte::bewerte($id);
gleich([], array_column(array_filter($b['unterlagen'], static fn (array $u): bool => $u['stand'] === 'fehlend'), 'id'), 'Ummeldung mit Teil I, Ausweis und Vollmacht: keine erforderliche Unterlage fehlt');
gleich('manuell', array_column($b['unterlagen'], 'stand', 'id')['sepa'], 'das SEPA-Mandat ist behördenabhängig – „manuell zu prüfen“, nicht „fehlt“');
$r = aktion(['aktion' => 'unterlage_liegt_vor', 'auftrag_id' => $id, 'unterlage_id' => 'sepa', 'notiz' => 'per WhatsApp am 03.12. erhalten']);
gleich(true, $r['ok'], 'eine Unterlage lässt sich von Hand als vorhanden bestätigen');
gleich('vorhanden', array_column(Akte::bewerte($id)['unterlagen'], 'stand', 'id')['sepa'], 'sie gilt dann als vorhanden');
$r = aktion(['aktion' => 'unterlage_liegt_vor', 'auftrag_id' => $id, 'unterlage_id' => 'gibtesnicht', 'notiz' => 'egal egal']);
gleich(false, $r['ok'], 'nur Unterlagen des Vorgangs');
// Kernangaben bestätigen (mit Rückfrage, wo das Format ungewöhnlich ist).
bestaetige_kernangaben($id);
$b = Akte::bewerte($id);
gleich(0, $b['zahlen']['kritisch_offen'], 'alle Kernangaben sind bestätigt');
// Die KI hat einen Ausweis „erkannt“ – das allein genügt nicht: Ein Mensch muss ihn am Original geprüft haben.
gleich('manuell', array_column($b['unterlagen'], 'stand', 'id')['ausweis'], 'der Ausweis ist „manuell zu prüfen“, nicht „vorhanden“');
$h = Akte::hindernisse($b);
gleich(1, count($h), 'dem Abschluss steht noch genau eines entgegen');
enthaelt('am Original zu prüfen', $h[0], 'der Ausweis ist noch nicht am Original geprüft');
$r = aktion(['aktion' => 'abschliessen', 'auftrag_id' => $id]);
gleich(false, $r['ok'], 'ohne geprüften Ausweis lässt sich nicht abschließen – auch wenn alle Kernangaben bestätigt sind');
$dokAusweis = dokument_von($id, 'ausweis');
$r = aktion(['aktion' => 'dokument_bestaetigen', 'dokument_id' => (int) $dokAusweis['id'], 'art' => 'zb1']);
gleich(false, $r['ok'], 'bestätigt wird nur die Dokumentart, die die Person gesehen hat');
$r = aktion(['aktion' => 'dokument_bestaetigen', 'dokument_id' => (int) $dokAusweis['id'], 'art' => 'ausweis']);
gleich(true, $r['ok'], 'der Ausweis lässt sich als „am Original geprüft“ vermerken');
gleich(['mensch', 'admin:Testerin'], [dokument_von($id, 'ausweis')['art_quelle'], dokument_von($id, 'ausweis')['geaendert_von']], 'mit Namen der Person');
$b = Akte::bewerte($id);
gleich('vorhanden', array_column($b['unterlagen'], 'stand', 'id')['ausweis'], 'danach gilt er als vorhanden');
gleich([], Akte::hindernisse($b), 'jetzt steht dem Abschluss nichts mehr entgegen');
gleich('vorgeprueft', $b['lage'], 'Lage „vorgeprüft“');

abschnitt('Admin: Abschluss');
$vorher = (int) Ablage::auftrag($id)['loeschen_ab'];
$r = aktion(['aktion' => 'abschliessen', 'auftrag_id' => $id]);
gleich(true, $r['ok'], 'die Vorprüfung lässt sich abschließen');
$a = Ablage::auftrag($id);
gleich('abgeschlossen', $a['status'], 'Stand „abgeschlossen“');
gleich('admin:Testerin', $a['abgeschlossen_von'], 'mit Namen');
pruefe((int) $a['loeschen_ab'] < $vorher, 'die Löschfrist verkürzt sich nach dem Abschluss');
$verkuerzt = (int) $a['loeschen_ab'];
gleich(1, Verwaltung::liste('abgeschlossen', 1)['gesamt'], 'der Auftrag steht unter „Abgeschlossen“');
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokZb2['id'], 'name' => 'fin', 'wert' => 'WVWZZZ1KZ9W000000']);
gleich(false, $r['ok'], 'nach dem Abschluss lässt sich nichts mehr ändern');
$r = aktion(['aktion' => 'wieder_oeffnen', 'auftrag_id' => $id]);
gleich('offen', Ablage::auftrag($id)['status'], 'wieder öffnen geht');
gleich($vorher, (int) Ablage::auftrag($id)['loeschen_ab'], 'mit der üblichen Löschfrist ab Eingang');
gleich(false, aktion(['aktion' => 'wieder_oeffnen', 'auftrag_id' => $id])['ok'], 'ein offener Auftrag lässt sich nicht „wieder öffnen“');
// Neue Unterlagen zu einem abgeschlossenen Auftrag öffnen ihn von selbst wieder.
gleich(true, aktion(['aktion' => 'abschliessen', 'auftrag_id' => $id])['ok'], 'erneut abgeschlossen');
gleich($verkuerzt, (int) Ablage::auftrag($id)['loeschen_ab'], 'die Frist ist wieder verkürzt');
$evb = Testdaten::dokument('evb', ['evb_nummer' => 'B8L3N0Y']);
Annahme::uebernimm(['art' => 'unterlagen', 'referenz' => 'KZP-20261203-KKK1', 'name' => 'Fremder Name'], [['name' => '01-muster-evb.jpg', 'mime' => 'image/jpeg', 'data' => $evb['data']]], true);
KiErsatz::$auswertung = [KiErsatz::antwort('evb', $evb['soll'])];
Lauf::starte('test');
gleich('offen', Ablage::auftrag($id)['status'], 'nachgereichte Unterlagen öffnen die Prüfung wieder');
gleich($vorher, (int) Ablage::auftrag($id)['loeschen_ab'], 'und setzen die Löschfrist zurück – sonst würde die Akte mitten in der Bearbeitung gelöscht');
gleich(1, (int) Ablage::wert("SELECT COUNT(*) FROM sb_protokoll WHERE auftrag_id = ? AND art = 'wieder_geoeffnet' AND nutzer = 'system'", [$id]), 'das Wiederöffnen steht im Protokoll');
pruefe(Ablage::fristNachOeffnen(1000000, 1000000 + 200 * 86400) <= 1000000 + 200 * 86400 + 3600, 'länger als die Höchstdauer nach dem Eingang bleibt keine Akte liegen');
$akte = Akte::zeige($id);
gleich(true, $akte['eingaenge'][1]['abweichender_name'], 'ein abweichender Name in der Nachreichung wird angezeigt');
$dokZb1 = dokument_von($id, 'zb1');
$halterVorher = (string) feld_von($id, 'zb1', 'halter_name')['wert'];
$r = aktion(['aktion' => 'dokumentart', 'dokument_id' => (int) $dokZb1['id'], 'art' => 'hu']);
gleich('hu', dokument_von($id, 'hu')['art'], 'Dokumentart lässt sich von Hand ändern');
gleich(null, feld_von($id, 'hu', 'halter_name'), 'Angaben, die es bei der neuen Art nicht gibt, entfallen');
gleich(1, (int) Ablage::wert("SELECT COUNT(*) FROM sb_protokoll WHERE auftrag_id = ? AND art = 'feld_entfernt' AND feld = 'halter_name' AND alt = ?", [$id, $halterVorher]), 'jede entfallene Angabe steht mit ihrem Wert im Protokoll');
pruefe(feld_von($id, 'hu', 'fin') !== null, 'gemeinsame Angaben bleiben');
// Teil II → Teil I: Die Nummer wird nach den Regeln der neuen Art neu bewertet.
$dokZb2 = dokument_von($id, 'zb2');
Ablage::db()->prepare("UPDATE sb_feld SET status = 'erkannt' WHERE dokument_id = ? AND name = 'dokumentnummer'")->execute([(int) $dokZb2['id']]);
aktion(['aktion' => 'dokumentart', 'dokument_id' => (int) $dokZb2['id'], 'art' => 'zb1']);
$nummer = feld_von($id, 'zb1', 'dokumentnummer');
gleich([0, 'unsicher'], [(int) $nummer['format_ok'], $nummer['status']], 'nach dem Wechsel der Dokumentart gilt die Formatregel der neuen Art (Nummer der Teil II passt nicht zur Teil I)');
pruefe((string) $nummer['format_hinweis'] !== '', 'mit Hinweis');
// Ein Dokument entfernen: Seine Angaben stehen danach im Protokoll.
$vorEntfernen = (int) Ablage::wert("SELECT COUNT(*) FROM sb_protokoll WHERE auftrag_id = ? AND art = 'feld_entfernt'", [$id]);
$dokEvb = dokument_von($id, 'evb');
aktion(['aktion' => 'dokument_entfernen', 'dokument_id' => (int) $dokEvb['id']]);
pruefe((int) Ablage::wert("SELECT COUNT(*) FROM sb_protokoll WHERE auftrag_id = ? AND art = 'feld_entfernt'", [$id]) > $vorEntfernen, 'entfernt man ein Dokument, stehen seine Angaben im Protokoll');
gleich(1, (int) Ablage::wert("SELECT COUNT(*) FROM sb_protokoll WHERE auftrag_id = ? AND art = 'feld_entfernt' AND feld = 'evb_nummer' AND alt = 'B8L3N0Y'", [$id]), 'auch die eVB-Nummer');
// Der Vorgang lässt sich ändern – mit altem und neuem Wert im Protokoll.
aktion(['aktion' => 'vorgang', 'auftrag_id' => $id, 'vorgang' => 'halterwechsel']);
$p = Ablage::eine("SELECT alt, neu FROM sb_protokoll WHERE auftrag_id = ? AND art = 'vorgang' ORDER BY id DESC LIMIT 1", [$id]);
gleich(['Ummeldung', \KZP\Assistent\Sachbearbeiter\Matrix::vorgaenge()['halterwechsel']], [$p['alt'], $p['neu']], 'ein geänderter Vorgang steht mit altem und neuem Wert im Protokoll');

abschnitt('Admin: Abschluss nur mit menschlicher Bestätigung');
// Adressänderung: Teil I (FIN unleserlich), Vollmacht ohne Kernangaben, Ausweis.
$sollL = test_auftrag('KZP-20261203-LLL2', 'adressaenderung', [
    ['zb1', ['kennzeichen' => 'MU-LL 22', 'fin' => 'WVWZZZ1KZ9W007777']],
    ['vollmacht', ['kennzeichen' => 'MU-LL 22', 'fin' => 'WVWZZZ1KZ9W007777'], ['unterschrift' => true]],
    ['ausweis'],
], 'Erika Mustermann');
KiErsatz::$vorfilter = ['kein_ausweis', 'kein_ausweis', 'ausweis'];
KiErsatz::$auswertung = [
    KiErsatz::antwort('zb1', ['fin' => ''] + $sollL[0]['soll'], ['fin' => 'unleserlich']),
    KiErsatz::antwort('vollmacht', ['vollmachtgeber' => 'Erika Mustermann', 'unterschrift_vorhanden' => 'ja']),
];
Ablage::setze('sb_nachlesen', '0', 'test');
Lauf::starte('test');
Ablage::setze('sb_nachlesen', '1', 'test');
$idL = auftrag_id('KZP-20261203-LLL2');
$b = Akte::bewerte($idL);
gleich([], array_column(array_filter($b['unterlagen'], static fn (array $u): bool => $u['stand'] === 'fehlend'), 'id'), 'laut KI liegt alles vor …');
gleich('', (string) feld_von($idL, 'zb1', 'fin')['wert'], 'die FIN konnte die KI nicht lesen');
pruefe($b['zahlen']['kritisch_offen'] >= 3, '… aber auch die unleserliche FIN zählt als offene Kernangabe');
gleich(['Zulassungsbescheinigung Teil I', 'Vollmacht'], array_map(static fn (string $t): string => explode(' (', $t)[0], $b['offen']['ungesehen']), 'Teil I und Vollmacht hat noch kein Mensch bestätigt');
pruefe($b['offen']['original'] !== [], 'der Ausweis ist am Original zu prüfen');
gleich(2, count($b['offen']['angaben']), 'FIN und Kennzeichen braucht der Vorgang – bestätigt ist keines');
gleich(false, aktion(['aktion' => 'abschliessen', 'auftrag_id' => $idL])['ok'], 'so lässt sich nicht abschließen');
// 1. Kennzeichen und Dokumentnummer bestätigen: Teil I gilt damit als gesehen.
bestaetige_kernangaben($idL);
$b = Akte::bewerte($idL);
gleich(1, $b['zahlen']['kritisch_offen'], 'offen bleibt die leere FIN – eine leere Angabe lässt sich nicht einfach bestätigen');
gleich(1, count($b['offen']['ungesehen']), 'Teil I ist jetzt von einem Menschen gesehen, die Vollmacht noch nicht');
// 2. FIN: steht nicht lesbar auf dem Dokument.
$dokL = dokument_von($idL, 'zb1');
$r = aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokL['id'], 'name' => 'fin', 'wert' => '']);
gleich(true, $r['ok'], 'die unleserliche FIN lässt sich als „steht nicht drauf“ erledigen');
$b = Akte::bewerte($idL);
gleich(0, $b['zahlen']['kritisch_offen'], 'keine Kernangabe mehr offen');
gleich(1, count($b['offen']['angaben']), 'aber die FIN braucht der Vorgang – sie fehlt weiterhin');
$r = aktion(['aktion' => 'angabe_erledigt', 'auftrag_id' => $idL, 'name' => 'hersteller', 'notiz' => 'egal egal']);
gleich(false, $r['ok'], 'von Hand erledigen lässt sich nur eine Angabe, die der Vorgang braucht');
$r = aktion(['aktion' => 'angabe_erledigt', 'auftrag_id' => $idL, 'name' => 'fin', 'notiz' => 'FIN am Fahrzeug abgelesen, Foto liegt im Büro']);
gleich(true, $r['ok'], 'eine gebrauchte Angabe lässt sich mit Begründung von Hand erledigen');
gleich([], Akte::bewerte($idL)['offen']['angaben'], 'dann ist sie nicht mehr offen');
// 3. Vollmacht: Dokumentart bestätigen.
$dokV = dokument_von($idL, 'vollmacht');
gleich(true, aktion(['aktion' => 'dokument_bestaetigen', 'dokument_id' => (int) $dokV['id'], 'art' => 'vollmacht'])['ok'], 'die Dokumentart lässt sich bestätigen');
gleich([], Akte::bewerte($idL)['offen']['ungesehen'], 'jetzt ist jede erkannte Pflichtunterlage von einem Menschen bestätigt');
// 4. Ausweis: liegt im Büro vor.
gleich(false, aktion(['aktion' => 'abschliessen', 'auftrag_id' => $idL])['ok'], 'ohne geprüften Ausweis weiterhin kein Abschluss');
enthaelt_nicht('Vorprüfung abschließen', implode(' ', Akte::bewerte($idL)['schritte']), 'solange etwas im Weg steht, empfiehlt die Akte den Abschluss nicht');
aktion(['aktion' => 'unterlage_liegt_vor', 'auftrag_id' => $idL, 'unterlage_id' => 'ausweis', 'notiz' => 'Original im Büro geprüft']);
$b = Akte::bewerte($idL);
gleich([], Akte::hindernisse($b), 'jetzt steht nichts mehr im Weg');
enthaelt('Vorprüfung abschließen', implode(' ', $b['schritte']), 'erst jetzt empfiehlt die Akte den Abschluss');
gleich(true, aktion(['aktion' => 'abschliessen', 'auftrag_id' => $idL])['ok'], 'und die Vorprüfung lässt sich abschließen');
$p = Ablage::eine("SELECT notiz FROM sb_protokoll WHERE auftrag_id = ? AND art = 'unterlage_liegt_vor' ORDER BY id DESC LIMIT 1", [$idL]);
enthaelt('Personalausweis', (string) $p['notiz'], 'im Protokoll steht, WELCHE Unterlage von Hand bestätigt wurde');

abschnitt('Admin: Handarbeit an einer wartenden Datei');
aktion(['aktion' => 'ki_schalter', 'an' => false]);
test_auftrag('KZP-20261203-MMM3', 'adressaenderung', [['zb1', ['kennzeichen' => 'MU-MM 33', 'fin' => 'WVWZZZ1KZ9W003333']]]);
Lauf::starte('test');
$idM = auftrag_id('KZP-20261203-MMM3');
$dateiM = Ablage::dateien($idM)[0];
gleich('wartet', $dateiM['status'], 'KI aus: Die Datei wartet');
gleich(0, (int) $dateiM['versuche'], 'ein geordnetes Warten zählt nicht als Fehlversuch');
aktion(['aktion' => 'dokument_anlegen', 'datei_id' => (int) $dateiM['id'], 'art' => 'zb1']);
$dokM = dokument_von($idM, 'zb1');
aktion(['aktion' => 'feld_speichern', 'dokument_id' => (int) $dokM['id'], 'name' => 'fin', 'wert' => 'WVWZZZ1KZ9W003333']);
gleich('manuell:von_hand', Ablage::dateien($idM)[0]['status'] . ':' . Ablage::dateien($idM)[0]['status_grund'], 'wer eine wartende Datei von Hand bearbeitet, übernimmt sie – sie geht nicht mehr an die KI');
aktion(['aktion' => 'ki_schalter', 'an' => true]);
$vorher = KiErsatz::zahl();
KiErsatz::$auswertung = [KiErsatz::antwort('zb1', ['fin' => 'WVWZZZ1KZ9W00FALSCH'])];
Lauf::starte('test');
gleich($vorher, KiErsatz::zahl(), 'auch nach dem Einschalten der KI wird sie nicht mehr ausgewertet');
gleich('WVWZZZ1KZ9W003333', (string) feld_von($idM, 'zb1', 'fin')['wert'], 'die Einträge des Mitarbeiters bleiben stehen');
KiErsatz::$auswertung = [];
// Läuft die Auswertung einer Datei gerade, wird Handarbeit daran abgelehnt.
test_auftrag('KZP-20261203-NNN4', 'adressaenderung', [['zb1', ['kennzeichen' => 'MU-NN 44', 'fin' => 'WVWZZZ1KZ9W004444']]]);
Ablage::sortiereEin(Annahme::wartende()[0]);
$idN = auftrag_id('KZP-20261203-NNN4');
$dateiN = Ablage::dateien($idN)[0];
pruefe(Ablage::belegeDatei((int) $dateiN['id'], 240), 'die Datei ist belegt (Auswertung läuft)');
$r = aktion(['aktion' => 'dokument_anlegen', 'datei_id' => (int) $dateiN['id'], 'art' => 'zb1']);
gleich(false, $r['ok'], 'währenddessen lässt sich kein Dokument von Hand anlegen');
$r = aktion(['aktion' => 'datei_von_hand', 'datei_id' => (int) $dateiN['id']]);
gleich(false, $r['ok'], 'und die Datei nicht als „von Hand geprüft“ markieren');
Ablage::loescheAuftrag($idN, 'test', 'Test');
Ablage::loescheAuftrag($idM, 'test', 'Test');
Ablage::loescheAuftrag($idL, 'test', 'Test');

abschnitt('Admin: Abholen beim Öffnen der Seite');
// Der Zeitauftrag kommt nur einige Male am Tag. Die Seite holt deshalb selbst ab, was bereitliegt.
aktion(['aktion' => 'ki_schalter', 'an' => false]);
gleich(false, Verwaltung::start('admin')['abholen_noetig'], 'es liegt nichts bereit');
$laeufe = (int) Ablage::wert('SELECT COUNT(*) FROM sb_lauf');
$r = Verwaltung::fuehreAus(['aktion' => 'abholen'], 'admin')['daten'];
gleich([true, false], [$r['ok'], $r['getan']], 'ohne Anlass passiert nichts');
gleich($laeufe, (int) Ablage::wert('SELECT COUNT(*) FROM sb_lauf'), 'und es startet kein Lauf');
test_auftrag('KZP-20261203-PPP5', 'adressaenderung', [['zb1', ['kennzeichen' => 'MU-PP 55', 'fin' => 'WVWZZZ1KZ9W005501']]]);
gleich(true, Verwaltung::start('admin')['abholen_noetig'], 'ein neuer Eingang liegt bereit');
gleich(0, auftrag_id('KZP-20261203-PPP5'), 'er ist noch nicht einsortiert');
$r = Verwaltung::fuehreAus(['aktion' => 'abholen'], 'admin')['daten'];
gleich(true, $r['getan'] ?? false, 'die Seite holt ihn ab – ohne Zeitauftrag und ohne dass jemand einen Namen eintragen muss');
enthaelt('abgeholt', (string) $r['meldung'], 'mit Rückmeldung');
pruefe(auftrag_id('KZP-20261203-PPP5') > 0, 'der Auftrag steht in der Liste');
gleich('seite', (string) Ablage::wert('SELECT ausloeser FROM sb_lauf ORDER BY id DESC LIMIT 1'), 'der Lauf ist als „von der Seite angestoßen“ vermerkt');
gleich(1, (int) Ablage::dateien(auftrag_id('KZP-20261203-PPP5'))[0]['hat_arbeitsbild'], 'das Dokument lässt sich gleich ansehen');
gleich(false, Verwaltung::start('admin')['abholen_noetig'], 'danach liegt nichts mehr bereit (die KI ist aus: die Datei wartet vorbereitet)');
// Höchstens alle 30 Sekunden – auch wenn mehrere Leute die Seite offen haben.
test_auftrag('KZP-20261203-PPP6', 'adressaenderung', [['zb1', ['kennzeichen' => 'MU-PP 66', 'fin' => 'WVWZZZ1KZ9W005502']]]);
$r = Verwaltung::fuehreAus(['aktion' => 'abholen'], 'admin')['daten'];
gleich(false, $r['getan'], 'gleich darauf wird nicht noch einmal abgeholt');
gleich(0, auftrag_id('KZP-20261203-PPP6'), 'der zweite Eingang wartet kurz');
stelle_uhr(mktime(10, 1, 0, 12, 3, 2026));
$r = Verwaltung::fuehreAus(['aktion' => 'abholen'], 'admin')['daten'];
gleich(true, $r['getan'], 'eine Minute später schon');
pruefe(auftrag_id('KZP-20261203-PPP6') > 0, 'dann ist auch der zweite einsortiert');
// Mit eingeschalteter KI gehören wartende Dateien zum Abholen dazu.
aktion(['aktion' => 'ki_schalter', 'an' => true]);
gleich(true, Verwaltung::start('admin')['abholen_noetig'], 'KI an: die beiden vorbereiteten Dateien warten auf die Auswertung');
Ablage::loescheAuftrag(auftrag_id('KZP-20261203-PPP5'), 'test', 'Test');
Ablage::loescheAuftrag(auftrag_id('KZP-20261203-PPP6'), 'test', 'Test');
gleich(false, Verwaltung::start('admin')['abholen_noetig'], 'ohne wartende Dateien wieder nichts');
stelle_uhr(mktime(10, 0, 0, 12, 3, 2026));
$zeitauftrag = array_column(Verwaltung::selbsttest()['punkte'], null, 'punkt')['Zeitauftrag'];
enthaelt('beim Öffnen', $zeitauftrag['meldung'], 'der Selbsttest sagt, dass die Seite selbst abholt');

abschnitt('Admin: Einstellungen und Schalter');
gleich(null, Verwaltung::pruefeEinstellung('sb_limit_monat_usd', '51'), 'Monatslimit über 50 USD wird abgelehnt (geteiltes Guthaben)');
gleich('2.5', Verwaltung::pruefeEinstellung('sb_limit_monat_usd', '2,50'), 'Betrag mit Komma');
gleich(null, Verwaltung::pruefeEinstellung('sb_aufbewahrung_tage', '120'), 'Aufbewahrung über 90 Tage wird abgelehnt');
gleich(null, Verwaltung::pruefeEinstellung('sb_modell', 'claude-fable-5-2'), 'nur die beiden vorgesehenen Modelle');
gleich(null, Verwaltung::pruefeEinstellung('ki_aktiv', '1'), 'Einstellungen des E-Mail-Assistenten sind von hier aus nicht erreichbar');
gleich(null, Verwaltung::pruefeEinstellung('sb_ki_aktiv', '1'), 'der KI-Schalter hat seine eigene Aktion');
$r = aktion(['aktion' => 'einstellung', 'schluessel' => 'sb_limit_tag_usd', 'wert' => '0,5']);
gleich('0.5', Ablage::einstellung('sb_limit_tag_usd'), 'Einstellung wird gespeichert');
$ereignis = (string) Ablage::wert("SELECT details FROM ereignis WHERE art = 'sb_einstellung' ORDER BY id DESC LIMIT 1");
enthaelt('"neu":"0.5"', $ereignis, 'mit altem und neuem Wert im Ereignisprotokoll');
gleich('0', Ablage::einstellung('sb_pdf_ki'), 'Auslieferungszustand: PDF-Dateien gehen nicht an die KI');
gleich('1', Verwaltung::pruefeEinstellung('sb_pdf_ki', '1'), 'das lässt sich in den Einstellungen ändern');
gleich(1, Verwaltung::liste('offen', 999)['seite'], 'eine Seite hinter dem Ende der Liste gibt es nicht');
aktion(['aktion' => 'ki_schalter', 'an' => false]);
gleich('0', Ablage::einstellung('sb_ki_aktiv'), 'KI lässt sich ausschalten');
gleich('0', \KZP\Assistent\Speicher::einstellung('ki_aktiv'), 'der Schalter des E-Mail-Assistenten bleibt, wie er war');
$r = aktion(['aktion' => 'annahme_schalter', 'an' => true]);
gleich(false, $r['ok'], 'die Annahme lässt sich nur mit ausdrücklicher Bestätigung einschalten');
pruefe(!Annahme::eingeschaltet(), 'sie bleibt aus');
$r = aktion(['aktion' => 'annahme_schalter', 'an' => true, 'bestaetigt' => true]);
pruefe(Annahme::eingeschaltet(), 'mit Bestätigung ist sie an');
aktion(['aktion' => 'annahme_schalter', 'an' => false]);
pruefe(!Annahme::eingeschaltet(), 'und lässt sich wieder ausschalten');
gleich(false, aktion(['aktion' => 'gibtesnicht'])['ok'], 'unbekannte Aktion wird abgelehnt');

abschnitt('Admin: Testauftrag und Löschen');
aktion(['aktion' => 'ki_schalter', 'an' => true]);
KiErsatz::$aufrufe = [];
$r = aktion(['aktion' => 'testauftrag']);
gleich(true, $r['ok'], 'ein Testauftrag lässt sich bei ausgeschalteter Annahme anlegen');
$stmt = Ablage::db()->query("SELECT * FROM sb_auftrag WHERE test = 1");
$test = $stmt->fetch();
pruefe(is_array($test) && str_starts_with((string) $test['referenz'], 'TEST-'), 'er trägt eine TEST-Referenz');
gleich(7, count(Ablage::dateien((int) $test['id'])), 'mit sieben künstlichen Dokumenten');
pruefe(KiErsatz::zahl('vorfilter') >= 1, 'er läuft durch denselben Verarbeitungslauf');
$r = aktion(['aktion' => 'auftrag_loeschen', 'auftrag_id' => $id, 'referenz' => 'KZP-FALSCH']);
gleich(false, $r['ok'], 'Löschen ohne passende Referenz wird abgelehnt');
pruefe(Ablage::auftrag($id) !== null, 'der Auftrag ist noch da');
$pfad = Tresor::ordner() . '/akten/' . $id;
pruefe(is_dir($pfad), 'seine Dateien auch');
$r = aktion(['aktion' => 'auftrag_loeschen', 'auftrag_id' => $id, 'referenz' => 'KZP-20261203-KKK1']);
gleich(true, $r['ok'], 'mit Referenz wird gelöscht');
gleich(null, Ablage::auftrag($id), 'der Auftrag ist weg');
pruefe(!is_dir($pfad), 'die Dateien sind weg');
gleich(0, (int) Ablage::db()->query("SELECT COUNT(*) FROM sb_protokoll WHERE alt LIKE '%WVW%' OR neu LIKE '%WVW%'")->fetchColumn(), 'im Protokoll steht keine FIN mehr');
$kosten = Verwaltung::kosten();
pruefe($kosten['stand']['monat_usd'] > 0, 'die Kostenübersicht zeigt den Verbrauch');
pruefe(isset($kosten['email_assistent_monat_usd']), 'und daneben den des E-Mail-Assistenten');
$test = Verwaltung::selbsttest();
$punkte = array_column($test['punkte'], 'ok', 'punkt');
pruefe($punkte['Ablage'] && $punkte['Verschlüsselung'] && $punkte['Bildverarbeitung'] && $punkte['Anforderungsmatrix'] && $punkte['Datenbank'], 'Selbsttest: Ablage, Verschlüsselung, Bilder, Matrix und Datenbank in Ordnung');
enthaelt_nicht('test-schluessel', json_encode($test), 'der Selbsttest gibt keinen Schlüssel aus');
