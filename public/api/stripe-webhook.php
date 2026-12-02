<?php
/**
 * Stripe-Webhook: Stripe meldet hier, dass ein Kunde bezahlt hat.
 *
 * Erst diese Meldung zählt als „bezahlt“. Das Team bekommt eine E-Mail an RECIPIENT
 * („KZP-… bezahlt, 118,00 €“) und kann mit der Bearbeitung beginnen.
 *
 * Einrichtung im Stripe-Dashboard: Entwickler → Webhooks → Endpunkt hinzufügen
 *   URL:       https://kfz-zulassungsprofis.de/api/stripe-webhook.php
 *   Ereignisse: checkout.session.completed
 *               checkout.session.async_payment_succeeded
 *               checkout.session.async_payment_failed
 * Das dort angezeigte Signatur-Geheimnis (whsec_…) gehört in das GitHub-Secret
 * STRIPE_WEBHOOK_SECRET – nie in den Chat, nie in das Repository.
 *
 * Antwort an Stripe: 200, sobald die Meldung verarbeitet ist. Bei einem Fehler im
 * Mailversand antworten wir 500 – Stripe wiederholt die Meldung dann bis zu drei Tage lang.
 */

declare(strict_types=1);

require_once __DIR__ . '/mail-lib.php';
require_once __DIR__ . '/zahlung-lib.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    antwort(405, 'Nur POST');
}

$zugang = stripeZugang();
if ($zugang === null || $zugang['webhook'] === '') {
    zahlungsProtokoll('-', 'Webhook abgelehnt: kein Stripe-Zugang oder Webhook-Geheimnis hinterlegt');
    antwort(503, 'Nicht eingerichtet');
}

$inhalt = (string) file_get_contents('php://input');
if (!stripeSignaturGueltig($inhalt, (string) ($_SERVER['HTTP_STRIPE_SIGNATURE'] ?? ''), $zugang['webhook'])) {
    zahlungsProtokoll('-', 'Webhook abgelehnt: Signatur ungültig');
    antwort(400, 'Signatur ungültig');
}

$ereignis = json_decode($inhalt, true);
$typ = is_array($ereignis) ? (string) ($ereignis['type'] ?? '') : '';
$sitzung = is_array($ereignis['data']['object'] ?? null) ? $ereignis['data']['object'] : [];

$relevant = [
    'checkout.session.completed',
    'checkout.session.async_payment_succeeded',
    'checkout.session.async_payment_failed',
];
if (!in_array($typ, $relevant, true) || ($sitzung['object'] ?? '') !== 'checkout.session') {
    antwort(200, 'Ignoriert');
}

$referenz = (string) ($sitzung['client_reference_id'] ?? ($sitzung['metadata']['referenz'] ?? ''));
$referenz = preg_match('/^[A-Z]{1,4}-\d{8}-[A-Z0-9]{4}$/', $referenz) === 1 ? $referenz : 'ohne Referenz';
$betrag   = (int) ($sitzung['amount_total'] ?? 0);
$status   = (string) ($sitzung['payment_status'] ?? '');
$modus    = !empty($ereignis['livemode']) ? 'LIVE' : 'TEST';
$sitzungId = (string) ($sitzung['id'] ?? '');

// completed + unpaid = Zahlungsart mit Verzögerung (z. B. Überweisung): Geld ist noch nicht da.
if ($typ === 'checkout.session.completed' && $status !== 'paid') {
    $betreff = 'Zahlung ausstehend: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Der Kunde hat eine Zahlungsart mit Verzögerung gewählt. Noch NICHT mit der Bearbeitung beginnen – '
        . 'eine zweite E-Mail folgt, sobald das Geld eingegangen ist.';
} elseif ($typ === 'checkout.session.async_payment_failed') {
    $betreff = 'Zahlung fehlgeschlagen: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Die Zahlung ist nicht eingegangen. Bitte den Kunden kontaktieren, bevor bearbeitet wird.';
} else {
    $betreff = 'Bezahlt: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Die Zahlung ist eingegangen. Der Auftrag kann bearbeitet werden.';
}
if ($modus === 'TEST') {
    $betreff = '[TEST] ' . $betreff;
}

$zeilen = [
    $kurz,
    '',
    'Referenz:      ' . $referenz,
    'Betrag:        ' . euroText($betrag),
    'Status:        ' . ($status !== '' ? $status : '-'),
    'Modus:         ' . ($modus === 'TEST' ? 'TEST (Sandbox, kein echtes Geld)' : 'LIVE'),
    'Stripe-ID:     ' . ($sitzungId !== '' ? $sitzungId : '-'),
    '',
    'Die Anfrage mit allen Angaben und Unterlagen kam bereits als eigene E-Mail mit derselben Referenz.',
    'Im Stripe-Dashboard findet sich die Zahlung über die Suche nach der Referenz.',
];

$mailAntwort = '';
$ok = sendMail($betreff, implode("\r\n", $zeilen), [], '', '', $mailAntwort);
zahlungsProtokoll($referenz, $typ . ' ' . $status . ' ' . $betrag . ' ' . $modus . ' → ' . ($ok ? 'Mail zugestellt' : 'MAIL-FEHLER: ' . $mailAntwort));

if (!$ok) {
    // Stripe wiederholt die Meldung – so geht keine Zahlungsbestätigung verloren.
    antwort(500, 'Mailversand fehlgeschlagen');
}
antwort(200, 'OK');


function antwort(int $status, string $text): void
{
    http_response_code($status);
    echo json_encode(['ok' => $status < 300, 'info' => $text], JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Eine Zeile je Meldung, außerhalb des Web-Ordners (Kontowurzel/formular-protokoll/),
 * ohne Namen oder Kontaktdaten – nur Referenz, Ereignis, Betrag, Ergebnis.
 */
function zahlungsProtokoll(string $referenz, string $ergebnis): void
{
    $zeile = date('c') . "\t" . $referenz . "\tzahlung\t"
        . mb_substr((string) preg_replace('/[\r\n\t]+/', ' ', $ergebnis), 0, 300) . "\n";
    foreach ([dirname(__DIR__, 2) . '/formular-protokoll', sys_get_temp_dir()] as $dir) {
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
        }
        if (is_dir($dir) && is_writable($dir)
            && @file_put_contents($dir . '/zahlung-' . date('Y-m') . '.log', $zeile, FILE_APPEND | LOCK_EX) !== false) {
            return;
        }
    }
}
