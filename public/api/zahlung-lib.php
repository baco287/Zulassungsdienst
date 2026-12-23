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
 *      zählt als „bezahlt“. Die Rückkehrseite /auftrag/bezahlt/ fragt den echten Stand über
 *      api/zahlung.php ab und behauptet nichts, was Stripe nicht bestätigt hat.
 *   4. Bricht der Kunde ab oder fällt Stripe aus, bleibt der Auftrag bestehen. Mit dem signierten
 *      Zahlungslink (zahlungToken) kann er jederzeit weiterbezahlen, zum Preis der Bestellung.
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

require_once __DIR__ . '/zahlung-speicher.php';

// Auftragsnummer, Fristen und Uhrzeiten in den E-Mails nach deutscher Zeit. Muss vor der ersten
// Datumsangabe stehen: Sonst bekommt derselbe Auftrag um eine Stunde versetzte Fristen, und Stripe
// lehnt eine wiederholte Anfrage als „andere Angaben“ ab.
date_default_timezone_set('Europe/Berlin');

const STRIPE_API          = 'https://api.stripe.com/v1/';
const STRIPE_API_VERSION  = '2025-03-31.basil';
const STRIPE_TIMEOUT      = 20;
/** Adresse, auf die Stripe den Kunden nach der Zahlung zurückschickt. */
const ZAHLUNG_BASIS_URL   = 'https://kfz-zulassungsprofis.de';
/** Toleranz für den Zeitstempel einer Webhook-Signatur (Schutz gegen wiederholte Meldungen). */
const WEBHOOK_TOLERANZ    = 300;
/** So lange lässt sich eine offene Bestellung über den Zahlungslink bezahlen (Tage). */
const ZAHLUNGSLINK_TAGE   = 14;

/**
 * Namen der online bezahlbaren Leistungen. Der Server nimmt den Namen NICHT aus dem Browser:
 * Sonst könnte jemand „Neuzulassung“ zum Preis der Abmeldung bestellen. Muss zu lib/services.ts
 * passen; tests/bestellung/regeln-test.php vergleicht beide.
 */
const LEISTUNG_NAMEN = [
    'neuzulassung'    => 'Neuzulassung',
    'ummeldung'       => 'Ummeldung',
    'abmeldung'       => 'Abmeldung',
    'wiederzulassung' => 'Wiederzulassung',
    'halterwechsel'   => 'Halterwechsel / Umschreibung',
    'adressaenderung' => 'Adressänderung',
];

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
 * @return array{leistung:string, positionen: list<array{name:string,cent:int}>, summe:int}|null
 */
function zahlungBerechnen(string $leistung, bool $schilder, bool $wunschkennzeichen): ?array
{
    $preise = zahlungPreise();
    if ($preise === null || !isset(LEISTUNG_NAMEN[$leistung])) {
        return null;
    }
    $cfg = $preise['leistungen'][$leistung] ?? null;
    if (!is_array($cfg) || !is_numeric($cfg['preis'] ?? null) || (float) $cfg['preis'] <= 0) {
        return null;
    }
    $cent = static fn ($euro): int => (int) round(((float) $euro) * 100);

    $positionen = [[
        'name' => LEISTUNG_NAMEN[$leistung],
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
        'leistung'   => $leistung,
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
    $test = testUmgebung('KZP_TEST_STRIPE');
    $url = ($test !== '' ? $test : STRIPE_API) . ltrim($pfad, '/');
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
 * Kürzel und Sollbetrag stehen ebenfalls in den Metadaten; der Webhook vergleicht sie mit
 * dem tatsächlich bezahlten Betrag. codes=ja heißt nur: Die Abmeldung kam mit allen Codes, die
 * Zahlungsbestätigung fragt sie nicht noch einmal ab. Die Codes selbst gehen nie an Stripe.
 *
 * @param array{leistung:string,positionen:list<array{name:string,cent:int}>,summe:int} $preis
 */
function checkoutAnlegen(string $referenz, array $preis, string $email, string &$fehler, int $versuch = 0, bool $codesDa = false): ?string
{
    $meta = [
        'referenz' => $referenz,
        'leistung' => (string) ($preis['leistung'] ?? ''),
        'soll'     => (string) $preis['summe'],
    ];
    if ($codesDa) {
        $meta['codes'] = 'ja';
    }
    $zurueck = ZAHLUNG_BASIS_URL . '/auftrag/bezahlt/?ref=' . rawurlencode($referenz);
    $token = zahlungToken($referenz, $preis);
    $felder = [
        'mode'                => 'payment',
        'locale'              => 'de',
        'client_reference_id' => $referenz,
        'success_url'         => $zurueck . '&session_id={CHECKOUT_SESSION_ID}',
        'cancel_url'          => $zurueck . '&abgebrochen=1' . ($token !== '' ? '#z=' . $token : ''),
        'metadata'            => $meta,
        'payment_intent_data' => [
            'description' => 'Auftrag ' . $referenz,
            'metadata'    => $meta,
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
    // Gleicher Auftrag, gleicher Versuch, gleicher Betrag → dieselbe Sitzung, falls die Anfrage
    // doppelt ankommt. Ohne Speicher trennt der Tag die Versuche (Sitzungen gelten 24 Stunden).
    $schluessel = 'checkout-' . $referenz . '-' . $preis['summe'] . '-'
        . ($versuch > 0 ? $versuch : date('Ymd')) . ($email !== '' ? '-m' : '');
    $sitzung = stripeAufruf('POST', 'checkout/sessions', $felder, $fehler, $schluessel);
    $url = is_array($sitzung) ? ($sitzung['url'] ?? null) : null;
    if (!is_string($url) || strpos($url, 'https://') !== 0) {
        if ($fehler === '') {
            $fehler = 'Stripe hat keine Zahlungsadresse geliefert';
        }
        zsMerke($referenz, 'offen', $preis['summe'], '', $versuch);
        return null;
    }
    zsMerke($referenz, 'offen', $preis['summe'], (string) ($sitzung['id'] ?? ''), $versuch);
    return $url;
}

/**
 * Zahlungslink einer Bestellung: Auftragsnummer und Preis, mit einem Geheimwert signiert.
 * Wer den Link hat, kann genau diesen Auftrag zu genau diesem Preis bezahlen – mehr nicht.
 * Er enthält keine Personendaten. '' = kein Geheimwert vorhanden (dann gibt es keinen Link).
 */
function zahlungToken(string $referenz, array $preis): string
{
    $geheim = zahlungGeheimwert();
    if ($geheim === '' || preg_match('/-(\d{8})-/', $referenz, $m) !== 1) {
        return '';
    }
    // Frist ab dem Bestelltag statt ab jetzt: Derselbe Auftrag ergibt immer denselben Link. Das ist
    // nötig, weil Stripe eine wiederholte Anfrage nur mit unveränderten Angaben annimmt.
    $frist = (int) strtotime($m[1] . ' +' . (ZAHLUNGSLINK_TAGE + 1) . ' days');
    $inhalt = base64url(json_encode([
        'r' => $referenz,
        'l' => (string) ($preis['leistung'] ?? ''),
        'p' => array_map(static fn (array $p): array => [$p['name'], $p['cent']], $preis['positionen']),
        'x' => $frist,
    ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    return $inhalt . '.' . base64url(hash_hmac('sha256', $inhalt, $geheim, true));
}

/**
 * Prüft einen Zahlungslink. null = gefälscht, beschädigt oder abgelaufen.
 *
 * @return array{referenz:string,preis:array{leistung:string,positionen:list<array{name:string,cent:int}>,summe:int}}|null
 */
function zahlungTokenLesen(string $token): ?array
{
    $geheim = zahlungGeheimwert();
    $teile = explode('.', $token);
    if ($geheim === '' || count($teile) !== 2 || strlen($token) > 2000) {
        return null;
    }
    if (!hash_equals(base64url(hash_hmac('sha256', $teile[0], $geheim, true)), $teile[1])) {
        return null;
    }
    $d = json_decode((string) base64_decode(strtr($teile[0], '-_', '+/'), true), true);
    if (!is_array($d) || !is_array($d['p'] ?? null) || $d['p'] === [] || (int) ($d['x'] ?? 0) < time()) {
        return null;
    }
    $positionen = array_map(static fn (array $p): array => ['name' => (string) $p[0], 'cent' => (int) $p[1]], $d['p']);
    return ['referenz' => (string) $d['r'], 'preis' => [
        'leistung'   => (string) $d['l'],
        'positionen' => $positionen,
        'summe'      => array_sum(array_column($positionen, 'cent')),
    ]];
}

/** Geheimwert für Signaturen, abgeleitet aus dem Mailzugang (liegt nur auf dem Server). */
function zahlungGeheimwert(): string
{
    require_once __DIR__ . '/mail-lib.php';
    $z = mailZugang();
    return $z === null ? '' : hash_hmac('sha256', 'kzp-zahlungslink-v1', $z['pass']);
}

function base64url(string $roh): string
{
    return rtrim(strtr(base64_encode($roh), '+/', '-_'), '=');
}

/** Stand einer Checkout-Sitzung in unseren Worten. */
function sitzungStand(array $sitzung): string
{
    $zahlung = (string) ($sitzung['payment_status'] ?? '');
    if ($zahlung === 'paid' || $zahlung === 'no_payment_required') {
        return 'bezahlt';
    }
    return match ((string) ($sitzung['status'] ?? '')) {
        'complete' => 'wartet',      // Zahlungsart mit Verzögerung, Geld ist unterwegs
        'expired'  => 'abgelaufen',
        default    => 'offen',
    };
}

/** Gehört die Referenz zu dieser Website? (autoabmelden-online.de nutzt dasselbe Stripe-Konto: ABM-…) */
function eigeneReferenz(string $referenz): bool
{
    return preg_match('/^(KZP|DZ)-\d{8}-[A-Z0-9]{4}$/', $referenz) === 1;
}

/**
 * Eine Zeile je Zahlungsereignis, außerhalb des Web-Ordners (Kontowurzel/formular-protokoll/),
 * ohne Namen oder Kontaktdaten – nur Referenz, Ereignis, Betrag, Ergebnis.
 */
function zahlungsProtokoll(string $referenz, string $ergebnis): void
{
    $zeile = date('c') . "\t" . $referenz . "\tzahlung\t"
        . mb_substr((string) preg_replace('/[\r\n\t]+/', ' ', $ergebnis), 0, 300) . "\n";
    $test = testUmgebung('KZP_ZAHLUNG_DIR');
    foreach ([$test !== '' ? $test : dirname(__DIR__, 2) . '/formular-protokoll', sys_get_temp_dir()] as $dir) {
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
        }
        if (is_dir($dir) && is_writable($dir)
            && @file_put_contents($dir . '/zahlung-' . date('Y-m') . '.log', $zeile, FILE_APPEND | LOCK_EX) !== false) {
            return;
        }
    }
}

/** Anschluss des Besuchers als Prüfwert für die Drossel – die IP-Adresse selbst wird nie gespeichert. */
function anschlussWert(string $zweck): string
{
    return $zweck . ':' . hash_hmac('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? ''), zahlungGeheimwert() ?: date('Ymd'));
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
