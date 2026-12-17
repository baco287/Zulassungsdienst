<?php
/**
 * Startet die fertige Website (out/) mit Testpostfach und nachgestelltem Stripe und hält sie offen,
 * bis die Standardeingabe schließt. Steuerung zeilenweise als JSON, z. B. {"tu":"post"}.
 * Aufgerufen von browser-test.mjs; von Hand: php tests/bestellung/browser-server.php
 */
declare(strict_types=1);
require __DIR__ . '/umgebung.php';

$out = dirname(__DIR__, 2) . '/out';
if (!is_file($out . '/auftrag/index.html')) {
    fwrite(STDERR, "Bitte zuerst bauen: NEXT_PUBLIC_STRIPE=1 npm run build\n");
    exit(1);
}
$u = new Umgebung(8941, 8942, $out);
echo json_encode(['bereit' => true, 'adresse' => 'http://127.0.0.1:8941']) . "\n";
while (($zeile = fgets(STDIN)) !== false) {
    $b = json_decode($zeile, true) ?? [];
    $u->drosselLeeren();
    $antwort = match ($b['tu'] ?? '') {
        'post'     => array_map(static fn (array $m): array => array_diff_key($m, ['roh' => 1]), $u->post()),
        'stripe'   => $u->stripe((string) $b['abfrage']),
        'zugang'   => $u->stripeZugang((bool) $b['an']),
        'mailaus'  => $b['an'] ? touch($u->post . '/AUSFALL') : @unlink($u->post . '/AUSFALL'),
        default    => null,
    };
    echo json_encode($antwort) . "\n";
}
