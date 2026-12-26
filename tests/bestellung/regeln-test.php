<?php
/**
 * Prüft die Bestellstrecke auf dem Server: Bestellung, Zahlung, Abbruch, Ausfall, doppelte
 * Meldungen, Erstattung und Kundenmails. Aufruf: php tests/bestellung/regeln-test.php
 * Alles nachgestellt (siehe umgebung.php): kein Netz, kein Geld, keine echten E-Mails.
 */
declare(strict_types=1);

require __DIR__ . '/../assistent/hilfe.php';
require __DIR__ . '/umgebung.php';

$u = new Umgebung();
$projekt = dirname(__DIR__, 2);
$preise = json_decode((string) file_get_contents($projekt . '/config/preise.json'), true);
$cent = static fn (string $l): int => (int) round($preise['leistungen'][$l]['preis'] * 100);
$euro = static fn (int $c): string => number_format($c / 100, 2, ',', '.') . ' €';
$schilder = (int) round($preise['zusatzleistungen']['kennzeichenschilder']['preis'] * 100);

/** Gültige Codes und Fahrgestellnummer für eine Abmeldung (ohne I, i, l, O, o bzw. I, O, Q). */
$codesAbm = ['codes_fuer' => 'abmeldung', 'code_vorne' => 'Ab3', 'code_hinten' => 'x7K', 'code_schein' => 'Ab3x7K9', 'code_fin' => 'WVWZZZ1KZ6W123456'];
$bestellung = static fn (array $extra = []): array => $extra + [
    'kind' => 'auftrag', 'service' => 'Abmeldung', 'audience' => 'Privatkunde', 'name' => 'Erika Muster',
    'email' => 'erika@example.test', 'phone' => '0170 1234567', 'consent' => 'ja', 'startedAt' => (string) (time() - 60),
    'website' => '', 'zahlung' => 'online', 'leistung' => 'neuzulassung', 'schilder' => 'lieferung',
    'wunschkennzeichen' => 'nein', 'sofortbeginn' => 'ja', 'vorgang' => bin2hex(random_bytes(16)),
];

abschnitt('Stammdaten stimmen überein');
$services = (string) file_get_contents($projekt . '/lib/services.ts');
$lib = (string) file_get_contents($projekt . '/public/api/zahlung-lib.php');
foreach ($preise['leistungen'] as $slug => $_) {
    preg_match('/slug: "' . $slug . '",\s*name: "([^"]+)"/', $services, $m);
    enthaelt("'" . ($m[1] ?? '???') . "'", $lib, "Name von $slug wie in lib/services.ts");
}
$site = (string) file_get_contents($projekt . '/lib/site.ts');
$km = (string) file_get_contents($projekt . '/public/api/kundenmail-lib.php');
foreach (['phoneDisplay', 'hours', 'legalName', 'street', 'zipCity', 'register', 'responsible'] as $feld) {
    preg_match('/' . $feld . ': "([^"]+)"/', $site, $m);
    enthaelt($m[1] ?? '???', $km, "Kundenmail: $feld wie in lib/site.ts");
}
preg_match('/ERSTATTUNG_KURZ =\s*"([^"]+)"/', (string) file_get_contents($projekt . '/lib/payment.ts'), $m);
enthaelt(str_replace('Kann Ihr Auftrag', 'Kann Ihr Auftrag', $m[1] ?? '???'), $km, 'Erstattungszusage wortgleich mit lib/payment.ts');

abschnitt('Bestellung mit Online-Zahlung');
[$st, $a] = $u->sende('/api/auftrag.php', $bestellung());
gleich(200, $st, 'angenommen');
$ref = (string) ($a['reference'] ?? '');
pruefe(preg_match('/^KZP-\d{8}-[A-Z0-9]{4}$/', $ref) === 1, 'Auftragsnummer vergeben');
pruefe(str_starts_with((string) ($a['checkoutUrl'] ?? ''), 'https://checkout.stripe.com/'), 'Zahlungsseite geliefert');
$link = (string) ($a['zahlungslink'] ?? '');
pruefe($link !== '', 'Zahlungslink geliefert');
usleep(300000);
$post = $u->post();
gleich(['info@kfz-zulassungsprofis.de', 'erika@example.test'], array_column($post, 'an'), 'je eine Mail an Team und Kunde');
enthaelt('Neuzulassung', $post[0]['betreff'], 'Leistung kommt vom Server, nicht aus dem Browser („Abmeldung“)');
enthaelt($euro($cent('neuzulassung') + $schilder), $post[0]['text'], 'Teammail nennt den Endpreis');
enthaelt('Ihre Bestellung ' . $ref . ' ist eingegangen', $post[1]['betreff'], 'Betreff der Bestätigung');
foreach (['Guten Tag Erika Muster', $euro($cent('neuzulassung')), $euro($cent('neuzulassung') + $schilder), '#z=' . $link, '/unterlagen/?ref=' . $ref, 'Widerrufs', 'HRB 289458 B'] as $t) {
    enthaelt($t, $post[1]['text'], 'Bestätigung enthält „' . mb_substr($t, 0, 40) . '“');
}
enthaelt('Reply-To: KFZ-Zulassungsprofis <info@kfz-zulassungsprofis.de>', $post[1]['roh'], 'Antworten gehen an das Team');
gleich([1, 1], [substr_count($post[1]['html'], '<img'), substr_count($post[1]['html'], '<img src="cid:logo@kfz-zulassungsprofis.de"')], 'einziges Bild ist das beiliegende Logo, kein Zählpixel');
pruefe(preg_match('~Content-ID: <logo@kfz-zulassungsprofis\.de>\r\n[^\r]+\r\n\r\n([A-Za-z0-9+/=\r\n]+)~', $post[1]['roh'], $m) === 1
    && base64_decode($m[1]) === file_get_contents($projekt . '/public/api/mail-logo.png'), 'Logo liegt der Mail vollständig bei');
$chat = 'https://wa.me/491791528205?text=' . rawurlencode('Hallo KFZ-Zulassungsprofis, hier sind meine Unterlagen zum Auftrag ' . $ref . '.');
enthaelt($chat, $post[1]['text'], 'Unterlagen per WhatsApp mit Auftragsnummer (Textfassung)');
enthaelt('href="' . $chat . '"', $post[1]['html'], 'Unterlagen per WhatsApp mit Auftragsnummer (HTML)');
$sitzung = array_key_last($u->stripe('liste=1')['sitzungen']);
$s = $u->stripe('liste=1')['sitzungen'][$sitzung];
gleich($cent('neuzulassung') + $schilder, $s['amount_total'], 'Stripe bekommt den richtigen Betrag');
gleich('neuzulassung', $s['metadata']['leistung'], 'Kürzel steht bei Stripe');
pruefe(!isset($s['metadata']['codes']), 'Zulassung: kein Merker „Codes liegen vor“');

abschnitt('Rückkehr und Zahlungsmeldung');
[, $a] = $u->sende('/api/zahlung.php', ['session_id' => $sitzung]);
gleich('offen', $a['stand'] ?? '', 'vor der Zahlung heißt es „offen“');
$u->stripe("sitzung=$sitzung&status=complete&zahlung=paid");
[, $a] = $u->sende('/api/zahlung.php', ['session_id' => $sitzung]);
gleich('bezahlt', $a['stand'] ?? '', 'nach der Zahlung „bezahlt“');
pruefe(!str_contains(json_encode($a), 'erika') && !str_contains(json_encode($a), 'Muster'), 'Antwort ohne Personendaten');
$obj = $u->stripe('liste=1')['sitzungen'][$sitzung] + ['customer_details' => ['email' => 'erika@example.test']];
[$st] = $u->melde('checkout.session.completed', $obj, 'evt_1');
gleich(200, $st, 'Meldung angenommen');
$post = $u->post();
gleich(2, count($post), 'Team und Kunde bekommen je eine Mail');
enthaelt('Bezahlt: ' . $ref, $post[0]['betreff'], 'Team: „Bezahlt“');
enthaelt('Zahlung erhalten: ' . $ref, $post[1]['betreff'], 'Kunde: „Zahlung erhalten“');
enthaelt($chat, $post[1]['text'], 'Zahlungsbestätigung nennt beide Wege für die Unterlagen');
[$st] = $u->melde('checkout.session.completed', $obj, 'evt_1');
gleich([200, 0], [$st, count($u->post())], 'dieselbe Meldung noch einmal: keine zweite Mail');
[$st, $a] = $u->sende('/api/zahlung.php', ['z' => $link, 'aktion' => 'bezahlen']);
gleich('bezahlt', $a['stand'] ?? '', 'bezahlter Auftrag lässt sich nicht noch einmal bezahlen');
pruefe(!isset($a['checkoutUrl']), 'keine neue Zahlungsseite');
$u->melde('checkout.session.completed', ['id' => 'cs_test_zweite123456'] + $obj, 'evt_2');
enthaelt('DOPPELT BEZAHLT', $u->post()[0]['betreff'] ?? '', 'zweite Zahlung desselben Auftrags fällt auf');
$u->melde('checkout.session.expired', ['payment_status' => 'unpaid'] + $obj, 'evt_3');
gleich(0, count($u->post()), 'verspätetes „abgelaufen“ ändert einen bezahlten Auftrag nicht');

abschnitt('Falsche und fremde Meldungen');
gleich(400, $u->melde('checkout.session.completed', $obj, 'evt_x', true, 'whsec_falsch')[0], 'falsche Signatur abgelehnt');
[$st, $a] = $u->melde('checkout.session.completed', ['client_reference_id' => 'ABM-20261217-AB2C'] + $obj);
gleich([200, 0], [$st, count($u->post())], 'Meldungen von autoabmelden-online.de werden übergangen');
$obj2 = ['id' => 'cs_test_betrag1234567', 'client_reference_id' => 'KZP-20261217-BETR', 'amount_total' => 100, 'metadata' => ['referenz' => 'KZP-20261217-BETR', 'leistung' => 'abmeldung', 'soll' => '3400']] + $obj;
$u->melde('checkout.session.completed', $obj2);
$post = $u->post();
enthaelt('BETRAG PRÜFEN', $post[0]['betreff'] ?? '', 'abweichender Betrag fällt auf');
enthaelt('Fahrzeugschein mit freigelegtem Sicherheitscode', $post[1]['text'] ?? '', 'Abmeldung ohne Merker (Bestellung von vor dem 22.12.2026): Zahlungsmail nennt die Codes weiter');
touch($u->post . '/AUSFALL');
gleich(500, $u->melde('checkout.session.completed', ['client_reference_id' => 'KZP-20261217-MAIL', 'id' => 'cs_test_mail12345678'] + $obj, 'evt_mail')[0], 'Mailausfall: Stripe soll wiederholen');
unlink($u->post . '/AUSFALL');
gleich(200, $u->melde('checkout.session.completed', ['client_reference_id' => 'KZP-20261217-MAIL', 'id' => 'cs_test_mail12345678'] + $obj, 'evt_mail')[0], 'Wiederholung wird verarbeitet');
gleich(2, count($u->post()), 'und zugestellt');

abschnitt('Abbruch und Fortsetzen');
[, $a] = $u->sende('/api/auftrag.php', $bestellung(['leistung' => 'abmeldung', 'schilder' => 'lieferung'] + $codesAbm));
$u->post();
$link2 = $a['zahlungslink'];
$sitzung2 = array_key_last($u->stripe('liste=1')['sitzungen']);
gleich($cent('abmeldung'), $u->stripe('liste=1')['sitzungen'][$sitzung2]['amount_total'], 'Schilder werden bei der Abmeldung nicht berechnet');
enthaelt('#z=' . $link2, $u->stripe('liste=1')['sitzungen'][$sitzung2]['cancel_url'], 'Abbruch führt zum Fortsetzen');
[, $b] = $u->sende('/api/zahlung.php', ['z' => $link2, 'aktion' => 'bezahlen']);
gleich($a['checkoutUrl'], $b['checkoutUrl'] ?? '', 'offene Zahlungsseite wird wiederverwendet');
$u->stripe("sitzung=$sitzung2&status=expired&zahlung=unpaid");
[, $b] = $u->sende('/api/zahlung.php', ['z' => $link2, 'aktion' => 'bezahlen']);
pruefe(isset($b['checkoutUrl']) && $b['checkoutUrl'] !== $a['checkoutUrl'], 'abgelaufene Seite: neue Zahlungsseite');
gleich($cent('abmeldung'), end($u->stripe('liste=1')['sitzungen'])['amount_total'] ?? 0, 'gleicher Preis wie bei der Bestellung');
gleich(410, $u->sende('/api/zahlung.php', ['z' => substr($link2, 0, -3) . 'AAA', 'aktion' => 'bezahlen'])[0], 'veränderter Link wird abgelehnt');
$teile = explode('.', $link2);
$gefaelscht = rtrim(strtr(base64_encode(str_replace((string) $cent('abmeldung'), '100', (string) base64_decode(strtr($teile[0], '-_', '+/')))), '+/', '-_'), '=') . '.' . $teile[1];
gleich(410, $u->sende('/api/zahlung.php', ['z' => $gefaelscht, 'aktion' => 'bezahlen'])[0], 'Link mit geändertem Preis wird abgelehnt');
gleich(410, $u->sende('/api/zahlung.php', ['ref' => $ref])[0], 'die Auftragsnummer allein öffnet nichts');
$ref2 = $a['reference'];
$u->melde('checkout.session.expired', ['id' => 'cs_test_unbekannt12345', 'client_reference_id' => $ref2, 'amount_total' => 3400, 'payment_status' => 'unpaid', 'metadata' => []]);
gleich(0, count($u->post()), 'überholte Zahlungsseite löst keine Meldung aus');
$neu = array_key_last($u->stripe('liste=1')['sitzungen']);
$u->melde('checkout.session.expired', ['id' => $neu, 'client_reference_id' => $ref2, 'amount_total' => 3400, 'payment_status' => 'unpaid', 'metadata' => []]);
$post = $u->post();
gleich(1, count($post), 'nicht bezahlt nach 24 Stunden: nur das Team erfährt es');
enthaelt('Nicht bezahlt: ' . $ref2, $post[0]['betreff'] ?? '', 'Betreff');
gleich('ja', $u->stripe('liste=1')['sitzungen'][$sitzung2]['metadata']['codes'] ?? '', 'Abmeldung mit allen Codes: Merker bei Stripe');
pruefe(!str_contains(json_encode($u->stripe('liste=1')['sitzungen'][$sitzung2]), 'Ab3x7K9') && !str_contains(json_encode($u->stripe('liste=1')['sitzungen'][$sitzung2]), 'WVWZZZ'), 'die Codes selbst gehen nicht an Stripe');
$u->stripe("sitzung=$neu&status=expired&zahlung=unpaid");
[, $b] = $u->sende('/api/zahlung.php', ['z' => $link2, 'aktion' => 'bezahlen']);
$neu2 = array_key_last($u->stripe('liste=1')['sitzungen']);
pruefe(isset($b['checkoutUrl']) && $neu2 !== $neu, 'wieder abgelaufen: noch eine neue Zahlungsseite');
gleich('ja', $u->stripe('liste=1')['sitzungen'][$neu2]['metadata']['codes'] ?? '', 'neue Zahlungsseite behält den Merker');
$u->stripe("sitzung=$neu2&status=complete&zahlung=paid");
[, $b] = $u->sende('/api/zahlung.php', ['session_id' => $neu2]);
gleich([true, 'bezahlt'], [$b['codes'] ?? null, $b['stand'] ?? ''], 'Rückkehr meldet: Codes liegen vor');
$u->melde('checkout.session.completed', $u->stripe('liste=1')['sitzungen'][$neu2] + ['customer_details' => ['email' => 'abm@example.test']], 'evt_codes');
$post = $u->post();
enthaelt('Zahlung erhalten: ' . $ref2, $post[1]['betreff'] ?? '', 'Kunde bekommt die Zahlungsbestätigung');
enthaelt('haben wir mit Ihrer Bestellung bekommen', $post[1]['text'] ?? '', 'Zahlungsmail: Codes sind schon da');
pruefe(!str_contains($post[1]['text'] ?? '', 'freigelegtem Sicherheitscode') && !str_contains($post[1]['text'] ?? '', '/unterlagen/?ref='), 'Zahlungsmail fragt nicht noch einmal nach Codes oder Unterlagen');

abschnitt('Stripe fällt aus: Die Bestellung geht nicht verloren');
$u->stripe('aus=1');
[$st, $a] = $u->sende('/api/auftrag.php', $bestellung());
gleich([200, true, true], [$st, $a['ok'] ?? null, $a['zahlungFehler'] ?? null], 'Bestellung angenommen, Zahlung offen');
usleep(300000);
$post = $u->post();
gleich(3, count($post), 'Auftrag ans Team, Warnung ans Team, Bestätigung an den Kunden');
enthaelt('ZAHLUNG GESTÖRT', implode(' ', array_column($post, 'betreff')), 'Team wird gewarnt');
$u->stripe('aus=0');
[, $b] = $u->sende('/api/zahlung.php', ['z' => $a['zahlungslink'], 'aktion' => 'bezahlen']);
pruefe(isset($b['checkoutUrl']), 'später kann der Kunde bezahlen');
$u->stripeZugang(false);
[$st, $a] = $u->sende('/api/auftrag.php', $bestellung());
gleich([200, true], [$st, $a['zahlungFehler'] ?? null], 'fehlender Schlüssel: angenommen');
usleep(300000);
$post = $u->post();
enthaelt('ZAHLUNG GESTÖRT, neuer Auftrag', $post[0]['betreff'] ?? '', 'Teammail sagt es im Betreff');
gleich(2, count($post), 'Team und Kunde informiert');
$u->stripeZugang(true);

abschnitt('Doppelt abgeschickt');
$b1 = $bestellung();
[, $a1] = $u->sende('/api/auftrag.php', $b1);
usleep(300000);
$u->post();
[$st, $a2] = $u->sende('/api/auftrag.php', $b1);
usleep(300000);
gleich([200, $a1['reference'], 0], [$st, $a2['reference'] ?? '', count($u->post())], 'gleicher Auftrag, keine zweite Mail');
gleich($a1['checkoutUrl'], $a2['checkoutUrl'] ?? '', 'gleiche Zahlungsseite');
touch($u->post . '/AUSFALL');
$b2 = $bestellung();
gleich(500, $u->sende('/api/auftrag.php', $b2)[0], 'Postfach gestört: ehrliche Fehlermeldung');
unlink($u->post . '/AUSFALL');
gleich(200, $u->sende('/api/auftrag.php', $b2)[0], 'danach klappt derselbe Versuch');
$u->post();

abschnitt('Eingaben prüfen');
foreach ([
    ['email', ['email' => ''], 422], ['email', ['email' => "x@example.test\r\nBcc: y@example.test"], 422],
    ['phone', ['phone' => '12'], 422], ['name', ['name' => ''], 422], ['consent', ['consent' => 'nein'], 422],
    ['sofortbeginn', ['sofortbeginn' => 'nein'], 422], ['service', ['leistung' => 'wunschkennzeichen'], 422],
    ['service', ['audience' => 'Autohaus / Gewerbe'], 422], ['zip', ['zip' => '123'], 422], ['summe', ['anzeige_cent' => '100'], 409],
] as [$feld, $extra, $code]) {
    [$st, $a] = $u->sende('/api/auftrag.php', $bestellung($extra));
    gleich([$code, $feld], [$st, $a['field'] ?? ''], json_encode($extra, JSON_UNESCAPED_UNICODE) . ' wird abgelehnt');
}
gleich(0, count($u->post()), 'dabei geht keine Mail hinaus');
gleich(200, $u->sende('/api/auftrag.php', $bestellung(['anzeige_cent' => (string) ($cent('neuzulassung') + $schilder)]))[0], 'angezeigter Preis stimmt: angenommen');
$u->post();

abschnitt('Anfrage ohne Online-Zahlung und Unterlagen');
[$st, $a] = $u->sende('/api/auftrag.php', ['zahlung' => '', 'audience' => 'Autohaus / Gewerbe', 'service' => 'Zulassungsservice für Autohäuser & Gewerbe', 'email' => 'haendler@example.test'] + $bestellung());
usleep(300000);
$post = $u->post();
gleich([200, 2], [$st, count($post)], 'Gewerbe-Anfrage angenommen und bestätigt');
enthaelt('Ihre Anfrage', $post[1]['betreff'] ?? '', 'Betreff „Ihre Anfrage“');
enthaelt_nicht('bezahlen', $post[1]['text'] ?? '', 'ohne Zahlungsaufforderung');
$datei = $u->wurzel . '/schein.pdf';
file_put_contents($datei, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
[$st] = $u->sende('/api/auftrag.php', ['kind' => 'unterlagen', 'reference' => $ref, 'name' => 'Erika Muster', 'email' => 'unterlagen@example.test', 'consent' => 'ja',
    'startedAt' => (string) (time() - 60), 'dateien[0]' => new CURLFile($datei, 'application/pdf', 'schein.pdf')]);
usleep(300000);
$post = $u->post();
gleich([200, 2], [$st, count($post)], 'Unterlagen zugestellt und bestätigt');
enthaelt('Unterlagen erhalten: ' . $ref, $post[1]['betreff'] ?? '', 'Betreff');

abschnitt('Codes und Fahrgestellnummer');
$abm = static fn (array $extra = []): array => $bestellung($extra + ['leistung' => 'abmeldung']);
$ohne = static fn (array $c, string ...$weg): array => array_diff_key($c, array_flip($weg));
[$st, $a] = $u->sende('/api/auftrag.php', $abm(['codes_fuer' => 'abmeldung']));
gleich([422, 'code_vorne'], [$st, $a['field'] ?? ''], 'bezahlte Abmeldung ohne Codes wird abgelehnt');
[$st, $a] = $u->sende('/api/auftrag.php', $abm(['codes_fuer' => 'abmeldung', 'codes_fehlen' => 'ja']));
gleich([422, 'code_vorne'], [$st, $a['field'] ?? ''], 'auch mit „keine Codes“: ohne Codes kein Geld');
[$st, $a] = $u->sende('/api/auftrag.php', $abm(['codes_fuer' => 'abmeldung', 'leistung' => 'abmeldung', 'service' => 'Neuzulassung']));
gleich(422, $st, 'Pflicht hängt an der bezahlten Leistung, nicht am Namen aus dem Browser');
[$st] = $u->sende('/api/auftrag.php', $abm(['email' => 'codes0@example.test']));
usleep(300000);
$post = $u->post();
gleich(200, $st, 'Formular von vor der Umstellung (ohne codes_fuer): Auftrag kommt trotzdem an');
enthaelt('Bitte Codes und Fahrgestellnummer beim Kunden anfordern', $post[0]['text'] ?? '', 'Team fordert die Codes an');
enthaelt('Das brauchen wir von Ihnen', $post[1]['text'] ?? '', 'Kunde bekommt die Liste der Unterlagen');
foreach ([
    ['code_hinten', 'x7', 'genau 3 Zeichen'], ['code_vorne', 'A b', 'genau 3 Zeichen'], ['code_vorne', 'AO3', 'I, i, l und O'],
    ['code_schein', 'Ab3x7K', 'genau 7 Zeichen'], ['code_schein', 'Ab3-7K9', 'nur Buchstaben und Ziffern'],
    ['code_fin', 'WVWZZZ1KZ6W12345', 'hat 17 Zeichen, hier stehen 16'], ['code_fin', 'WVWZZZ1KZ6W12345Q', 'I, O und Q'],
] as [$feld, $wert, $text]) {
    [$st, $a] = $u->sende('/api/auftrag.php', $abm([$feld => $wert] + $codesAbm));
    pruefe($st === 422 && ($a['field'] ?? '') === $feld && str_contains((string) ($a['error'] ?? ''), $text), "$feld „{$wert}“ wird abgelehnt");
}
[$st] = $u->sende('/api/auftrag.php', $abm(['code_fin' => 'wvw zzz-1kz.6w123456', 'email' => 'codes1@example.test'] + $codesAbm));
usleep(300000);
$post = $u->post();
gleich(200, $st, 'FIN mit Leerzeichen, Punkt, Bindestrich und klein geschrieben wird angenommen');
$team = $post[0]['text'] ?? '';
foreach (['Codes und Fahrgestellnummer', 'Siegel vorne:', 'Ab3', 'x7K', 'Ab3x7K9', 'WVWZZZ1KZ6W123456'] as $t) {
    enthaelt($t, $team, "Teammail enthält „{$t}“");
}
$kundenmail = array_values(array_filter($post, static fn (array $m): bool => $m['an'] === 'codes1@example.test'))[0] ?? ['text' => '', 'html' => ''];
gleich(2, count($post), 'je eine Mail an Team und Kunde');
$kunde = $kundenmail['text'] . $kundenmail['html'];
foreach (['Ab3x7K9', 'WVWZZZ1KZ6W123456', 'x7K'] as $t) {
    enthaelt_nicht($t, $kunde, "Kundenmail ohne „{$t}“");
}
enthaelt_nicht('Das brauchen wir von Ihnen', $kunde, 'Bestätigung fragt die Codes nicht noch einmal ab');
$protokolle = (string) shell_exec('cat ' . escapeshellarg($u->wurzel) . '/formular-protokoll/* 2>/dev/null');
enthaelt_nicht('Ab3x7K9', $protokolle, 'Zustellprotokoll ohne Codes');

[$st] = $u->sende('/api/auftrag.php', $abm(['einschild' => 'ja', 'email' => 'codes2@example.test'] + $ohne($codesAbm, 'code_vorne')));
usleep(300000);
$post = $u->post();
gleich(200, $st, 'nur hinten ein Kennzeichen: Siegel vorne entfällt');
enthaelt('entfällt, nur hinten ein Kennzeichen', $post[0]['text'] ?? '', 'Teammail sagt es');

$png = $u->wurzel . '/siegel.png';
file_put_contents($png, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='));
[$st, $a] = $u->sende('/api/auftrag.php', $abm([
    'email' => 'codes3@example.test', 'code_fin' => 'ZFA1234', 'codefoto[schein]' => new CURLFile($png, 'image/png', 'IMG 0815.png'),
    'codefoto[fin]' => new CURLFile($png, 'image/png', 'fin.png'),
] + $ohne($codesAbm, 'code_schein', 'code_fin')));
usleep(300000);
$post = $u->post();
gleich(200, $st, 'Fotos statt Zeichen; mit Foto darf die FIN kürzer sein (ältere Fahrzeuge)');
enthaelt('Code-Fahrzeugschein-Teil-I.png', $post[0]['roh'] ?? '', 'Foto hängt mit sprechendem Namen an');
enthaelt('Foto im Anhang (Code-Fahrgestellnummer.png)', $post[0]['text'] ?? '', 'Teammail verweist auf das Foto');
[$st, $a] = $u->sende('/api/auftrag.php', $abm(['codefoto[hinten]' => new CURLFile($u->wurzel . '/schein.pdf', 'application/pdf', 'x.exe')] + $ohne($codesAbm, 'code_hinten')));
gleich([415, 'code_hinten'], [$st, $a['field'] ?? ''], 'falsches Format wird am richtigen Feld gemeldet');

$anfrageAbm = ['zahlung' => '', 'audience' => 'Privatkunde', 'leistung' => '', 'service' => 'Abmeldung'];
[$st, $a] = $u->sende('/api/auftrag.php', $bestellung($anfrageAbm + ['codes_fuer' => 'abmeldung']));
gleich([422, 'code_vorne'], [$st, $a['field'] ?? ''], 'Abmelde-Anfrage ohne Codes wird abgelehnt');
[$st] = $u->sende('/api/auftrag.php', $bestellung($anfrageAbm + ['codes_fuer' => 'abmeldung', 'codes_fehlen' => 'ja', 'email' => 'codes4@example.test']));
usleep(300000);
$post = $u->post();
gleich(200, $st, 'ohne Codes: kostenlose Anfrage wird angenommen');
enthaelt('KEIN Codefeld', $post[0]['text'] ?? '', 'Team erfährt, dass die Codes fehlen');

[$st] = $u->sende('/api/auftrag.php', $bestellung(['codes_fuer' => 'zulassung', 'email' => 'codes5@example.test']));
usleep(300000);
$post = $u->post();
gleich(200, $st, 'Zulassung ohne Codes: freiwillig');
enthaelt_nicht('Codes und Fahrgestellnummer', $post[0]['text'] ?? '', 'dann kein leerer Codeblock');
enthaelt('Das brauchen wir von Ihnen', ($post[1]['text'] ?? ''), 'Zulassung: Bestätigung nennt die Unterlagen');
[$st, $a] = $u->sende('/api/auftrag.php', $bestellung(['codes_fuer' => 'zulassung', 'code_brief' => 'Ab3x7K9Ab3x']));
gleich([422, 'code_brief'], [$st, $a['field'] ?? ''], 'Zulassung: Eingetipptes wird trotzdem geprüft');
[$st] = $u->sende('/api/auftrag.php', $bestellung(['codes_fuer' => 'zulassung', 'code_brief' => 'Ab3x7K9Ab3xZ', 'code_vorne' => 'Ab3', 'email' => 'codes6@example.test']));
usleep(300000);
$post = $u->post();
gleich(200, $st, 'Zulassung mit Code aus dem Fahrzeugbrief');
enthaelt('Ab3x7K9Ab3xZ', $post[0]['text'] ?? '', 'Teammail enthält ihn');
enthaelt_nicht('Siegel vorne', $post[0]['text'] ?? '', 'Siegel gibt es bei Zulassungen nicht');
enthaelt('Das brauchen wir von Ihnen', ($post[1]['text'] ?? ''), 'freiwillige Codes ersetzen die Unterlagen nicht');

abschnitt('Kein Missbrauch der Kundenmail');
[, $a] = $u->sende('/api/auftrag.php', $bestellung(['name' => 'Gewinn auf www.boese.example', 'message' => 'Klicken Sie hier', 'vehicle' => 'http://boese.example', 'email' => 'opfer@example.test']));
usleep(300000);
$post = $u->post();
enthaelt_nicht('boese', $post[1]['text'] . $post[1]['html'], 'frei getippte Texte erscheinen nicht');
for ($i = 0; $i < 10; $i++) {
    $u->sende('/api/auftrag.php', $bestellung(['email' => 'opfer@example.test']));
}
usleep(500000);
$an = array_count_values(array_column($u->post(), 'an'));
gleich(7, $an['opfer@example.test'] ?? 0, 'höchstens acht Mails je Empfänger und Tag');

abschnitt('Erstattung und Streitfall');
$charge = ['id' => 'ch_1', 'object' => 'charge', 'amount' => 11800, 'amount_refunded' => 11800, 'metadata' => ['referenz' => $ref], 'billing_details' => ['email' => 'erstattung@example.test']];
$u->melde('charge.refunded', $charge);
$post = $u->post();
enthaelt('Erstattet: ' . $ref, $post[0]['betreff'] ?? '', 'Team informiert');
enthaelt('118,00 €', $post[1]['text'] ?? '', 'Kunde informiert');
[, $a] = $u->sende('/api/zahlung.php', ['z' => $link]);
gleich('erstattet', $a['stand'] ?? '', 'Stand „erstattet“');
$u->melde('charge.dispute.created', ['id' => 'dp_1', 'object' => 'dispute', 'amount' => 8900, 'payment_intent' => 'pi_' . $ref]);
enthaelt('STREITFALL: ' . $ref, $u->post()[0]['betreff'] ?? '', 'Streitfall gemeldet');

abschnitt('Wächter');
$merker = $u->daten . '/waechter.json';
$u->stripeZugang(true, 'sk_live_nachbau123');
[$st, $a] = $u->hole('/api/waechter.php');
gleich([200, true], [$st, $a['ok'] ?? null], 'alles in Ordnung');
@unlink($merker);
$u->stripeZugang(false);
[$st, $a] = $u->hole('/api/waechter.php');
gleich([503, false], [$st, $a['punkte']['zahlung_eingerichtet'] ?? null], 'fehlender Schlüssel wird erkannt');
enthaelt('STÖRUNG', $u->post()[0]['betreff'] ?? '', 'Team wird gewarnt');
file_put_contents($merker, json_encode(['zeit' => 0] + json_decode((string) file_get_contents($merker), true)));
gleich([503, 0], [$u->hole('/api/waechter.php')[0], count($u->post())], 'aber nicht bei jeder Prüfung');
@unlink($merker);
$u->stripeZugang(true);
gleich(false, $u->hole('/api/waechter.php')[1]['punkte']['zahlung_echt'] ?? null, 'Testschlüssel auf der echten Seite wird erkannt');
$u->post();

abschnitt('Google-Anzeige: Klick-Kennung und Protokoll „bezahlt“');
$adsDatei = $u->daten . '/ads-bezahlt.csv';
pruefe(!is_file($adsDatei), 'ohne Klick-Kennung entsteht kein Protokoll (alle Zahlungen bisher)');
$u->drosselLeeren();
$u->post();
$klick = 'TeSt_Klick-Kennung0123456789';
$bezahle = static function (array $extra, string $ereignis) use ($u, $bestellung): string {
    [, $a] = $u->sende('/api/auftrag.php', $bestellung($extra));
    $r = (string) ($a['reference'] ?? '');
    $sitzungen = $u->stripe('liste=1')['sitzungen'];
    $id = array_key_last($sitzungen);
    $u->stripe("sitzung=$id&status=complete&zahlung=paid");
    $u->melde('checkout.session.completed', $u->stripe('liste=1')['sitzungen'][$id] + ['customer_details' => ['email' => 'erika@example.test']], $ereignis);
    return $r;
};
$refAds = $bezahle(['ads_klick' => 'gclid:' . $klick, 'ads_zeit' => (string) (time() - 3600), 'ads_kampagne' => '2311', 'ads_gruppe' => '4711', 'ads_keyword' => 'auto ummelden <b>'], 'evt_ads_1');
pruefe(preg_match('/^KZP-\d{8}-[A-Z0-9]{4}$/', $refAds) === 1, 'Bestellung mit Klick-Kennung angenommen');
usleep(300000);
$mails = json_encode($u->post(), JSON_UNESCAPED_UNICODE);
enthaelt_nicht($klick, $mails, 'Klick-Kennung steht in keiner E-Mail');
enthaelt_nicht($klick, json_encode($u->stripe('liste=1')), 'Klick-Kennung geht nicht an Stripe');
pruefe(is_file($adsDatei), 'bezahlter Auftrag aus einer Anzeige steht im Protokoll');
$zeilen = array_map(static fn (string $z): array => str_getcsv($z, ';', '"', ''), file($adsDatei, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: []);
gleich(['zeit', 'stand', 'referenz', 'betrag_eur', 'leistung', 'klick_art', 'klick_kennung', 'klick_zeit', 'kampagne', 'anzeigengruppe', 'keyword'], $zeilen[0] ?? [], 'Kopfzeile');
gleich(2, count($zeilen), 'genau eine Zeile');
$z = $zeilen[1] ?? [];
gleich(['bezahlt', $refAds, number_format(($cent('neuzulassung') + $schilder) / 100, 2, '.', ''), 'neuzulassung', 'gclid', $klick], array_slice($z, 1, 6), 'Stand, Auftragsnummer, Betrag, Leistung und Kennung');
gleich(['2311', '4711', 'auto ummelden b'], array_slice($z, 8, 3), 'Kampagne, Anzeigengruppe, Keyword (ohne Sonderzeichen)');
pruefe(preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d[+-]\d\d:\d\d$/', (string) ($z[0] ?? '')) === 1 && ($z[7] ?? '') !== '', 'Zeitpunkte mit Zeitzone');
foreach (['Erika', 'Muster', 'example.test', '0170'] as $t) {
    enthaelt_nicht($t, (string) file_get_contents($adsDatei), "kein „{$t}“ im Protokoll");
}
$u->melde('checkout.session.completed', $u->stripe('liste=1')['sitzungen'][array_key_last($u->stripe('liste=1')['sitzungen'])] + ['customer_details' => ['email' => 'erika@example.test']], 'evt_ads_1');
gleich(2, count(file($adsDatei, FILE_SKIP_EMPTY_LINES) ?: []), 'dieselbe Meldung noch einmal: keine zweite Zeile');
$u->drosselLeeren();
$refOhne = $bezahle([], 'evt_ads_2');
$u->drosselLeeren();
$refFalsch = $bezahle(['ads_klick' => 'gclid:<script>alert(1)</script>'], 'evt_ads_3');
$u->drosselLeeren();
$refFremd = $bezahle(['ads_klick' => 'fbclid:' . $klick], 'evt_ads_4');
$inhalt = (string) file_get_contents($adsDatei);
pruefe($refOhne !== '' && !str_contains($inhalt, $refOhne), 'Auftrag ohne Klick-Kennung: keine Zeile');
pruefe($refFalsch !== '' && !str_contains($inhalt, $refFalsch) && !str_contains($inhalt, 'script'), 'ungültige Kennung wird verworfen');
pruefe($refFremd !== '' && !str_contains($inhalt, $refFremd), 'fremde Kennung (nicht Google) wird verworfen');
[$stE, $aE] = $u->melde('charge.refunded', ['id' => 'ch_ads', 'object' => 'charge', 'amount' => $cent('neuzulassung') + $schilder, 'amount_refunded' => $cent('neuzulassung') + $schilder, 'metadata' => ['referenz' => $refAds, 'leistung' => 'neuzulassung'], 'billing_details' => ['email' => 'erika@example.test']], 'evt_ads_5');
$letzte = str_getcsv((string) (array_slice(file($adsDatei, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [], -1)[0] ?? ''), ';', '"', '');
gleich(['erstattet', $refAds], array_slice($letzte, 1, 2), 'volle Erstattung steht als eigene Zeile im Protokoll');
pruefe($stE === 200 && !isset($aE['roh']), 'Antwort an Stripe bleibt sauber (keine PHP-Meldung in der Ausgabe)');
// Aufräumen: Zeilen vor dem Stichtag fallen weg, die Kopfzeile bleibt.
require_once $projekt . '/public/api/zahlung-speicher.php';
$probe = $u->daten . '/ads-probe.csv';
file_put_contents($probe, "zeit;stand\n\"2025-01-01 10:00:00+01:00\";bezahlt\n\"" . date('Y-m-d H:i:sP') . "\";bezahlt\n");
zsAdsProtokollKuerzen($probe, time() - 400 * 86400);
$rest = file($probe, FILE_IGNORE_NEW_LINES) ?: [];
gleich([2, 'zeit;stand'], [count($rest), $rest[0] ?? ''], 'alte Zeilen werden entfernt, Kopfzeile und neue Zeile bleiben');
unlink($probe);
$u->post();

abschnitt('Gespeicherte Daten');
$db = new PDO('sqlite:' . $u->daten . '/zahlung.sqlite');
$alles = '';
foreach (['zahlung', 'ereignis', 'vorgang', 'bremse', 'klick'] as $t) {
    $alles .= json_encode($db->query("SELECT * FROM $t")->fetchAll(PDO::FETCH_ASSOC));
}
foreach (glob($u->daten . '/*.log') ?: [] as $l) {
    $alles .= file_get_contents($l);
}
foreach (['Erika', 'Muster', 'example.test', '0170', '127.0.0.1'] as $t) {
    enthaelt_nicht($t, $alles, "kein „{$t}“ im Speicher");
}

abschnitt('Angebotsanfrage eines Betriebs');
$u->post();
$betrieb = ['kind' => 'gewerbe', 'firma' => 'Autohaus Muster GmbH', 'name' => 'Kim Beispiel', 'phone' => '0421 123456', 'email' => 'kim@autohaus.test',
    'city' => 'Bremen', 'anmeldungen' => '12', 'abmeldungen' => '', 'message' => '', 'consent' => 'ja', 'startedAt' => (string) (time() - 60),
    'website' => '', 'vorgang' => bin2hex(random_bytes(16))];
[$st, $a] = $u->sende('/api/auftrag.php', $betrieb);
gleich([200, true], [$st, $a['ok'] ?? null], 'angenommen');
pruefe(!isset($a['checkoutUrl'], $a['zahlungslink']), 'ohne Zahlung');
usleep(300000);
$post = $u->post();
gleich(['info@kfz-zulassungsprofis.de', 'kim@autohaus.test'], array_column($post, 'an'), 'je eine Mail an Team und Betrieb');
enthaelt('Gewerbeanfrage: Autohaus Muster GmbH', $post[0]['betreff'], 'Betreff nennt den Betrieb');
foreach (['Anmeldungen:  12 im Monat', 'Abmeldungen:  keine Angabe', 'Bremen'] as $t) {
    enthaelt($t, $post[0]['text'], "Teammail enthält „{$t}“");
}
enthaelt_nicht('Autohaus Muster', $post[1]['text'], 'freie Eingaben stehen nicht in der Kundenmail');
enthaelt_nicht('Widerruf', $post[1]['text'], 'keine Verbraucherbelehrung an Betriebe');
$u->sende('/api/auftrag.php', $betrieb);
usleep(300000);
gleich(0, count($u->post()), 'zweimal gesendet ergibt nur eine Anfrage');
gleich([422, 'firma'], [($x = $u->sende('/api/auftrag.php', ['firma' => '', 'vorgang' => ''] + $betrieb))[0], $x[1]['field'] ?? null], 'Firma ist Pflicht');
gleich([422, 'anmeldungen'], [($x = $u->sende('/api/auftrag.php', ['anmeldungen' => 'viele', 'vorgang' => ''] + $betrieb))[0], $x[1]['field'] ?? null], 'Anzahl muss eine Zahl sein');

abschnitt('Widerruf');
$widerruf = ['kind' => 'widerruf', 'name' => 'Erika Muster', 'vertrag' => 'KZP-20261217-AB12', 'email' => 'widerruf@example.test',
    'startedAt' => (string) (time() - 60), 'website' => '', 'vorgang' => bin2hex(random_bytes(16))];
[$st, $a] = $u->sende('/api/auftrag.php', $widerruf);
gleich([200, true], [$st, $a['ok'] ?? null], 'ohne Telefon und ohne Einwilligung angenommen');
usleep(300000);
$post = $u->post();
gleich(['info@kfz-zulassungsprofis.de', 'widerruf@example.test'], array_column($post, 'an'), 'Team und Kunde bekommen Nachricht');
enthaelt('WIDERRUF: KZP-20261217-AB12', $post[0]['betreff'], 'Betreff fürs Team');
foreach (['KZP-20261217-AB12', date('d.m.Y') . ', ', ' Uhr', 'Hiermit widerrufe ich'] as $t) {
    enthaelt($t, $post[1]['text'], "Bestätigung enthält „{$t}“");
}
foreach (['', 'Gewinnspiel auf www.beispiel.de', 'Zeile <b>fett</b>'] as $t) {
    gleich([422, 'vertrag'], [($x = $u->sende('/api/auftrag.php', ['vertrag' => $t, 'vorgang' => ''] + $widerruf))[0], $x[1]['field'] ?? null], "abgelehnt: „{$t}“");
}
$u->post();

abschnitt('Auswertung der Zahlungen');
mkdir($u->wurzel . '/web/analytics');
copy($projekt . '/public/analytics/daten.php', $u->wurzel . '/web/analytics/daten.php');
copy($projekt . '/public/analytics/conversion-lib.php', $u->wurzel . '/web/analytics/conversion-lib.php');
file_put_contents($u->api . '/analytics-zugang.php', "<?php return ['user' => 'test', 'pass' => 'nur-fuer-den-test'];");
gleich(401, $u->hole('/analytics/daten.php?days=7')[0], 'ohne Login gesperrt');
[$st, $d] = $u->hole('/analytics/daten.php?days=7', ['Authorization: Basic ' . base64_encode('test:nur-fuer-den-test')]);
gleich(200, $st, 'Auswertung läuft');
pruefe(($d['zahlungen']['bezahlt'] ?? 0) >= 1 && $d['zahlungen']['cent'] >= 1000, 'bezahlte Bestellungen mit Summe');
gleich(1, (int) (array_column($d['funnel'] ?? [], 'cnt', 'event')['b2b_confirmed_server'] ?? 0), 'Gewerbeanfrage einzeln gezählt');
pruefe(array_key_exists('weitergeleitet', $d['zahlungen'] ?? []) && array_key_exists('abgebrochen', $d['zahlungen']), 'Weiterleitungen und Abbrüche');
foreach (['Erika', 'example.test', '0170'] as $t) {
    enthaelt_nicht($t, json_encode($d), "kein „{$t}“ in der Auswertung");
}

abschnitt('Auswertung: Testaufträge und Kontakt-Klicks');
$auswertung = static fn (string $q = 'days=7&compare=1'): array => $u->hole('/analytics/daten.php?' . $q, ['Authorization: Basic ' . base64_encode('test:nur-fuer-den-test')])[1];
$zahl = static fn (array $d, string $e): int => (int) (array_column($d['funnel'] ?? [], 'cnt', 'event')[$e] ?? 0);
$db = new PDO('sqlite:' . $u->wurzel . '/analyse/analytics.sqlite');
$klick = static function (string $sid, string $art, int $vorTagen = 0) use ($db): void {
    $db->prepare("INSERT INTO events (event, session_id, path, meta, created_at) VALUES ('contact_click', ?, '/auftrag/', ?, ?)")
        ->execute([$sid, json_encode(['type' => $art]), date('Y-m-d H:i:s', time() - $vorTagen * 86400 - 60)]);
};
$vorher = $auswertung();
$klick('besuchaaa1', 'whatsapp');
$klick('besuchaaa1', 'tel');
$klick('besuchaaa2', 'tel');
$klick('besuchaaa3', 'mail');
$klick('besuchalt1', 'whatsapp', 9);
$klick('besuchalt2', 'mail', 9);
$d = $auswertung();
gleich(4, $d['contacts']['total'] - $vorher['contacts']['total'], 'vier Klicks');
gleich(3, $d['contacts']['sessions'] - $vorher['contacts']['sessions'], 'von drei Besuchern');
gleich(2, $d['contacts']['direkt'] - $vorher['contacts']['direkt'], 'zwei davon WhatsApp oder Telefon');
gleich(1, $d['prev']['direktSessions'] ?? null, 'Vorperiode ebenso ohne E-Mail-Klicks');

$anfrage = ['zahlung' => '', 'analyse_service' => 'abmeldung'];
$db->exec("INSERT INTO events (event, session_id, path, meta, created_at) VALUES ('page_view', 'besuchtest1', '/', '', '" . date('Y-m-d H:i:s') . "')");
$vorher = $auswertung();
gleich(200, $u->sende('/api/auftrag.php', $bestellung($anfrage + ['analyse_sid' => 'besuchecht1']))[0], 'echter Auftrag angenommen');
gleich(200, $u->sende('/api/auftrag.php', $bestellung(['name' => 'Test Analyse (Testauftrag, bitte ignorieren)', 'analyse_sid' => 'besuchtest1'] + $anfrage))[0], 'Testauftrag angenommen');
gleich(200, $u->sende('/api/auftrag.php', $bestellung(['message' => 'Das ist eine Testbestellung.'] + $anfrage))[0], 'Testauftrag ohne Sitzung angenommen');
gleich(200, $u->sende('/api/auftrag.php', $bestellung(['name' => 'Petra Testa', 'message' => 'Auto nur für einen Test gekauft', 'analyse_sid' => 'besuchecht2'] + $anfrage))[0], 'ähnlicher Name angenommen');
$d = $auswertung();
gleich(2, $zahl($d, 'order_confirmed_server') - $zahl($vorher, 'order_confirmed_server'), 'nur die zwei echten Aufträge zählen');
gleich($zahl($vorher, 'page_view') - 1, $zahl($d, 'page_view'), 'der ganze Testbesuch ist ausgeblendet');
$besuche = array_column($auswertung('sessions=1&days=7&filter=zugestellt&limit=200')['sessions'] ?? [], 'session_id');
pruefe(in_array('besuchecht1', $besuche, true) && in_array('besuchecht2', $besuche, true) && !in_array('besuchtest1', $besuche, true), 'Kundenwege ohne Testauftrag');
gleich(2, (int) $db->query("SELECT COUNT(*) FROM events WHERE event = 'order_confirmed_server' AND meta LIKE '%\"test\":1%'")->fetchColumn(), 'gelöscht wird nichts, nur gekennzeichnet');
$db->exec("INSERT INTO events (event, session_id, path, meta, created_at) VALUES ('page_view', 'besuchfremd', '/', '{\"test\":1}', '" . date('Y-m-d H:i:s') . "')");
gleich($zahl($d, 'page_view') + 1, $zahl($auswertung(), 'page_view'), 'Kennzeichen aus dem Browser blendet nichts aus');

abschnitt('Auswertung: Conversion nach Quelle, Gerät und Leistung');
$ereignis = static function (string $sid, string $event, string $path, array $meta = [], int $step = 0, string $service = '', string $device = 'mobile', int $sek = 0) use ($db): void {
    $db->prepare('INSERT INTO events (event, session_id, path, service, step, device, meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([$event, $sid, $path, $service, $step, $device, $meta ? json_encode($meta) : '', date('Y-m-d H:i:s', time() - 600 + $sek)]);
};
$conv = static fn (): array => $auswertung('days=7')['conversion'] ?? [];
$gruppe = static fn (array $c, string $liste, string $name): array => array_column($c[$liste] ?? [], null, 'name')[$name] ?? [];
$vorher = $conv();
pruefe(isset($vorher['stufen'], $vorher['gesamt'], $vorher['quellen'], $vorher['bezahlt']), 'Dashboard bekommt die Conversion-Daten');
// Meta-Besucher: tippt eine Leistung an und geht im Schritt Details
$ereignis('convmeta01', 'session_start', '/auftrag/', ['utm_source' => 'meta-ads', 'utm_medium' => 'paid_social', 'landing' => '/auftrag/']);
$ereignis('convmeta01', 'page_view', '/auftrag/');
$ereignis('convmeta01', 'service_selected', '/auftrag/', ['position' => 'formular'], 0, 'neuzulassung', 'mobile', 2);
$ereignis('convmeta01', 'order_step', '/auftrag/', [], 2, 'neuzulassung', 'mobile', 2);
// Google-Besucher: kommt über eine Behördenseite und bestellt
$ereignis('convgoog01', 'session_start', '/zulassungsstelle/hannover/', ['ref' => 'www.google.com', 'landing' => '/zulassungsstelle/hannover/'], 0, '', 'desktop');
$ereignis('convgoog01', 'page_view', '/zulassungsstelle/hannover/', [], 0, '', 'desktop');
$ereignis('convgoog01', 'cta_click', '/zulassungsstelle/hannover/', ['position' => 'zulassungsstelle_kopf'], 0, '', 'desktop', 20);
$ereignis('convgoog01', 'page_view', '/auftrag/', [], 0, '', 'desktop', 21);
$ereignis('convgoog01', 'order_start', '/auftrag/', [], 1, 'ummeldung', 'desktop', 25);
$ereignis('convgoog01', 'order_step', '/auftrag/', [], 2, 'ummeldung', 'desktop', 25);
$ereignis('convgoog01', 'order_step', '/auftrag/', [], 4, 'ummeldung', 'desktop', 40);
$ereignis('convgoog01', 'order_submit_attempt', '/auftrag/', [], 4, 'ummeldung', 'desktop', 85);
$ereignis('convgoog01', 'order_confirmed_server', '/auftrag/', ['kind' => 'auftrag'], 0, 'ummeldung', 'desktop', 86);
// Prüfprogramm: eine Seite, keine Handlung, unter 5 Sekunden
$ereignis('convbot001', 'session_start', '/kennzeichen/b/', ['landing' => '/kennzeichen/b/'], 0, '', 'desktop');
$ereignis('convbot001', 'page_view', '/kennzeichen/b/', [], 0, '', 'desktop', 1);
$c = $conv();
gleich(1, ($c['automatisch'] ?? 0) - ($vorher['automatisch'] ?? 0), 'Prüfprogramm zählt als „vermutlich automatisch“');
gleich(2, ($c['gesamt']['besuche'] ?? 0) - ($vorher['gesamt']['besuche'] ?? 0), 'und nicht bei den Besuchen');
$m0 = $gruppe($vorher, 'quellen', 'Meta-Werbung');
$m1 = $gruppe($c, 'quellen', 'Meta-Werbung');
gleich(1, ($m1['details'] ?? 0) - ($m0['details'] ?? 0), 'Meta-Besucher erreicht den Schritt Details');
gleich(0, ($m1['letzter'] ?? 0) - ($m0['letzter'] ?? 0), 'aber nicht den letzten Schritt');
$g0 = $gruppe($vorher, 'quellen', 'Google-Suche');
$g1 = $gruppe($c, 'quellen', 'Google-Suche');
gleich(1, ($g1['bestellt'] ?? 0) - ($g0['bestellt'] ?? 0), 'Bestellung zählt bei Google-Suche');
gleich(1, ($g1['abgeschickt'] ?? 0) - ($g0['abgeschickt'] ?? 0), '„Bestellen“ getippt zählt mit');
$u0 = $gruppe($vorher, 'leistungen', 'ummeldung');
$u1 = $gruppe($c, 'leistungen', 'ummeldung');
gleich(1, ($u1['bestellt'] ?? 0) - ($u0['bestellt'] ?? 0), 'Bestellung zählt bei der bestellten Leistung');
pruefe(($c['dauer']['bestellungMedianSek'] ?? null) !== null, 'Dauer bis zur Bestellung wird berechnet');
$roh = json_encode($c, JSON_UNESCAPED_UNICODE);
pruefe(!str_contains($roh, 'convgoog01') && !str_contains($roh, 'convmeta01'), 'keine Besuchskennungen in der Conversion-Auswertung');

testabschluss();
