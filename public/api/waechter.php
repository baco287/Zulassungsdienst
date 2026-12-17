<?php
/**
 * Wächter der Bestellstrecke: Können Kunden gerade bestellen und bezahlen?
 *
 * Wird alle 30 Minuten von GitHub aufgerufen (.github/workflows/bestellung-waechter.yml) und nach
 * jedem Deploy. Antwort 200 = alles in Ordnung, 503 = Störung; der GitHub-Lauf wird dann rot und
 * GitHub schreibt dem Besitzer. Zusätzlich geht eine Warnung an RECIPIENT, höchstens alle 3 Stunden.
 *
 * Der Wächter sendet nichts an Kunden, legt keine Zahlung an und verrät nur Ja oder Nein je
 * Prüfpunkt. Die Prüfung läuft höchstens alle 4 Minuten wirklich, dazwischen kommt das letzte Ergebnis.
 */

declare(strict_types=1);

require_once __DIR__ . '/mail-lib.php';
require_once __DIR__ . '/zahlung-lib.php';

const WAECHTER_PAUSE   = 240;
const WAECHTER_WARNUNG = 10800;

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$merker = zsOrdner() . '/waechter.json';
$letzte = is_file($merker) ? json_decode((string) file_get_contents($merker), true) : null;
if (is_array($letzte) && (int) ($letzte['zeit'] ?? 0) > time() - WAECHTER_PAUSE) {
    ausgeben($letzte['punkte']);
}

$fehler = [];
$punkte = [];
$meldung = '';

$zugang = stripeZugang();
$punkte['zahlung_eingerichtet'] = $zugang !== null;
// Im Testmodus könnten Kunden „bezahlen“, ohne dass Geld ankommt.
$punkte['zahlung_echt'] = $zugang !== null && $zugang['modus'] === 'live';
$punkte['zahlungsmeldung_eingerichtet'] = $zugang !== null && $zugang['webhook'] !== '';
$punkte['zahlung_erreichbar'] = $zugang !== null
    && stripeAufruf('GET', 'checkout/sessions', ['limit' => 1], $meldung) !== null;
if ($meldung !== '') {
    $fehler[] = 'Stripe: ' . $meldung;
}
$punkte['preise'] = zahlungBerechnen('neuzulassung', true, true) !== null && zahlungBerechnen('abmeldung', false, false) !== null;
$mail = mailZugang();
$meldung = 'kein Mailzugang hinterlegt';
$punkte['mailversand'] = $mail !== null && smtpSitzung($mail, null, $meldung);
if (!$punkte['mailversand']) {
    $fehler[] = 'Mailserver: ' . $meldung;
}
$punkte['speicher'] = zsDb() !== null;

$gestoert = array_keys(array_filter($punkte, static fn (bool $ok): bool => !$ok));
$warnung = (int) ($letzte['warnung'] ?? 0);
if ($gestoert !== [] && $warnung < time() - WAECHTER_WARNUNG) {
    $egal = '';
    $text = "Der automatische Wächter hat eine Störung gefunden. Kunden können möglicherweise nicht bestellen oder bezahlen.\r\n\r\n"
        . 'Betroffen:     ' . implode(', ', $gestoert) . "\r\n"
        . ($fehler !== [] ? 'Meldung:       ' . implode(' · ', $fehler) . "\r\n" : '')
        . 'Zeitpunkt:     ' . date('d.m.Y H:i') . "\r\n\r\n"
        . "Häufige Ursachen: Der Stripe-Schlüssel wurde geändert oder fehlt in den GitHub-Secrets, oder das Passwort des Postfachs wurde geändert.\r\n"
        . 'Solange die Störung besteht, kommt diese Warnung höchstens alle 3 Stunden.';
    if (sendMail('STÖRUNG bei Bestellungen: ' . implode(', ', $gestoert), $text, [], '', '', $egal)) {
        $warnung = time();
    }
}
if ($gestoert !== []) {
    zahlungsProtokoll('-', 'WAECHTER: ' . implode(', ', $gestoert) . ' ' . implode(' · ', $fehler));
} else {
    $warnung = 0;
}
@file_put_contents($merker, json_encode(['zeit' => time(), 'punkte' => $punkte, 'warnung' => $warnung]), LOCK_EX);
ausgeben($punkte);


/** @param array<string,bool> $punkte */
function ausgeben(array $punkte): never
{
    $ok = !in_array(false, $punkte, true);
    http_response_code($ok ? 200 : 503);
    echo json_encode(['ok' => $ok, 'punkte' => $punkte], JSON_UNESCAPED_UNICODE);
    exit;
}
