<?php
/**
 * Stripe-Webhook: Stripe meldet hier Zahlungen, Fehlschläge, Erstattungen und Streitfälle.
 *
 * Erst diese Meldung zählt als „bezahlt“. Das Team bekommt eine E-Mail an RECIPIENT
 * („Bezahlt: KZP-…“) und kann mit der Bearbeitung beginnen, der Kunde eine Zahlungsbestätigung.
 *
 * Einrichtung im Stripe-Dashboard: Entwickler → Webhooks → Endpunkt
 *   URL:       https://kfz-zulassungsprofis.de/api/stripe-webhook.php
 *   Ereignisse: checkout.session.completed
 *               checkout.session.async_payment_succeeded
 *               checkout.session.async_payment_failed
 *   zusätzlich ab Dezember 2026 (ohne sie läuft alles wie bisher, nur ohne diese Meldungen):
 *               checkout.session.expired      Kunde hat binnen 24 Stunden nicht bezahlt
 *               charge.refunded               Erstattung ausgeführt
 *               charge.dispute.created        Kunde hat die Zahlung angefochten
 * Das dort angezeigte Signatur-Geheimnis (whsec_…) gehört in das GitHub-Secret
 * STRIPE_WEBHOOK_SECRET – nie in den Chat, nie in das Repository.
 *
 * DOPPELTE MELDUNGEN: Stripe schickt dieselbe Meldung manchmal mehrfach. Jede wird nur einmal
 * verarbeitet (api/zahlung-speicher.php). Antwort an Stripe: 200, sobald sie verarbeitet ist. Bei
 * einem Fehler im Mailversand an das Team antworten wir 500 – Stripe wiederholt die Meldung dann
 * bis zu drei Tage lang.
 *
 * GEMEINSAMES STRIPE-KONTO: autoabmelden-online.de nutzt dasselbe Konto. Deren Meldungen (ABM-…)
 * kommen auch hier an und werden übergangen.
 */

declare(strict_types=1);

require_once __DIR__ . '/mail-lib.php';
require_once __DIR__ . '/zahlung-lib.php';
require_once __DIR__ . '/kundenmail-lib.php';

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
$typ      = is_array($ereignis) ? (string) ($ereignis['type'] ?? '') : '';
$objekt   = is_array($ereignis['data']['object'] ?? null) ? $ereignis['data']['object'] : [];
$test     = empty($ereignis['livemode']);

if (!in_array($typ, [
    'checkout.session.completed',
    'checkout.session.async_payment_succeeded',
    'checkout.session.async_payment_failed',
    'checkout.session.expired',
    'charge.refunded',
    'charge.dispute.created',
], true)) {
    antwort(200, 'Ignoriert');
}

$referenz = (string) ($objekt['client_reference_id'] ?? ($objekt['metadata']['referenz'] ?? ''));
if ($typ === 'charge.dispute.created') {
    // Der Streitfall selbst trägt unsere Metadaten nicht; sie stehen an der Zahlung.
    $egal = '';
    $zahlung = stripeAufruf('GET', 'payment_intents/' . rawurlencode((string) ($objekt['payment_intent'] ?? '')), [], $egal);
    $referenz = (string) ($zahlung['metadata']['referenz'] ?? '');
}
if ($referenz !== '' && !eigeneReferenz($referenz)) {
    antwort(200, 'Gehört zu einer anderen Website');
}
if ($referenz === '') {
    // Kein Auftrag dieser Website erkennbar. Bei einer Zahlung trotzdem melden, sie darf nicht untergehen.
    if (!in_array($typ, ['checkout.session.completed', 'checkout.session.async_payment_succeeded'], true)) {
        antwort(200, 'Ohne Referenz');
    }
    $referenz = 'ohne Referenz';
}

$ereignisId = (string) ($ereignis['id'] ?? '');
if (!zsEreignisBeanspruchen($ereignisId)) {
    antwort(200, 'Schon verarbeitet');
}

$status    = (string) ($objekt['payment_status'] ?? '');
$betrag    = (int) ($objekt['amount_total'] ?? $objekt['amount'] ?? 0);
$objektId  = (string) ($objekt['id'] ?? '');
$sitzungId = str_starts_with($objektId, 'cs_') ? $objektId : '';
$leistung  = (string) ($objekt['metadata']['leistung'] ?? '');
$soll      = (string) ($objekt['metadata']['soll'] ?? '');
$codesDa   = ($objekt['metadata']['codes'] ?? '') === 'ja';
$kunde     = (string) ($objekt['customer_details']['email'] ?? $objekt['customer_email'] ?? $objekt['billing_details']['email'] ?? '');
$warBezahlt = ($alt = zsLies($referenz)) !== null && $alt['status'] === 'bezahlt' && $alt['sitzung'] !== $sitzungId;

$hinweise  = [];
$kundenmail = null;

if ($typ === 'charge.dispute.created') {
    $betreff = 'STREITFALL: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Der Kunde hat die Zahlung bei seiner Bank oder seinem Zahlungsanbieter angefochten. Bitte im Stripe-Dashboard '
        . 'unter „Streitfälle“ antworten. Wird die Frist dort verpasst, ist das Geld verloren.';
} elseif ($typ === 'charge.refunded') {
    $erstattet = (int) ($objekt['amount_refunded'] ?? 0);
    $voll = $erstattet >= $betrag;
    $betrag = $erstattet;
    $betreff = ($voll ? 'Erstattet: ' : 'Teilweise erstattet: ') . $referenz . ' (' . euroText($erstattet) . ')';
    $kurz = $voll
        ? 'Der volle Betrag wurde erstattet. Der Auftrag sollte nicht weiter bearbeitet werden.'
        : 'Ein Teil des Betrags wurde erstattet.';
    if ($voll) {
        zsMerke($referenz, 'erstattet', 0);
    }
    $kundenmail = static fn (string &$a): bool => kmErstattung($kunde, $referenz, $erstattet, $voll, $a);
} elseif ($typ === 'checkout.session.expired') {
    if (($alt['status'] ?? '') === 'bezahlt' || (($alt['sitzung'] ?? '') !== '' && $alt['sitzung'] !== $sitzungId)) {
        // Der Kunde hat inzwischen über eine neuere Zahlungsseite bezahlt oder ist dabei.
        zsEreignisFertig($ereignisId);
        antwort(200, 'Überholt');
    }
    zsMerke($referenz, 'abgelaufen', $betrag, $sitzungId);
    $betreff = 'Nicht bezahlt: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Der Kunde hat bestellt, aber innerhalb von 24 Stunden nicht bezahlt. Ein kurzer Anruf lohnt sich oft: '
        . 'Name und Telefonnummer stehen in der Auftragsmail mit derselben Referenz. Über den Link in der Bestellbestätigung kann er weiter bezahlen.';
} elseif ($typ === 'checkout.session.async_payment_failed') {
    zsMerke($referenz, 'fehlgeschlagen', $betrag, $sitzungId);
    $betreff = 'Zahlung fehlgeschlagen: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Die Zahlung ist nicht eingegangen. Bitte den Kunden kontaktieren, bevor bearbeitet wird.';
    $kundenmail = static fn (string &$a): bool => kmZahlungFehlgeschlagen($kunde, $referenz, $betrag, $a);
} elseif ($typ === 'checkout.session.completed' && $status !== 'paid' && $status !== 'no_payment_required') {
    // completed + unpaid = Zahlungsart mit Verzögerung (z. B. Überweisung): Geld ist noch nicht da.
    zsMerke($referenz, 'wartet', $betrag, $sitzungId);
    $betreff = 'Zahlung ausstehend: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Der Kunde hat eine Zahlungsart mit Verzögerung gewählt. Noch NICHT mit der Bearbeitung beginnen – '
        . 'eine zweite E-Mail folgt, sobald das Geld eingegangen ist.';
} else {
    zsMerke($referenz, 'bezahlt', $betrag, $sitzungId);
    $betreff = 'Bezahlt: ' . $referenz . ' (' . euroText($betrag) . ')';
    $kurz = 'Die Zahlung ist eingegangen. Der Auftrag kann bearbeitet werden.';
    if ($soll !== '' && ctype_digit($soll) && (int) $soll !== $betrag) {
        $betreff = 'BETRAG PRÜFEN: ' . $referenz . ' (' . euroText($betrag) . ' statt ' . euroText((int) $soll) . ')';
        $hinweise[] = 'ACHTUNG: Bestellt wurden ' . euroText((int) $soll) . ', bezahlt sind ' . euroText($betrag) . '. Bitte vor der Bearbeitung klären.';
    }
    if ($warBezahlt) {
        $betreff = 'DOPPELT BEZAHLT: ' . $referenz . ' (' . euroText($betrag) . ')';
        $hinweise[] = 'ACHTUNG: Dieser Auftrag war schon bezahlt. Bitte diese zweite Zahlung im Stripe-Dashboard erstatten.';
    } else {
        $kundenmail = static fn (string &$a): bool => kmZahlungErhalten($kunde, $referenz, $betrag, $leistung, $a, $codesDa);
    }
}
if ($test) {
    $betreff = '[TEST] ' . $betreff;
}

$zeilen = array_merge([$kurz], $hinweise, [
    '',
    'Referenz:      ' . $referenz,
    'Leistung:      ' . (LEISTUNG_NAMEN[$leistung] ?? '-'),
    'Betrag:        ' . euroText($betrag),
    'Status:        ' . ($status !== '' ? $status : '-'),
    'Modus:         ' . ($test ? 'TEST (Sandbox, kein echtes Geld)' : 'LIVE'),
    'Stripe-ID:     ' . ($objektId !== '' ? $objektId : '-'),
    '',
    'Die Anfrage mit allen Angaben kam bereits als eigene E-Mail mit derselben Referenz.',
    'Im Stripe-Dashboard findet sich die Zahlung über die Suche nach der Referenz.',
]);

$mailAntwort = '';
$ok = sendMail($betreff, implode("\r\n", $zeilen), [], '', '', $mailAntwort);
zahlungsProtokoll($referenz, $typ . ' ' . $status . ' ' . $betrag . ' ' . ($test ? 'TEST' : 'LIVE') . ' → ' . ($ok ? 'Mail zugestellt' : 'MAIL-FEHLER: ' . $mailAntwort));

if (!$ok) {
    // Stripe wiederholt die Meldung – so geht keine Zahlungsbestätigung verloren.
    zsEreignisFreigeben($ereignisId);
    antwort(500, 'Mailversand fehlgeschlagen');
}
zsEreignisFertig($ereignisId);

if (str_starts_with($betreff, 'Bezahlt: ')) {
    zahlungZaehlen($leistung, $betrag);
    // Kam der Auftrag über eine Google-Anzeige (mit Einwilligung), steht er jetzt im Protokoll außerhalb des Web-Ordners.
    zsAdsProtokoll($referenz, 'bezahlt', $betrag, $leistung);
} elseif (str_starts_with($betreff, 'Erstattet: ')) {
    zsAdsProtokoll($referenz, 'erstattet', $betrag, $leistung);
}
if ($kundenmail !== null && $kunde !== '') {
    $kmAntwort = '';
    $kmOk = $kundenmail($kmAntwort);
    zahlungsProtokoll($referenz, 'Kundenmail ' . $typ . ' → ' . ($kmOk ? 'zugestellt' : 'FEHLER: ' . $kmAntwort));
}
antwort(200, 'OK');


function antwort(int $status, string $text): never
{
    http_response_code($status);
    echo json_encode(['ok' => $status < 300, 'info' => $text], JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Bezahlte Bestellung in der eigenen Webanalyse zählen – nur Leistung und Betrag, ohne Referenz und
 * ohne Verbindung zum Besuch. Testzahlungen zählen nicht (sie tragen „[TEST]“ im Betreff).
 */
function zahlungZaehlen(string $leistung, int $cent): void
{
    try {
        $lib = __DIR__ . '/analytics-lib.php';
        if (is_file($lib)) {
            require_once $lib;
            kzp_log_event([
                'event' => 'payment_confirmed_server', 'session_id' => '', 'service' => $leistung,
                'path' => '/auftrag/', 'device' => '', 'meta' => ['cent' => $cent],
            ]);
        }
    } catch (Throwable $e) {
        // Zählung ist Nebensache.
    }
}
