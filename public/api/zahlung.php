<?php
/**
 * Zahlungsstand abfragen und offene Zahlung fortsetzen – für die Rückkehrseite /auftrag/bezahlt/
 * und den Link „Bestellung bezahlen“ in der Bestellbestätigung.
 *
 *   POST session_id=cs_…            Stand nach der Rückkehr von Stripe
 *   POST z=<Zahlungslink>           Stand einer Bestellung
 *   POST z=<Zahlungslink>&aktion=bezahlen   Zahlungsseite (wieder) öffnen
 *
 * Antwort: { ok, stand, reference, betrag, leistung, checkoutUrl? }
 *   stand: bezahlt · wartet · offen · abgelaufen · erstattet · fehlgeschlagen · unbekannt
 *
 * SICHERHEIT: Auftragsnummern allein öffnen hier nichts. Nötig ist die lange Zufallskennung der
 * Stripe-Sitzung oder der signierte Zahlungslink. Namen und Kontaktdaten liefert der Endpunkt nie.
 * Eine bezahlte Bestellung lässt sich nicht noch einmal bezahlen.
 */

declare(strict_types=1);

require_once __DIR__ . '/zahlung-lib.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    zAntwort(405, ['ok' => false, 'error' => 'Nur POST-Anfragen werden akzeptiert.']);
}
if (!zsBremse(anschlussWert('zahlung'), 40, 600)) {
    zAntwort(429, ['ok' => false, 'error' => 'Zu viele Anfragen. Bitte versuchen Sie es in einigen Minuten erneut.']);
}

$fehler = '';
$sitzungId = (string) ($_POST['session_id'] ?? '');
if ($sitzungId !== '') {
    if (preg_match('/^cs_(test|live)_[A-Za-z0-9]{10,200}$/', $sitzungId) !== 1) {
        zAntwort(422, ['ok' => false, 'error' => 'Diese Adresse ist unvollständig.']);
    }
    $sitzung = stripeAufruf('GET', 'checkout/sessions/' . $sitzungId, [], $fehler);
    if ($sitzung === null) {
        $z = zsLiesSitzung($sitzungId);
        zAntwort(200, ['ok' => true, 'stand' => $z['status'] ?? 'unbekannt', 'reference' => $z['referenz'] ?? '']);
    }
    $ref = (string) ($sitzung['client_reference_id'] ?? '');
    if (!eigeneReferenz($ref)) {
        zAntwort(404, ['ok' => false, 'error' => 'Zu dieser Adresse gibt es keine Bestellung.']);
    }
    $stand = sitzungStand($sitzung);
    zsMerke($ref, $stand, (int) ($sitzung['amount_total'] ?? 0), $sitzungId);
    zAntwort(200, [
        'ok'        => true,
        'stand'     => zsLies($ref)['status'] ?? $stand,
        'reference' => $ref,
        'betrag'    => euroText((int) ($sitzung['amount_total'] ?? 0)),
        'leistung'  => (string) ($sitzung['metadata']['leistung'] ?? ''),
        'codes'     => ($sitzung['metadata']['codes'] ?? '') === 'ja',
    ]);
}

$link = zahlungTokenLesen((string) ($_POST['z'] ?? ''));
if ($link === null) {
    zAntwort(410, ['ok' => false, 'error' => 'Dieser Zahlungslink ist abgelaufen oder unvollständig. Bitte melden Sie sich bei uns, dann schicken wir Ihnen einen neuen.']);
}
$ref   = $link['referenz'];
$daten = ['ok' => true, 'reference' => $ref, 'betrag' => euroText($link['preis']['summe']), 'leistung' => $link['preis']['leistung']];

$z     = zsLies($ref);
$stand = (string) ($z['status'] ?? 'offen');
$alt   = null;
if (in_array($stand, ['offen', 'abgelaufen', 'fehlgeschlagen', 'wartet'], true) && ($z['sitzung'] ?? '') !== '') {
    // Nachsehen, ob inzwischen bezahlt wurde – die Meldung von Stripe kann Sekunden brauchen.
    $alt = stripeAufruf('GET', 'checkout/sessions/' . $z['sitzung'], [], $fehler);
    if ($alt !== null && $stand !== 'fehlgeschlagen') {
        $stand = sitzungStand($alt);
        zsMerke($ref, $stand, $link['preis']['summe'], (string) $z['sitzung']);
    }
}

if (($_POST['aktion'] ?? '') !== 'bezahlen' || in_array($stand, ['bezahlt', 'wartet', 'erstattet'], true)) {
    zAntwort(200, $daten + ['stand' => $stand]);
}

$url = is_array($alt) && ($alt['status'] ?? '') === 'open' ? ($alt['url'] ?? null) : null;
if (!is_string($url)) {
    $fehler = '';
    // Der Merker „Codes liegen vor“ geht von der alten Zahlungsseite auf die neue über.
    $url = checkoutAnlegen($ref, $link['preis'], '', $fehler, (int) ($z['versuch'] ?? 0) + 1, ($alt['metadata']['codes'] ?? '') === 'ja');
}
if ($url === null) {
    zahlungsProtokoll($ref, 'FORTSETZEN-FEHLER: ' . $fehler);
    zAntwort(503, $daten + ['ok' => false, 'stand' => 'offen', 'error' => 'Die Zahlungsseite lässt sich gerade nicht öffnen. Ihre Bestellung bleibt bestehen. Bitte versuchen Sie es später noch einmal oder melden Sie sich bei uns.']);
}
zahlungsProtokoll($ref, 'Zahlung fortgesetzt: ' . euroText($link['preis']['summe']));
zAntwort(200, $daten + ['stand' => 'offen', 'checkoutUrl' => $url]);


function zAntwort(int $status, array $daten): never
{
    http_response_code($status);
    // array_merge: Bei Fehlern zählt der letzte Wert (ok => false), nicht der erste.
    echo json_encode($status >= 400 ? array_merge($daten, ['ok' => false]) : $daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
