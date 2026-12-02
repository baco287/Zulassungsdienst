<?php
/**
 * Online-Zahlung mit Stripe Checkout – gemeinsame Funktionen für api/auftrag.php
 * (Zahlung anlegen) und api/stripe-webhook.php (Zahlung bestätigen).
 *
 * ABLAUF
 *   1. Kunde sendet den Auftrag mit „Zahlungspflichtig bestellen“.
 *   2. auftrag.php stellt die Anfrage wie bisher per E-Mail zu und legt danach hier eine
 *      Stripe-Checkout-Sitzung an. Der Kunde wird auf die Zahlungsseite von Stripe geleitet.
 *   3. Stripe meldet die erfolgreiche Zahlung an api/stripe-webhook.php. Erst diese Meldung
 *      zählt als „bezahlt“ – die Rückkehr des Kunden auf /auftrag/bezahlt/ beweist nichts.
 *
 * REGELN
 *   - Der Betrag kommt NIE aus dem Browser. Er wird hier aus api/preise.json berechnet –
 *     derselben Datei (config/preise.json), aus der die Website ihre Preise baut.
 *   - Die Schlüssel stehen NICHT im Repository. Der Deploy schreibt sie aus den
 *     GitHub-Secrets STRIPE_SECRET_KEY und STRIPE_WEBHOOK_SECRET in api/stripe-zugang.php
 *     (siehe scripts/stripe-zugang.mjs). Fehlt die Datei, ist die Online-Zahlung aus.
 *   - Welche Zahlungsarten erscheinen (Karte, PayPal, Apple Pay …), steuert allein das
 *     Stripe-Dashboard (Einstellungen → Zahlungen → Zahlungsmethoden).
 *
 * Diese Datei definiert nur Konstanten und Funktionen; ein direkter Aufruf gibt nichts aus.
 */

declare(strict_types=1);

const STRIPE_API          = 'https://api.stripe.com/v1/';
const STRIPE_API_VERSION  = '2025-03-31.basil';
const STRIPE_TIMEOUT      = 20;
/** Adresse, auf die Stripe den Kunden nach der Zahlung zurückschickt. */
const ZAHLUNG_BASIS_URL   = 'https://kfz-zulassungsprofis.de';
/** Toleranz für den Zeitstempel einer Webhook-Signatur (Schutz gegen wiederholte Meldungen). */
const WEBHOOK_TOLERANZ    = 300;

/**
 * Schlüssel aus api/stripe-zugang.php (vom Deploy geschrieben).
 * null = Online-Zahlung nicht eingerichtet.
 *
 * @return array{secret:string,webhook:string,modus:string}|null
 */
function stripeZugang(): ?array
{
    static $cache = false;
    if ($cache !== false) {
        return $cache;
    }
    $pfad = __DIR__ . '/stripe-zugang.php';
    $z = is_file($pfad) ? include $pfad : null;
    if (!is_array($z) || empty($z['secret']) || !is_string($z['secret'])) {
        return $cache = null;
    }
    $secret = $z['secret'];
    // Nur geheime Schlüssel (sk_) oder eingeschränkte Schlüssel (rk_) – ein versehentlich
    // eingetragener öffentlicher Schlüssel (pk_) würde jede Zahlung scheitern lassen.
    if (preg_match('/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/', $secret, $m) !== 1) {
        return $cache = null;
    }
    return $cache = [
        'secret'  => $secret,
        'webhook' => is_string($z['webhook'] ?? null) ? $z['webhook'] : '',
        'modus'   => $m[2],
    ];
}

/** Preisliste aus api/preise.json (Kopie von config/preise.json, beim Deploy abgelegt). */
function zahlungPreise(): ?array
{
    static $cache = false;
    if ($cache !== false) {
        return $cache;
    }
    $pfad = __DIR__ . '/preise.json';
    $daten = is_file($pfad) ? json_decode((string) file_get_contents($pfad), true) : null;
    return $cache = (is_array($daten) && is_array($daten['leistungen'] ?? null)) ? $daten : null;
}

/**
 * Berechnet den Betrag wie lib/pricing.ts → calculateOrderPrice().
 * null = Leistung unbekannt oder nicht online buchbar.
 *
 * @return array{positionen: list<array{name:string,cent:int}>, summe:int}|null
 */
function zahlungBerechnen(string $leistung, string $leistungsName, bool $schilder, bool $wunschkennzeichen): ?array
{
    $preise = zahlungPreise();
    if ($preise === null || preg_match('/^[a-z0-9-]{2,40}$/', $leistung) !== 1) {
        return null;
    }
    $cfg = $preise['leistungen'][$leistung] ?? null;
    if (!is_array($cfg) || !is_numeric($cfg['preis'] ?? null) || (float) $cfg['preis'] <= 0) {
        return null;
    }
    $cent = static fn ($euro): int => (int) round(((float) $euro) * 100);

    $positionen = [[
        'name' => $leistungsName !== '' ? $leistungsName : ucfirst($leistung),
        'cent' => $cent($cfg['preis']),
    ]];
    $zusatz = is_array($preise['zusatzleistungen'] ?? null) ? $preise['zusatzleistungen'] : [];
    if ($schilder && !empty($cfg['schilderMoeglich']) && is_numeric($zusatz['kennzeichenschilder']['preis'] ?? null)) {
        $positionen[] = [
            'name' => (string) ($zusatz['kennzeichenschilder']['bezeichnung'] ?? 'Kennzeichenschilder'),
            'cent' => $cent($zusatz['kennzeichenschilder']['preis']),
        ];
    }
    if ($wunschkennzeichen && !empty($cfg['wunschkennzeichenMoeglich']) && is_numeric($zusatz['wunschkennzeichen']['preis'] ?? null)) {
        $positionen[] = [
            'name' => (string) ($zusatz['wunschkennzeichen']['bezeichnung'] ?? 'Wunschkennzeichen-Service'),
            'cent' => $cent($zusatz['wunschkennzeichen']['preis']),
        ];
    }
    return [
        'positionen' => $positionen,
        'summe'      => array_sum(array_column($positionen, 'cent')),
    ];
}

/** 11800 → "118,00 €" */
function euroText(int $cent): string
{
    return number_format($cent / 100, 2, ',', '.') . ' €';
}

/**
 * Ein Aufruf der Stripe-API (form-encoded, ohne SDK). null bei Fehler, $fehler enthält
 * den Grund – für das Protokoll, nie für den Kunden.
 */
function stripeAufruf(string $methode, string $pfad, array $felder, string &$fehler, string $idempotenz = ''): ?array
{
    $zugang = stripeZugang();
    if ($zugang === null) {
        $fehler = 'kein Stripe-Zugang hinterlegt';
        return null;
    }
    if (!function_exists('curl_init')) {
        $fehler = 'PHP-Erweiterung curl fehlt';
        return null;
    }
    $url = STRIPE_API . ltrim($pfad, '/');
    $kopf = [
        'Authorization: Bearer ' . $zugang['secret'],
        'Stripe-Version: ' . STRIPE_API_VERSION,
    ];
    if ($idempotenz !== '') {
        $kopf[] = 'Idempotency-Key: ' . $idempotenz;
    }
    $ch = curl_init();
    $optionen = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => STRIPE_TIMEOUT,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_HTTPHEADER     => $kopf,
        CURLOPT_SSL_VERIFYPEER => true,
    ];
    if ($methode === 'POST') {
        $optionen[CURLOPT_URL] = $url;
        $optionen[CURLOPT_POST] = true;
        $optionen[CURLOPT_POSTFIELDS] = http_build_query($felder, '', '&');
    } else {
        $optionen[CURLOPT_URL] = $url . ($felder ? '?' . http_build_query($felder, '', '&') : '');
    }
    curl_setopt_array($ch, $optionen);
    $antwort = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $curlFehler = curl_error($ch);

    if (!is_string($antwort)) {
        $fehler = 'keine Verbindung zu Stripe: ' . $curlFehler;
        return null;
    }
    $daten = json_decode($antwort, true);
    if ($status < 200 || $status >= 300 || !is_array($daten)) {
        $meldung = is_array($daten) ? (string) ($daten['error']['message'] ?? '') : '';
        $fehler = 'Stripe HTTP ' . $status . ($meldung !== '' ? ': ' . $meldung : '');
        return null;
    }
    return $daten;
}

/**
 * Legt die Checkout-Sitzung für einen Auftrag an und liefert die Zahlungsadresse.
 * Die Referenz steht in client_reference_id und in den Metadaten von Sitzung und Zahlung –
 * so findet das Team jede Zahlung im Stripe-Dashboard über die Suche nach „KZP-…“.
 */
function checkoutAnlegen(string $referenz, array $preis, string $email, string &$fehler): ?string
{
    $felder = [
        'mode'                => 'payment',
        'locale'              => 'de',
        'client_reference_id' => $referenz,
        'success_url'         => ZAHLUNG_BASIS_URL . '/auftrag/bezahlt/?ref=' . rawurlencode($referenz) . '&session_id={CHECKOUT_SESSION_ID}',
        'cancel_url'          => ZAHLUNG_BASIS_URL . '/auftrag/bezahlt/?ref=' . rawurlencode($referenz) . '&abgebrochen=1',
        'metadata'            => ['referenz' => $referenz],
        'payment_intent_data' => [
            'description' => 'Auftrag ' . $referenz,
            'metadata'    => ['referenz' => $referenz],
        ],
        'line_items'          => [],
    ];
    foreach ($preis['positionen'] as $i => $p) {
        $felder['line_items'][$i] = [
            'quantity'   => 1,
            'price_data' => [
                'currency'     => 'eur',
                'unit_amount'  => $p['cent'],
                'product_data' => ['name' => mb_substr($p['name'], 0, 120)],
            ],
        ];
    }
    if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) !== false) {
        $felder['customer_email'] = $email;
    }
    // Gleiche Referenz → dieselbe Sitzung, falls die Anfrage doppelt ankommt.
    $sitzung = stripeAufruf('POST', 'checkout/sessions', $felder, $fehler, 'checkout-' . $referenz);
    $url = is_array($sitzung) ? ($sitzung['url'] ?? null) : null;
    if (!is_string($url) || strpos($url, 'https://') !== 0) {
        if ($fehler === '') {
            $fehler = 'Stripe hat keine Zahlungsadresse geliefert';
        }
        return null;
    }
    return $url;
}

/**
 * Prüft die Signatur einer Webhook-Meldung (Kopfzeile Stripe-Signature: t=…,v1=…).
 * Ohne gültige Signatur könnte jeder „bezahlt“ melden.
 */
function stripeSignaturGueltig(string $inhalt, string $kopfzeile, string $geheimnis, ?int $jetzt = null): bool
{
    if ($geheimnis === '' || $kopfzeile === '') {
        return false;
    }
    $zeit = null;
    $signaturen = [];
    foreach (explode(',', $kopfzeile) as $teil) {
        $paar = explode('=', trim($teil), 2);
        if (count($paar) !== 2) {
            continue;
        }
        if ($paar[0] === 't' && ctype_digit($paar[1])) {
            $zeit = (int) $paar[1];
        } elseif ($paar[0] === 'v1') {
            $signaturen[] = $paar[1];
        }
    }
    if ($zeit === null || $signaturen === []) {
        return false;
    }
    if (abs(($jetzt ?? time()) - $zeit) > WEBHOOK_TOLERANZ) {
        return false;
    }
    $erwartet = hash_hmac('sha256', $zeit . '.' . $inhalt, $geheimnis);
    foreach ($signaturen as $sig) {
        if (hash_equals($erwartet, $sig)) {
            return true;
        }
    }
    return false;
}
