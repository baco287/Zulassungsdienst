<?php
/**
 * Nachgestelltes Stripe für Tests: nimmt Checkout-Sitzungen an, liefert ihren Stand und lässt sich
 * von außen steuern. Läuft nur auf dem eigenen Rechner (php -S), nie auf dem Webspace.
 *
 *   /_steuer?aus=1|0             Stripe-Ausfall ein/aus
 *   /_steuer?sitzung=cs_…&status=complete|expired&zahlung=paid|unpaid
 *   /_steuer?liste=1             alle Sitzungen
 */
declare(strict_types=1);
$datei = getenv('STRIPE_NACHBAU_DATEI') ?: sys_get_temp_dir() . '/stripe-nachbau.json';
$d = is_file($datei) ? json_decode((string) file_get_contents($datei), true) : ['aus' => false, 'sitzungen' => [], 'schluessel' => []];
$pfad = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
header('Content-Type: application/json');
$ende = static function (int $status, array $antwort) use (&$d, $datei): never {
    file_put_contents($datei, json_encode($d), LOCK_EX);
    http_response_code($status);
    echo json_encode($antwort);
    exit;
};
if ($pfad === '/_steuer') {
    if (isset($_GET['aus'])) {
        $d['aus'] = $_GET['aus'] === '1';
    }
    if (isset($_GET['sitzung'])) {
        $d['sitzungen'][$_GET['sitzung']]['status'] = $_GET['status'];
        $d['sitzungen'][$_GET['sitzung']]['payment_status'] = $_GET['zahlung'];
    }
    $ende(200, $d);
}
if ($d['aus']) {
    $ende(503, ['error' => ['message' => 'Testausfall']]);
}
if (($_SERVER['HTTP_AUTHORIZATION'] ?? '') === '') {
    $ende(401, ['error' => ['message' => 'Kein Schlüssel']]);
}
if ($pfad === '/v1/checkout/sessions' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $k = (string) ($_SERVER['HTTP_IDEMPOTENCY_KEY'] ?? '');
    $abdruck = md5(json_encode($_POST));
    if ($k !== '' && isset($d['schluessel'][$k])) {
        // Wie das echte Stripe: gleicher Schlüssel mit anderen Angaben ist ein Fehler.
        $d['schluessel'][$k]['abdruck'] === $abdruck
            ? $ende(200, $d['sitzungen'][$d['schluessel'][$k]['id']])
            : $ende(400, ['error' => ['message' => 'Keys for idempotent requests can only be used with the same parameters']]);
    }
    $id = 'cs_test_' . bin2hex(random_bytes(16));
    $summe = array_sum(array_map(static fn (array $p): int => (int) $p['price_data']['unit_amount'] * (int) $p['quantity'], $_POST['line_items']));
    $d['sitzungen'][$id] = [
        'id' => $id, 'object' => 'checkout.session', 'status' => 'open', 'payment_status' => 'unpaid',
        'amount_total' => $summe, 'client_reference_id' => $_POST['client_reference_id'], 'metadata' => $_POST['metadata'],
        'customer_email' => $_POST['customer_email'] ?? null, 'success_url' => $_POST['success_url'], 'cancel_url' => $_POST['cancel_url'],
        'line_items' => $_POST['line_items'], 'url' => 'https://checkout.stripe.com/c/pay/' . $id,
    ];
    if ($k !== '') {
        $d['schluessel'][$k] = ['id' => $id, 'abdruck' => $abdruck];
    }
    $ende(200, $d['sitzungen'][$id]);
}
if ($pfad === '/v1/checkout/sessions') {
    $ende(200, ['object' => 'list', 'data' => []]);
}
if (preg_match('~^/v1/checkout/sessions/(cs_\w+)$~', $pfad, $m) && isset($d['sitzungen'][$m[1]])) {
    $ende(200, $d['sitzungen'][$m[1]]);
}
if (str_starts_with($pfad, '/v1/payment_intents/')) {
    $ende(200, ['id' => basename($pfad), 'metadata' => ['referenz' => str_replace('pi_', '', rawurldecode(basename($pfad)))]]);
}
$ende(404, ['error' => ['message' => 'No such resource']]);
