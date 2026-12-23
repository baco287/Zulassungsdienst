<?php
/**
 * Conversion-Auswertung für das Dashboard (Seite „Conversion“).
 *
 * Eine Zeile je Besuch (Session) mit den erreichten Stufen, daraus Trichter nach Quelle, Gerät,
 * Leistung und Einstiegsseite. Alles ohne Namen, Kontaktdaten, Fahrzeugdaten oder Auftragsnummern:
 * Die Tabelle events enthält so etwas nicht (siehe docs/TRACKING.md).
 *
 * Begriffe, wie sie das Dashboard zeigt:
 *   Bestellung = Auftrag mit Festpreis, beim Team eingegangen (order_confirmed_server)
 *   Anfrage    = Angebotsanfrage eines Betriebs (b2b_confirmed_server)
 *   Bezahlt    = Stripe hat den Zahlungseingang bestätigt (payment_confirmed_server). Zahlungen sind
 *                bewusst nicht mit dem Besuch verknüpft (api/stripe-webhook.php) und stehen deshalb nur
 *                als Summe, nicht je Quelle.
 *   Erledigte Zulassungen zählt die Website nicht: Dafür fehlt die Auftragsverfolgung.
 *
 * „Vermutlich automatisch“: Besuche am Computer ohne Herkunft, mit einer einzigen Seite, ohne jede
 * Handlung und kürzer als 5 Sekunden. Das sind fast immer Prüfprogramme und Crawler, die das
 * Zählskript ausführen. Sie stehen getrennt und zählen in keiner Quote mit. Die Regel ist eine
 * Schätzung; die Zahl steht deshalb sichtbar daneben.
 */

declare(strict_types=1);

/** Quellengruppe eines Besuchs aus den Angaben von session_start. */
function kzp_quellengruppe(array $m): string
{
    $quelle = strtolower((string) ($m['utm_source'] ?? ''));
    $medium = strtolower((string) ($m['utm_medium'] ?? ''));
    $ref = strtolower((string) ($m['ref'] ?? ''));
    $clid = strtolower((string) ($m['clid'] ?? ''));
    if (str_contains($quelle, 'meta') || $clid === 'meta' || ($medium === 'paid_social')) {
        return 'Meta-Werbung';
    }
    if (str_contains($quelle, 'google-ads') || $clid === 'google' || $medium === 'cpc') {
        return 'Google-Werbung';
    }
    if (preg_match('/(^|\.)google\.|googlequicksearchbox/', $ref) === 1) {
        return 'Google-Suche';
    }
    if (preg_match('/chatgpt|openai|perplexity|gemini|copilot|claude\.ai/', $ref . ' ' . $quelle) === 1) {
        return 'KI-Assistenten';
    }
    if (preg_match('/bing|duckduckgo|ecosia|yahoo|qwant|startpage|web\.de|t-online/', $ref . ' ' . $quelle) === 1) {
        return 'Andere Suchmaschinen';
    }
    if (preg_match('/instagram|facebook|^ig$|youtube|tiktok|whatsapp/', $ref . ' ' . $quelle) === 1 || $medium === 'social') {
        return 'Social Media (ohne Werbung)';
    }
    if ($ref === '' && $quelle === '') {
        return 'Direkt / ohne Herkunft';
    }
    return 'Andere Websites';
}

/** Median einer Zahlenliste, null bei leerer Liste. */
function kzp_median(array $werte): ?int
{
    if (!$werte) {
        return null;
    }
    sort($werte);
    $n = count($werte);
    return (int) round($n % 2 ? $werte[intdiv($n, 2)] : ($werte[$n / 2 - 1] + $werte[$n / 2]) / 2);
}

/** Stufen des Trichters, in dieser Reihenfolge. */
const KZP_CONV_STUFEN = [
    'besuche'     => 'Besuche',
    'bestellseite'=> 'Bestellseite geöffnet',
    'begonnen'    => 'Leistung gewählt',
    'details'     => 'Nach der Leistung weiter',
    'letzter'     => 'Schritt Prüfen und bezahlen',
    'abgeschickt' => '„Bestellen“ getippt',
    'bestellt'    => 'Bestellung eingegangen',
    'zahlung'     => 'Zur Zahlung weitergeleitet',
];

function kzp_conversion(PDO $pdo, string $from): array
{
    $st = $pdo->prepare("SELECT session_id,
            MIN(created_at) AS t0, MAX(created_at) AS t1, MAX(device) AS device,
            SUM(event = 'page_view') AS seiten,
            SUM(event NOT IN ('session_start','page_view','page_leave','js_error','price_box_view')) AS handlungen,
            MAX(event = 'page_view' AND path LIKE '/auftrag/%') AS bestellseite,
            MAX(event = 'cta_click') AS cta,
            MAX(event IN ('order_start','service_selected') AND path LIKE '/auftrag/%') AS begonnen,
            MAX((event = 'order_step' AND step >= 2) OR (event = 'service_selected' AND meta LIKE '%deeplink%')) AS details,
            MAX(event = 'order_step' AND step >= " . KZP_LETZTER_SCHRITT . ") AS letzter,
            MAX(event = 'order_submit_attempt') AS abgeschickt,
            MAX(event = 'order_confirmed_server') AS bestellt,
            MAX(event = 'b2b_confirmed_server') AS anfrage,
            MAX(event = 'payment_redirect') AS zahlung,
            MAX(event = 'contact_click' AND (meta LIKE '%\"type\":\"whatsapp\"%' OR meta LIKE '%\"type\":\"tel\"%')) AS kontakt,
            MAX(event = 'contact_click' AND path LIKE '/auftrag/%' AND (meta LIKE '%\"type\":\"whatsapp\"%' OR meta LIKE '%\"type\":\"tel\"%')) AS kontakt_formular,
            MIN(CASE WHEN event IN ('order_start','service_selected') AND path LIKE '/auftrag/%' THEN created_at END) AS t_start,
            MIN(CASE WHEN event = 'order_confirmed_server' THEN created_at END) AS t_bestellt,
            MAX(CASE WHEN event = 'session_start' THEN meta END) AS herkunft
        FROM events
        WHERE session_id != '' AND created_at >= :from
        GROUP BY session_id
        LIMIT 100000");
    $st->execute([':from' => $from]);
    $zeilen = $st->fetchAll();

    // Leistung je Besuch: die bestellte, sonst die zuletzt gewählte.
    $leistung = [];
    $q = $pdo->prepare("SELECT session_id, service, event FROM events
                        WHERE service != '' AND session_id != '' AND created_at >= :from
                          AND event IN ('service_selected','order_start','order_step','order_confirmed_server')
                        ORDER BY id");
    $q->execute([':from' => $from]);
    foreach ($q->fetchAll() as $r) {
        $sid = $r['session_id'];
        $fest = $r['event'] === 'order_confirmed_server';
        if ($fest || empty($leistung[$sid]['fest'])) {
            $leistung[$sid] = ['slug' => (string) $r['service'], 'fest' => $fest];
        }
    }

    $leer = array_fill_keys(array_keys(KZP_CONV_STUFEN), 0) + ['kontakt' => 0, 'kontaktFormular' => 0, 'anfrage' => 0];
    $gesamt = $leer;
    $quellen = $geraete = $leistungen = $einstiege = [];
    $automatisch = 0;
    $dauerBestellung = [];
    $dauerLetzter = [];

    foreach ($zeilen as $z) {
        $m = json_decode((string) ($z['herkunft'] ?? ''), true);
        $m = is_array($m) ? $m : [];
        $gruppe = kzp_quellengruppe($m);
        $sekunden = max(0, strtotime((string) $z['t1']) - strtotime((string) $z['t0']));
        if ($gruppe === 'Direkt / ohne Herkunft' && $z['device'] === 'desktop' && (int) $z['seiten'] <= 1
            && (int) $z['handlungen'] === 0 && $sekunden < 5) {
            $automatisch++;
            continue;
        }

        $werte = [
            'besuche'      => 1,
            'bestellseite' => (int) $z['bestellseite'] > 0 ? 1 : 0,
            'begonnen'     => (int) $z['begonnen'] > 0 ? 1 : 0,
            'details'      => (int) $z['details'] > 0 ? 1 : 0,
            'letzter'      => (int) $z['letzter'] > 0 ? 1 : 0,
            'abgeschickt'  => (int) $z['abgeschickt'] > 0 ? 1 : 0,
            'bestellt'     => (int) $z['bestellt'] > 0 ? 1 : 0,
            'zahlung'      => (int) $z['zahlung'] > 0 ? 1 : 0,
            'kontakt'      => (int) $z['kontakt'] > 0 ? 1 : 0,
            'kontaktFormular' => (int) $z['kontakt_formular'] > 0 ? 1 : 0,
            'anfrage'      => (int) $z['anfrage'] > 0 ? 1 : 0,
        ];
        // Wer bestellt hat, hat jede Stufe davor erreicht – auch wenn ein Ereignis fehlt (z. B. Werbeblocker).
        if ($werte['bestellt']) {
            foreach (['bestellseite', 'begonnen', 'details', 'letzter', 'abgeschickt'] as $k) {
                $werte[$k] = 1;
            }
        }

        $einstieg = (string) ($m['landing'] ?? '');
        $einstieg = preg_replace('/[?#].*$/', '', $einstieg) ?? '';
        $einstieg = $einstieg === '' ? '(unbekannt)' : mb_substr($einstieg, 0, 120);
        $slug = $leistung[$z['session_id']]['slug'] ?? '';
        $geraet = (string) ($z['device'] ?: 'unbekannt');

        $addiere = static function (array &$gruppen, string $name) use ($werte, $leer): void {
            $gruppen[$name] ??= $leer;
            foreach ($werte as $k => $v) {
                $gruppen[$name][$k] += $v;
            }
        };
        foreach ($werte as $k => $v) {
            $gesamt[$k] += $v;
        }
        $addiere($quellen, $gruppe);
        $addiere($geraete, $geraet);
        $addiere($einstiege, $einstieg);
        if ($slug !== '' && $werte['begonnen']) {
            $addiere($leistungen, $slug);
        }

        if ($z['t_start'] && $z['t_bestellt']) {
            $dauerBestellung[] = max(0, strtotime((string) $z['t_bestellt']) - strtotime((string) $z['t_start']));
        }
    }

    // Wie lange bleiben Besucher im letzten Schritt, wenn sie nicht bestellen?
    $q = $pdo->prepare("SELECT session_id, MIN(created_at) AS t_letzter,
                               (SELECT MAX(e2.created_at) FROM events e2 WHERE e2.session_id = e.session_id) AS t_ende,
                               (SELECT COUNT(*) FROM events e3 WHERE e3.session_id = e.session_id
                                  AND e3.event IN ('order_submit_attempt','order_confirmed_server')) AS weiter
                        FROM events e
                        WHERE event = 'order_step' AND step >= " . KZP_LETZTER_SCHRITT . " AND session_id != '' AND created_at >= :from
                        GROUP BY session_id");
    $q->execute([':from' => $from]);
    foreach ($q->fetchAll() as $r) {
        if ((int) $r['weiter'] === 0) {
            $dauerLetzter[] = max(0, strtotime((string) $r['t_ende']) - strtotime((string) $r['t_letzter']));
        }
    }

    // Wo hören Besucher auf? Schritt und zuletzt angetipptes Feld (nur die Kennung, nie der Inhalt).
    $abbruch = [];
    $q = $pdo->prepare("SELECT step, meta FROM events WHERE event = 'order_abandon' AND created_at >= :from LIMIT 20000");
    $q->execute([':from' => $from]);
    foreach ($q->fetchAll() as $r) {
        $m = json_decode((string) $r['meta'], true);
        $feld = is_array($m) && is_string($m['fields'] ?? null) && $m['fields'] !== '' ? $m['fields'] : '(kein Feld angetippt)';
        $k = (int) $r['step'] . '|' . $feld;
        $abbruch[$k] = ($abbruch[$k] ?? 0) + 1;
    }
    arsort($abbruch);
    $abbruchFelder = [];
    foreach (array_slice($abbruch, 0, 15, true) as $k => $n) {
        [$schritt, $feld] = explode('|', (string) $k, 2);
        $abbruchFelder[] = ['schritt' => (int) $schritt, 'feld' => $feld, 'anzahl' => $n];
    }

    // Bezahlte Bestellungen (ohne Verbindung zum Besuch)
    $bezahlt = ['anzahl' => 0, 'cent' => 0, 'jeLeistung' => []];
    $q = $pdo->prepare("SELECT service, meta FROM events WHERE event = 'payment_confirmed_server' AND created_at >= :from");
    $q->execute([':from' => $from]);
    foreach ($q->fetchAll() as $r) {
        $m = json_decode((string) $r['meta'], true);
        $cent = is_array($m) ? (int) ($m['cent'] ?? 0) : 0;
        $bezahlt['anzahl']++;
        $bezahlt['cent'] += $cent;
        $s = (string) $r['service'] ?: 'unbekannt';
        $bezahlt['jeLeistung'][$s] ??= ['anzahl' => 0, 'cent' => 0];
        $bezahlt['jeLeistung'][$s]['anzahl']++;
        $bezahlt['jeLeistung'][$s]['cent'] += $cent;
    }

    $liste = function (array $gruppen, int $min = 1, int $max = 50): array {
        $aus = [];
        foreach ($gruppen as $name => $w) {
            if ($w['besuche'] >= $min) {
                $aus[] = ['name' => (string) $name] + $w;
            }
        }
        usort($aus, fn ($a, $b) => [$b['bestellt'], $b['besuche']] <=> [$a['bestellt'], $a['besuche']]);
        return array_slice($aus, 0, $max);
    };

    return [
        'stufen'          => KZP_CONV_STUFEN,
        'gesamt'          => $gesamt,
        'automatisch'     => $automatisch,
        'quellen'         => $liste($quellen),
        'geraete'         => $liste($geraete),
        'leistungen'      => $liste($leistungen),
        'einstiege'       => $liste($einstiege, 3, 25),
        'dauer'           => [
            'bestellungMedianSek' => kzp_median($dauerBestellung),
            'bestellungN'         => count($dauerBestellung),
            'letzterOhneBestellungMedianSek' => kzp_median($dauerLetzter),
            'letzterOhneBestellungN'         => count($dauerLetzter),
        ],
        'bezahlt'         => $bezahlt,
        'abbruchFelder'   => $abbruchFelder,
    ];
}
