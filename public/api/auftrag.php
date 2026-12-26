<?php
/**
 * Auftrags- und Unterlagen-Endpoint für KFZ-Zulassungsprofis.
 *
 * Nimmt Anfragen aus dem Web-Formular entgegen und stellt sie als E-Mail
 * mit Anhängen an das Postfach in RECIPIENT zu.
 *
 * VERSAND (seit 20.11.2026): angemeldet per SMTP über den Mailserver von all-inkl,
 * nicht mehr über PHP mail(). Ein Test hatte gezeigt, dass mail() zwar „true“
 * meldete, die Nachricht aber nie im Postfach ankam – Kunden sahen „eingegangen“,
 * die Anfrage ging verloren. Jetzt gilt eine Anfrage nur als zugestellt, wenn der
 * Mailserver sie nach der Anmeldung mit 250 angenommen hat.
 *
 * Die Zugangsdaten stehen NICHT im Repository. Der Deploy schreibt sie aus den
 * GitHub-Secrets SMTP_USER und SMTP_PASSWORD in api/mail-zugang.php (siehe
 * scripts/mail-zugang.mjs). Fehlt die Datei, meldet der Endpoint ehrlich einen
 * Fehler, und das Formular bietet WhatsApp und E-Mail als Ausweg an.
 *
 * ONLINE-ZAHLUNG (seit Dezember 2026): Eine Bestellung wird immer zuerst zugestellt. Ist Stripe nicht
 * erreichbar oder nicht eingerichtet, geht sie trotzdem ein; das Team bekommt einen Hinweis, der Kunde
 * einen Link zum Bezahlen. Vorher brach das Formular in diesem Fall ab und die Bestellung war verloren.
 * Leistung, Name und Betrag bestimmt der Server aus dem Kürzel, nie aus Angaben des Browsers.
 *
 * KUNDENMAIL: Wer eine E-Mail-Adresse angibt, bekommt eine Eingangsbestätigung (api/kundenmail-lib.php).
 * Sie geht nach der Antwort an den Browser hinaus und kann die Bestellung nicht aufhalten.
 *
 * ZUSTELLPROTOKOLL: je Anfrage eine Zeile (Zeit, Referenz, Art, Anzahl Dateien,
 * Antwort des Mailservers) außerhalb des Web-Ordners in formular-protokoll/ –
 * ohne Namen, Kontaktdaten oder Inhalte.
 *
 * DATENSCHUTZ: Hochgeladene Dateien werden von diesem Skript NICHT auf dem Webspace
 * gespeichert. Sie gehen direkt in die Anhänge der E-Mail; PHP räumt die Temp-Dateien am
 * Ende des Requests selbst auf.
 * Einzige Ausnahme, und nur wenn sie im Admin-Bereich ausdrücklich eingeschaltet wurde: die
 * Annahme des KI-Sachbearbeiters (sachbearbeiterAnnahme() unten). Dann liegt eine verschlüsselte
 * Kopie außerhalb des Web-Ordners, mit Löschfrist. Ausgeliefert wird sie ausgeschaltet; vor dem
 * Einschalten müssen Datenschutzerklärung und die Seite „Datensicherheit“ angepasst sein
 * (docs/ki-sachbearbeiter/BETRIEB.md).
 *
 * Antwortformat: application/json
 *   Erfolg:  { "ok": true,  "reference": "KZP-20261120-A7F3" }
 *            bei Online-Zahlung zusätzlich "checkoutUrl" oder "zahlungFehler", dazu "zahlungslink"
 *   Fehler:  { "ok": false, "error": "...", "field": "zip" }
 */

declare(strict_types=1);

// -- Konfiguration -----------------------------------------------------------
// Empfänger, Absender und SMTP-Server stehen in api/mail-lib.php (gemeinsam mit api/stripe-webhook.php).
require_once __DIR__ . '/mail-lib.php';
require_once __DIR__ . '/zahlung-lib.php';
require_once __DIR__ . '/kundenmail-lib.php';

/** Präfix der Referenznummern; muss zu site.referencePrefix in lib/site.ts passen. */
const REFERENCE_PREFIX = 'KZP';
const MAX_FILES       = 12;
const MAX_FILE_BYTES  = 10485760;   // 10 MB je Datei
const MAX_TOTAL_BYTES = 26214400;   // 25 MB je Anfrage
const RATE_LIMIT      = 5;          // Anfragen ...
const RATE_WINDOW     = 600;        // ... je 10 Minuten und IP

/** Erlaubte Uploads: die Foto-Formate der Handykameras plus PDF. */
const ALLOWED = [
    'jpg'  => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png'  => 'image/png',
    'heic' => 'image/heic',
    'heif' => 'image/heif',
    'webp' => 'image/webp',
    'pdf'  => 'application/pdf',
];

/**
 * Sicherheitscodes und Fahrgestellnummer aus Schritt 2 des Auftragsformulars: je Feld ein Foto oder die Zeichen.
 * Abmeldung: Pflicht (Vorgabe des Betreibers, 22.12.2026), außer der Kunde hat keine Codes – dann ist es eine Anfrage ohne Zahlung.
 * Zulassungen: freiwillig, ohne Siegel. Längen und Zeichenvorrat nach Anlage 5 und 6 FZV. Muss zu lib/codes.ts passen.
 */
const CODE_FELDER = [
    'vorne'  => ['name' => 'Siegel vorne', 'laenge' => 3],
    'hinten' => ['name' => 'Siegel hinten', 'laenge' => 3],
    'schein' => ['name' => 'Fahrzeugschein (Teil I)', 'laenge' => 7],
    'brief'  => ['name' => 'Fahrzeugbrief (Teil II)', 'laenge' => 12],
    'fin'    => ['name' => 'Fahrgestellnummer', 'laenge' => 17],
];
const CODE_ARTEN = [
    'abmeldung' => ['vorne', 'hinten', 'schein', 'fin'],
    'zulassung' => ['schein', 'brief', 'fin'],
];

/** Origins, die den Endpoint per fetch() aufrufen dürfen. */
const ALLOWED_ORIGINS = [
    'https://kfz-zulassungsprofis.de',
    'https://www.kfz-zulassungsprofis.de',
    // Frühere Domain: leitet nach dem Umzug nur noch weiter. Bleibt erlaubt, damit
    // ein Formular, das während der Umstellung noch offen war, nicht scheitert.
    'https://deutschezulassung.de',
    'https://www.deutschezulassung.de',
];

// -- Vorspiel: CORS, Methode, Rate-Limit -------------------------------------
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, ALLOWED_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');
    http_response_code(204);
    exit;
}

/**
 * Selbstauskunft für die Inbetriebnahme: /api/auftrag.php?check=1
 * Zeigt, ob PHP läuft und ob die Upload-Limits für Handyfotos ausreichen.
 * Bewusst ohne Serverpfade, Modulliste oder Konfigurationsdetails.
 */
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && isset($_GET['check'])) {
    // /api/auftrag.php?check=smtp – meldet sich am Mailserver an und wieder ab,
    // ohne etwas zu senden. Gedrosselt wie das Formular.
    if ($_GET['check'] === 'smtp') {
        enforceRateLimit();
        $zugang = mailZugang();
        if ($zugang === null) {
            respond(['ok' => false, 'smtp' => 'Kein Mailzugang hinterlegt (GitHub-Secrets SMTP_USER/SMTP_PASSWORD).']);
        }
        $antwort = '';
        $ok = smtpSitzung($zugang, null, $antwort);
        respond(['ok' => $ok, 'smtp' => $ok ? 'Anmeldung am Mailserver erfolgreich.' : $antwort]);
    }
    $post   = toBytes((string) ini_get('post_max_size'));
    $upload = toBytes((string) ini_get('upload_max_filesize'));
    respond([
        'ok'          => true,
        'php'         => PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION,
        'mailZugang'  => mailZugang() !== null,
        'tls'         => extension_loaded('openssl'),
        'fileinfo'    => class_exists('finfo'),
        'mbstring'    => function_exists('mb_substr'),
        'postMax'     => ini_get('post_max_size'),
        'uploadMax'   => ini_get('upload_max_filesize'),
        'limitsOk'    => $post >= MAX_TOTAL_BYTES && $upload >= MAX_FILE_BYTES,
        'hinweis'     => ($post >= MAX_TOTAL_BYTES && $upload >= MAX_FILE_BYTES)
            ? 'Alles bereit.'
            : 'Bitte im KAS post_max_size auf mindestens 25M und upload_max_filesize auf mindestens 10M setzen.',
    ]);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail(405, 'Nur POST-Anfragen werden akzeptiert.');
}

/**
 * Überschreitet der Upload post_max_size, liefert PHP ein leeres $_POST.
 * Ohne diesen Sonderfall bekäme der Kunde eine irreführende Feldfehlermeldung.
 */
if (empty($_POST) && empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    fail(413, 'Die Dateien sind zusammen zu groß. Bitte senden Sie weniger oder kleinere Dateien (max. 25 MB insgesamt).');
}

enforceRateLimit();

// -- Spam-Abwehr: Honeypot + Mindest-Ausfüllzeit -----------------------------
// Bots füllen jedes Feld aus; ein für Menschen unsichtbares Feld bleibt leer.
if (trim((string) ($_POST['website'] ?? '')) !== '') {
    // Für den Bot wie Erfolg aussehen lassen, aber nichts zustellen.
    respond(['ok' => true, 'reference' => reference()]);
}
$elapsed = time() - (int) ($_POST['startedAt'] ?? 0);
if (isset($_POST['startedAt']) && $elapsed >= 0 && $elapsed < 3) {
    fail(422, 'Bitte versuchen Sie es erneut.');
}

// -- Eingaben einlesen und prüfen --------------------------------------------
// auftrag = Bestellung oder Anfrage, unterlagen = Nachreichung, gewerbe = Angebotsanfrage (/gewerbe/),
// widerruf = Widerruf eines Vertrags (/widerruf/erklaeren/)
$kind = in_array($_POST['kind'] ?? '', ['unterlagen', 'gewerbe', 'widerruf'], true) ? (string) $_POST['kind'] : 'auftrag';

$f = [
    'service'   => clean($_POST['service']   ?? ''),   // Klartextname der Leistung
    'audience'  => clean($_POST['audience']  ?? ''),
    'name'      => clean($_POST['name']      ?? ''),
    'email'     => clean($_POST['email']     ?? ''),
    'phone'     => clean($_POST['phone']     ?? ''),
    'zip'       => clean($_POST['zip']       ?? ''),
    'city'      => clean($_POST['city']      ?? ''),
    'vehicle'   => clean($_POST['vehicle']   ?? ''),
    'reference' => clean($_POST['reference'] ?? ''),   // bei Nachreichung von Unterlagen
];
$message = trim((string) ($_POST['message'] ?? ''));

// Ein Widerruf darf an keine Einwilligung geknüpft sein.
if ($kind !== 'widerruf' && ($_POST['consent'] ?? '') !== 'ja') {
    fail(422, 'Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.', 'consent');
}
if (mb_strlen($f['name']) < 3) {
    fail(422, 'Bitte geben Sie Ihren Namen an.', 'name');
}

// Auftrag: Telefonnummer ist Pflicht (Vorgabe des Betreibers, 24.11.2026), E-Mail freiwillig.
// Nachgereichte Unterlagen: ein Kontaktweg genügt - der Auftrag ist dort schon bekannt.
$hasEmail = $f['email'] !== '' && filter_var($f['email'], FILTER_VALIDATE_EMAIL) !== false;
$digits   = preg_replace('/\D/', '', $f['phone']);
$hasPhone = is_string($digits) && strlen($digits) >= 6;

if ($f['email'] !== '' && !$hasEmail) {
    fail(422, 'Diese E-Mail-Adresse sieht nicht gültig aus.', 'email');
}
if (in_array($kind, ['auftrag', 'gewerbe'], true) && !$hasPhone) {
    fail(422, 'Bitte geben Sie eine Telefonnummer an, unter der wir Sie erreichen.', 'phone');
}
if (!$hasEmail && !$hasPhone) {
    fail(422, 'Bitte hinterlassen Sie eine E-Mail-Adresse oder eine Telefonnummer.', 'contact');
}
if ($kind === 'auftrag') {
    if ($f['service'] === '') {
        fail(422, 'Bitte wählen Sie eine Leistung aus.', 'service');
    }
    // Postleitzahl seit Dezember 2026 freiwillig: Sie steht ohnehin auf Ausweis und Fahrzeugschein.
    if ($f['zip'] !== '' && preg_match('/^\d{5}$/', $f['zip']) !== 1) {
        fail(422, 'Eine Postleitzahl hat fünf Ziffern. Sie können das Feld auch leer lassen.', 'zip');
    }
}

// -- Widerruf (§ 356a BGB): Name, Vertrag, Adresse für die Bestätigung --------
$widerruf = '';
if ($kind === 'widerruf') {
    if (!$hasEmail) {
        fail(422, 'Bitte geben Sie Ihre E-Mail-Adresse an. Dorthin schicken wir die Bestätigung.', 'email');
    }
    // Die Angabe steht in der Bestätigung an den Absender. Deshalb nur Zeichen, aus denen sich keine
    // Werbung und keine Adresse bauen lässt.
    $widerruf = clean($_POST['vertrag'] ?? '');
    if (preg_match('/^[\p{L}\p{N} .,\/#-]{3,60}$/u', $widerruf) !== 1 || preg_match('/www|http|\.(de|com|net|org|info)\b/i', $widerruf) === 1) {
        fail(422, 'Bitte geben Sie die Auftragsnummer, das Kennzeichen oder das Bestelldatum an.', 'vertrag');
    }
    $f['service'] = '';
    $message = '';
}

// -- Angebotsanfrage eines Betriebs ------------------------------------------
$gewerbe = null;
if ($kind === 'gewerbe') {
    $gewerbe = ['firma' => clean($_POST['firma'] ?? '')];
    if (mb_strlen($gewerbe['firma']) < 2) {
        fail(422, 'Bitte geben Sie den Namen Ihres Betriebs an.', 'firma');
    }
    if (!$hasEmail) {
        fail(422, 'Bitte geben Sie Ihre E-Mail-Adresse an. Dorthin schicken wir das Angebot.', 'email');
    }
    foreach (['anmeldungen', 'abmeldungen'] as $feld) {
        $wert = clean($_POST[$feld] ?? '');
        if ($wert !== '' && preg_match('/^\d{1,5}$/', $wert) !== 1) {
            fail(422, 'Bitte geben Sie eine Zahl ein, zum Beispiel 10.', $feld);
        }
        $gewerbe[$feld] = $wert === '' ? 'keine Angabe' : $wert;
    }
    $f['audience'] = 'Autohaus / Gewerbe';
    $f['service']  = '';
}

// -- Online-Zahlung (Stripe), nur wenn das Formular sie anfordert ------------
// Der Betrag wird hier aus der Preisliste berechnet, nie aus dem Browser übernommen.
$zahlung = null;
$zahlungZeilen = [];
$zahlungMoeglich = false;
if ($kind === 'auftrag' && ($_POST['zahlung'] ?? '') === 'online') {
    if (stripos($f['audience'], 'gewerbe') !== false) {
        fail(422, 'Autohäuser und Gewerbe bezahlen auf Rechnung. Bitte senden Sie Ihre Anfrage ohne Zahlung.', 'service');
    }
    // Ohne E-Mail-Adresse gäbe es weder Bestellbestätigung noch Zahlungslink (§ 312i Abs. 1 Nr. 3 BGB).
    if (!$hasEmail) {
        fail(422, 'Bitte geben Sie Ihre E-Mail-Adresse an. Dorthin schicken wir die Bestellbestätigung.', 'email');
    }
    // § 356 Abs. 4 BGB: Ohne ausdrücklichen Wunsch nach sofortigem Beginn dürften wir erst
    // nach Ablauf der Widerrufsfrist anfangen.
    if (($_POST['sofortbeginn'] ?? '') !== 'ja') {
        fail(422, 'Bitte bestätigen Sie, dass wir sofort mit der Bearbeitung beginnen sollen.', 'sofortbeginn');
    }
    $zahlung = zahlungBerechnen(
        clean($_POST['leistung'] ?? ''),
        ($_POST['schilder'] ?? '') === 'lieferung',
        ($_POST['wunschkennzeichen'] ?? '') === 'ja'
    );
    if ($zahlung === null) {
        fail(422, 'Diese Leistung kann nicht online bezahlt werden. Bitte senden Sie sie als Anfrage.', 'service');
    }
    // Bestellt wird nur zu dem Preis, den der Kunde gesehen hat. Weicht er ab (Preisliste geändert,
    // während das Formular offen war), muss der Kunde den neuen Preis erst sehen.
    $gesehen = $_POST['anzeige_cent'] ?? null;
    if (is_string($gesehen) && ctype_digit($gesehen) && (int) $gesehen !== $zahlung['summe']) {
        fail(409, 'Der Preis hat sich geändert, während das Formular offen war. Er beträgt jetzt ' . euroText($zahlung['summe'])
            . '. Bitte laden Sie die Seite neu und prüfen Sie Ihre Bestellung.', 'summe');
    }
    $f['service'] = LEISTUNG_NAMEN[$zahlung['leistung']];
    $zahlungMoeglich = stripeZugang() !== null;
    $zahlungZeilen[] = 'Zahlung:      online über Stripe, ' . euroText($zahlung['summe'])
        . ' (Bestätigung kommt als eigene E-Mail „Bezahlt: …“ – erst dann bearbeiten)';
    if (!$zahlungMoeglich) {
        $zahlungZeilen[] = 'ACHTUNG:      Die Online-Zahlung ist gerade gestört. Der Kunde konnte NICHT bezahlen.';
        $zahlungZeilen[] = '              Bitte melden Sie sich beim Kunden und prüfen Sie die Stripe-Schlüssel.';
    }
    foreach ($zahlung['positionen'] as $p) {
        $zahlungZeilen[] = '              - ' . $p['name'] . ': ' . euroText($p['cent']);
    }
    $zahlungZeilen[] = 'Widerruf:     Kunde wünscht sofortigen Beginn und kennt den Verlust des Widerrufsrechts bei vollständiger Erfüllung';
}

$gesamtBytes = 0;
$files = $kind === 'widerruf' ? [] : collectFiles($gesamtBytes);
// Codes vor der Zustellung prüfen: Ein Fehler hier legt noch keinen Vorgang an.
$codes = $kind === 'auftrag' ? codesEinlesen($zahlung, $gesamtBytes) : ['zeilen' => [], 'dateien' => [], 'vollstaendig' => false];
$files = array_merge($files, $codes['dateien']);
$ref   = ($kind === 'unterlagen' && $f['reference'] !== '') ? $f['reference'] : reference();

// Doppelt abgeschickt (zweiter Klick, Neuladen nach Verbindungsabbruch)? Dann keinen zweiten
// Auftrag anlegen, sondern beim ersten weitermachen.
$vorgang = $kind !== 'unterlagen' && preg_match('/^[a-f0-9-]{16,40}$/', (string) ($_POST['vorgang'] ?? '')) === 1
    ? (string) $_POST['vorgang'] : '';
[$vorgangStand, $ref] = zsVorgang($vorgang, $ref);
if ($vorgangStand === 'laeuft') {
    fail(409, 'Ihre Bestellung wird gerade übertragen. Bitte warten Sie einen Moment und tippen Sie dann noch einmal.');
}

if ($vorgangStand === 'neu') {
    // -- E-Mail bauen und zustellen ------------------------------------------
    $subject = $kind === 'unterlagen' ? 'Unterlagen ' . $ref . ' - ' . $f['name']
        : ($kind === 'widerruf' ? 'WIDERRUF: ' . $widerruf . ' - ' . $f['name']
        : ($gewerbe !== null ? 'Gewerbeanfrage: ' . $gewerbe['firma'] . ' ' . $ref . ' - ' . $f['name']
        : ($zahlung === null ? 'Neue Auftragsanfrage: '
            : ($zahlungMoeglich ? 'Neuer Auftrag (Online-Zahlung): ' : 'ZAHLUNG GESTÖRT, neuer Auftrag: '))
            . ($f['service'] !== '' ? $f['service'] . ' ' : '') . $ref . ' - ' . $f['name']));

    $antwort = '';
    $sent = sendMail(
        $subject,
        $kind === 'widerruf' ? widerrufBody($f, $widerruf, $ref) : buildBody($kind, $f, $message, $files, $ref, $zahlungZeilen, $gewerbe, $codes['zeilen']),
        $files,
        $hasEmail ? $f['email'] : '',
        $f['name'],
        $antwort
    );
    protokoll($ref, $kind, count($files), ($sent ? 'zugestellt: ' : 'FEHLER: ') . $antwort);
    if ($kind !== 'widerruf') {
        analyseEreignis($sent, $kind, $f['audience'], count($files), $antwort, istTestauftrag($f['name'], $message));
    }

    if (!$sent) {
        zsVorgangFreigeben($vorgang);
        fail(500, 'Ihre Anfrage konnte gerade nicht zugestellt werden. Bitte schreiben Sie uns direkt per WhatsApp oder an ' . RECIPIENT . '.');
    }
    zsVorgangFertig($vorgang);

    // KI-Sachbearbeiter (docs/ki-sachbearbeiter/): Kopie für die Vorprüfung der Unterlagen. Erst NACH
    // der Zustellung, nur wenn die Annahme im Admin-Bereich eingeschaltet ist (ausgeliefert: aus), und
    // ohne Einfluss auf die Antwort an den Kunden.
    if (in_array($kind, ['auftrag', 'unterlagen'], true)) {
        sachbearbeiterAnnahme($ref, $kind, $f, $message, $files);
    }
}

// Die Anfrage ist zugestellt – erst jetzt die Zahlung anlegen. Scheitert Stripe, bleibt die
// Anfrage gültig: Der Kunde sieht seine Referenz und einen Link, mit dem er später bezahlen kann.
$ergebnis = ['ok' => true, 'reference' => $ref];
$stripeFehler = '';
if ($zahlung !== null) {
    // Klick-Kennung einer Google-Anzeige zur Auftragsnummer legen. Der Browser schickt sie nur nach
    // Einwilligung in die Werbe-Messung mit; sie geht weder an Stripe noch in eine E-Mail.
    zsKlickMerke($ref, $_POST);
    $checkoutUrl = $zahlungMoeglich ? checkoutAnlegen($ref, $zahlung, $f['email'], $stripeFehler, 0, $codes['vollstaendig']) : null;
    if (!$zahlungMoeglich) {
        $stripeFehler = 'kein Stripe-Zugang hinterlegt';
        zsMerke($ref, 'offen', $zahlung['summe']);
    }
    protokoll($ref, 'zahlung', 0, $checkoutUrl !== null
        ? 'Checkout angelegt: ' . euroText($zahlung['summe'])
        : 'CHECKOUT-FEHLER: ' . $stripeFehler);
    $ergebnis['zahlungslink'] = zahlungToken($ref, $zahlung);
    $ergebnis += $checkoutUrl !== null ? ['checkoutUrl' => $checkoutUrl] : ['zahlungFehler' => true];
}

antwortSenden($ergebnis);

// -- Nach der Antwort: Der Kunde ist schon auf dem Weg zur Zahlung ------------
if ($vorgangStand === 'neu') {
    if ($zahlung !== null && $zahlungMoeglich && $stripeFehler !== '') {
        // Der Auftrag kam als normale Bestellung an, aber Stripe hat abgelehnt: sofort Bescheid geben.
        $egal = '';
        sendMail(
            'ZAHLUNG GESTÖRT: ' . $ref . ' (' . euroText($zahlung['summe']) . ')',
            "Der Kunde wollte bezahlen, aber Stripe hat keine Zahlungsseite geliefert.\r\n\r\n"
                . 'Referenz:      ' . $ref . "\r\n"
                . 'Meldung:       ' . $stripeFehler . "\r\n\r\n"
                . 'Der Auftrag selbst ist angekommen. Der Kunde hat einen Link, mit dem er es noch einmal versuchen kann. '
                . 'Kommt diese Meldung öfter, bitte das Stripe-Konto und die Schlüssel prüfen.',
            [], '', '', $egal
        );
    }
    if ($hasEmail) {
        $kmAntwort = '';
        $kmOk = $kind === 'unterlagen'
            ? (count($files) > 0 && kmUnterlagenErhalten($f['email'], $f['name'], $ref, count($files), $kmAntwort))
            : ($kind === 'widerruf' ? kmWiderruf($f['email'], $f['name'], $ref, $widerruf, $kmAntwort)
            : ($gewerbe !== null ? kmGewerbe($f['email'], $f['name'], $ref, $gewerbe, $kmAntwort)
            : kmBestellung($f['email'], $f['name'], $ref, $f['service'], $zahlung, count($files) > count($codes['dateien']) || $codes['vollstaendig'], $kmAntwort)));
        protokoll($ref, 'kundenmail', 0, ($kmOk ? 'zugestellt: ' : 'FEHLER: ') . $kmAntwort);
    }
}
exit;

// -- Hilfsfunktionen ---------------------------------------------------------

/**
 * Entfernt Zeilenumbrüche und Steuerzeichen. Pflicht für alles, was in
 * E-Mail-Kopfzeilen landen kann - sonst ist Header-Injection möglich.
 */
function clean($value): string
{
    $s = is_string($value) ? $value : '';
    $s = preg_replace('/[\r\n\t\x00-\x1F\x7F]+/u', ' ', $s);
    return trim(mb_substr(is_string($s) ? $s : '', 0, 200));
}

function reference(): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne I/O/0/1 - am Telefon vorlesbar
    $code = '';
    for ($i = 0; $i < 4; $i++) {
        $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }
    return REFERENCE_PREFIX . '-' . date('Ymd') . '-' . $code;
}

function respond(array $payload): void
{
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Schickt die Antwort an den Browser und arbeitet danach weiter (Kundenmail, Hinweise an das Team).
 * Wo der Server das nicht kann, wartet der Browser einfach ein bis zwei Sekunden länger.
 */
function antwortSenden(array $payload): void
{
    ignore_user_abort(true);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    }
}

function fail(int $status, string $error, string $field = ''): void
{
    http_response_code($status);
    $payload = ['ok' => false, 'error' => $error];
    if ($field !== '') {
        $payload['field'] = $field;
    }
    respond($payload);
}

/** Einfache Drosselung gegen Formular-Spam, gezählt je IP in einer Temp-Datei. */
function enforceRateLimit(): void
{
    $ip   = $_SERVER['REMOTE_ADDR'] ?? 'unbekannt';
    $path = sys_get_temp_dir() . '/kzp-rate-' . hash('sha256', $ip) . '.txt';
    $now  = time();

    $hits = [];
    if (is_readable($path)) {
        $raw = (string) file_get_contents($path);
        foreach (explode(',', $raw) as $stamp) {
            $t = (int) $stamp;
            if ($t > $now - RATE_WINDOW) {
                $hits[] = $t;
            }
        }
    }
    if (count($hits) >= RATE_LIMIT) {
        fail(429, 'Es sind sehr viele Anfragen von Ihrem Anschluss eingegangen. Bitte versuchen Sie es in einigen Minuten erneut - oder schreiben Sie uns direkt per WhatsApp.');
    }
    $hits[] = $now;
    @file_put_contents($path, implode(',', $hits), LOCK_EX);
}

/**
 * Liest die Uploads aus $_FILES['dateien'] und prüft jede Datei einzeln (dateiLesen).
 * $gesamt zählt die Bytes aller Dateien dieser Anfrage mit, auch der Codefotos danach.
 *
 * @return array<int, array{name:string, mime:string, data:string, size:int}>
 */
function collectFiles(int &$gesamt): array
{
    if (!isset($_FILES['dateien']) || !is_array($_FILES['dateien']['name'])) {
        return [];
    }

    $out   = [];
    $count = count($_FILES['dateien']['name']);

    if ($count > MAX_FILES) {
        fail(422, 'Bitte senden Sie höchstens ' . MAX_FILES . ' Dateien auf einmal.', 'dateien');
    }

    $i = 0;
    foreach (array_keys($_FILES['dateien']['name']) as $schluessel) {
        $i++;
        $datei = dateiLesen($_FILES['dateien'], $schluessel, $gesamt, 'dateien', sprintf('%02d-', $i));
        if ($datei !== null) {
            $out[] = $datei;
        }
    }

    return $out;
}

/**
 * Prüft eine hochgeladene Datei: Fehlercode, Größe, Endung und tatsächlichen Inhaltstyp (finfo), nicht den vom
 * Browser gemeldeten – Letzterer ist frei wählbar und damit wertlos. null = kein Upload in diesem Feld.
 * Der Dateiname wird neu vergeben: Originalnamen können Sonderzeichen enthalten, die in MIME-Kopfzeilen Ärger machen.
 *
 * @param array $liste       ein Eintrag aus $_FILES mit Unterlisten name, error, tmp_name, size
 * @param string|null $stamm fester Name ohne Endung; null = aus dem Originalnamen
 * @return array{name:string, mime:string, data:string, size:int}|null
 */
function dateiLesen(array $liste, int|string $i, int &$gesamt, string $feld, string $praefix, ?string $stamm = null): ?array
{
    $error = (int) ($liste['error'][$i] ?? UPLOAD_ERR_NO_FILE);
    if ($error === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    $original = (string) ($liste['name'][$i] ?? '');
    $label    = safeStem($original);

    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
        fail(413, 'Die Datei "' . $label . '" ist zu groß (max. 10 MB je Datei).', $feld);
    }
    if ($error !== UPLOAD_ERR_OK) {
        fail(400, 'Die Datei "' . $label . '" konnte nicht übertragen werden. Bitte erneut versuchen.', $feld);
    }

    $tmp = (string) ($liste['tmp_name'][$i] ?? '');
    if (!is_uploaded_file($tmp)) {
        fail(400, 'Ungültiger Upload.', $feld);
    }

    $size = (int) ($liste['size'][$i] ?? 0);
    if ($size <= 0) {
        return null;
    }
    if ($size > MAX_FILE_BYTES) {
        fail(413, 'Die Datei "' . $label . '" ist zu groß (max. 10 MB je Datei).', $feld);
    }

    $gesamt += $size;
    if ($gesamt > MAX_TOTAL_BYTES) {
        fail(413, 'Die Dateien sind zusammen zu groß (max. 25 MB). Bitte senden Sie sie in zwei Nachrichten.', $feld);
    }

    $ext = strtolower((string) pathinfo($original, PATHINFO_EXTENSION));
    if (!isset(ALLOWED[$ext])) {
        fail(415, '"' . $label . '" hat ein nicht unterstütztes Format. Erlaubt sind Fotos (JPG, PNG, HEIC, WEBP) und PDF.', $feld);
    }

    // HEIC/HEIF erkennt finfo je nach Serverversion nicht zuverlässig;
    // dort bleibt die Endungsprüfung oben die maßgebliche Schranke.
    $finfo    = new finfo(FILEINFO_MIME_TYPE);
    $detected = $finfo->file($tmp);
    $detected = is_string($detected) ? $detected : 'application/octet-stream';
    $isHeic   = in_array($ext, ['heic', 'heif'], true);

    if (!$isHeic && $detected !== ALLOWED[$ext] && strpos($detected, 'image/') !== 0) {
        fail(415, 'Der Inhalt von "' . $label . '" passt nicht zum Dateityp. Bitte laden Sie die Datei erneut hoch.', $feld);
    }

    $data = file_get_contents($tmp);
    if ($data === false) {
        fail(500, 'Die Datei "' . $label . '" konnte nicht gelesen werden.', $feld);
    }

    return [
        'name' => $praefix . ($stamm ?? $label) . '.' . $ext,
        'mime' => $isHeic ? ALLOWED[$ext] : $detected,
        'data' => $data,
        'size' => $size,
    ];
}

/**
 * Sicherheitscodes und Fahrgestellnummer prüfen (dieselben Regeln wie lib/codes.ts). Je Feld ein Foto
 * ($_FILES['codefoto'][art]) oder die Zeichen (code_art). Eingetipptes wird immer geprüft, außer bei der
 * Fahrgestellnummer mit Foto, denn vor 1981 gab es kürzere Nummern.
 *
 * Eine bezahlte Abmeldung braucht alle Codes; „keine Codes“ zählt dann nicht, denn ohne Codes nehmen wir kein Geld.
 * Ausnahme: Ein Formular von vor der Umstellung (offen gebliebener Tab, ohne codes_fuer) kennt die Felder nicht und könnte
 * die Fehlermeldung nicht anzeigen. Solche Aufträge kommen an wie bisher, das Team fordert die Codes an.
 * Die Zeilen gehen nur in die E-Mail an das Team, nie in die Kundenmail, die Auswertung oder das Protokoll.
 *
 * vollstaendig: Bei der Abmeldung liegt damit alles vor, die Bestätigung fragt die Codes nicht noch einmal ab.
 *
 * @return array{zeilen: list<string>, dateien: list<array{name:string, mime:string, data:string, size:int}>, vollstaendig: bool}
 */
function codesEinlesen(?array $zahlung, int &$gesamt): array
{
    $bezahlteAbmeldung = $zahlung !== null && $zahlung['leistung'] === 'abmeldung';
    if ($bezahlteAbmeldung && !isset($_POST['codes_fuer'])) {
        return ['zeilen' => ['  Nicht abgefragt (Formular von vor dem 22.12.2026). Bitte Codes und Fahrgestellnummer beim Kunden anfordern.'], 'dateien' => [], 'vollstaendig' => false];
    }
    $fuer = $bezahlteAbmeldung ? 'abmeldung' : clean($_POST['codes_fuer'] ?? '');
    if (!isset(CODE_ARTEN[$fuer])) {
        return ['zeilen' => [], 'dateien' => [], 'vollstaendig' => false];
    }
    $abmeldung = $fuer === 'abmeldung';
    if ($abmeldung && !$bezahlteAbmeldung && ($_POST['codes_fehlen'] ?? '') === 'ja') {
        return ['zeilen' => ['  Laut Kunde hat der Fahrzeugschein KEIN Codefeld. Online geht die Abmeldung so nicht; bitte den Weg klären.'], 'dateien' => [], 'vollstaendig' => false];
    }
    $einSchild = $abmeldung && ($_POST['einschild'] ?? '') === 'ja';
    $fotos = $_FILES['codefoto'] ?? null;

    $zeilen  = [];
    $dateien = [];
    foreach (CODE_ARTEN[$fuer] as $art) {
        $code = CODE_FELDER[$art];
        $feld = 'code_' . $art;
        if ($art === 'vorne' && $einSchild) {
            $zeilen[] = codeZeile($code['name'], 'entfällt, nur hinten ein Kennzeichen');
            continue;
        }
        $foto = is_array($fotos) && is_array($fotos['name'] ?? null) && isset($fotos['name'][$art])
            ? dateiLesen($fotos, $art, $gesamt, $feld, 'Code-', str_replace([' ', '(', ')'], ['-', '', ''], $code['name']))
            : null;
        $roh  = clean($_POST[$feld] ?? '');
        $text = $art === 'fin' ? preg_replace('/[\s.\-]+/u', '', mb_strtoupper($roh)) : preg_replace('/\s+/u', '', $roh);
        $text = is_string($text) ? $text : '';

        if ($art === 'fin') {
            if ($foto === null) {
                if ($text === '') {
                    if ($abmeldung) {
                        fail(422, 'Bitte geben Sie die Fahrgestellnummer an: 17 Zeichen aus Feld E im Fahrzeugschein oder ein Foto der Vorderseite.', $feld);
                    }
                    continue;
                }
                if (preg_match('/^[A-Z0-9]+$/', $text) !== 1) {
                    fail(422, 'In der Fahrgestellnummer gibt es nur Buchstaben und Ziffern.', $feld);
                }
                if (strlen($text) !== $code['laenge']) {
                    fail(422, 'Die Fahrgestellnummer hat ' . $code['laenge'] . ' Zeichen, hier stehen ' . strlen($text)
                        . '. Ist sie bei Ihrem älteren Fahrzeug kürzer? Dann wählen Sie bitte ein Foto.', $feld);
                }
                if (preg_match('/[IOQ]/', $text) === 1) {
                    fail(422, 'I, O und Q kommen in der Fahrgestellnummer nicht vor. Meist ist die Ziffer 1 oder 0 gemeint.', $feld);
                }
            }
            $text = mb_substr($text, 0, 30);
        } elseif ($text === '') {
            if ($foto === null) {
                if ($abmeldung) {
                    fail(422, $code['name'] . ': Bitte Foto wählen oder die ' . $code['laenge'] . ' Zeichen eintippen.', $feld);
                }
                continue;
            }
        } elseif (preg_match('/^[A-Za-z0-9]{' . $code['laenge'] . '}$/', $text) !== 1) {
            fail(422, $code['name'] . ': Dieser Code hat genau ' . $code['laenge'] . ' Zeichen, nur Buchstaben und Ziffern.', $feld);
        } elseif (preg_match('/[IilOo]/', $text) === 1) {
            fail(422, $code['name'] . ': I, i, l und O kommen in den Codes nicht vor. Meist ist die Ziffer 1 oder 0 gemeint.', $feld);
        }

        if ($foto !== null) {
            $dateien[] = $foto;
        }
        $zeilen[] = codeZeile($code['name'], implode(', ', array_filter([
            $text,
            $foto === null ? '' : 'Foto im Anhang (' . $foto['name'] . ')',
        ], static fn(string $t): bool => $t !== '')));
    }
    return ['zeilen' => $zeilen, 'dateien' => $dateien, 'vollstaendig' => $abmeldung];
}

function codeZeile(string $name, string $wert): string
{
    return '  ' . str_pad($name . ':', 26) . $wert;
}

/** Reduziert einen Dateinamen auf unbedenkliche Zeichen. */
function safeStem(string $original): string
{
    $stem = (string) pathinfo($original, PATHINFO_FILENAME);
    $stem = preg_replace('/[^A-Za-z0-9_-]+/', '-', $stem);
    $stem = trim(is_string($stem) ? $stem : '', '-');
    return $stem === '' ? 'unterlage' : substr($stem, 0, 40);
}

function widerrufBody(array $f, string $vertrag, string $ref): string
{
    return implode("\r\n", [
        'WIDERRUF über ' . SITE_DOMAIN,
        str_repeat('=', 52),
        '',
        'Vertrag:      ' . $vertrag,
        'Name:         ' . $f['name'],
        'E-Mail:       ' . $f['email'],
        'Eingegangen:  ' . date('d.m.Y H:i:s'),
        'Vorgang:      ' . $ref,
        '',
        'Bitte sofort: Bearbeitung anhalten, Vertrag zuordnen und prüfen, ob etwas zu erstatten ist.',
        'Zahlungen müssen spätestens 14 Tage nach Eingang des Widerrufs zurückgezahlt sein.',
        'Der Kunde hat eine Eingangsbestätigung mit Datum und Uhrzeit bekommen.',
    ]);
}

function buildBody(string $kind, array $f, string $message, array $files, string $ref, array $zahlungZeilen = [], ?array $gewerbe = null, array $codeZeilen = []): string
{
    $lines = [];
    $lines[] = $kind === 'unterlagen'
        ? 'Nachgereichte Unterlagen über ' . SITE_DOMAIN
        : ($gewerbe !== null ? 'Angebotsanfrage eines Betriebs über ' . SITE_DOMAIN : ($zahlungZeilen !== [] ? 'Neuer Auftrag mit Online-Zahlung über ' : 'Neue Auftragsanfrage über ') . SITE_DOMAIN);
    $lines[] = str_repeat('=', 52);
    $lines[] = '';
    $lines[] = 'Referenz:     ' . $ref;

    if ($f['service'] !== '') {
        $lines[] = 'Leistung:     ' . $f['service'];
    }
    foreach ($zahlungZeilen as $zeile) {
        $lines[] = $zeile;
    }
    if ($f['audience'] !== '') {
        $lines[] = 'Kundenart:    ' . $f['audience'];
    }
    if ($gewerbe !== null) {
        $lines[] = '';
        $lines[] = 'Firma:        ' . $gewerbe['firma'];
        $lines[] = 'Anmeldungen:  ' . $gewerbe['anmeldungen'] . ' im Monat';
        $lines[] = 'Abmeldungen:  ' . $gewerbe['abmeldungen'] . ' im Monat';
    }

    $lines[] = '';
    $lines[] = 'Name:         ' . $f['name'];
    if ($f['email'] !== '') {
        $lines[] = 'E-Mail:       ' . $f['email'];
    }
    if ($f['phone'] !== '') {
        $lines[] = 'Telefon:      ' . $f['phone'];
    }
    if ($f['zip'] !== '' || $f['city'] !== '') {
        $lines[] = 'PLZ / Ort:    ' . trim($f['zip'] . ' ' . $f['city']);
    }
    if ($f['vehicle'] !== '') {
        $lines[] = 'Fahrzeug:     ' . $f['vehicle'];
    }

    if ($codeZeilen !== []) {
        $lines[] = '';
        $lines[] = 'Codes und Fahrgestellnummer (vom Kunden, Fotos bitte gegenlesen):';
        foreach ($codeZeilen as $zeile) {
            $lines[] = $zeile;
        }
    }

    if ($message !== '') {
        $lines[] = '';
        $lines[] = 'Anmerkung des Kunden:';
        $lines[] = mb_substr($message, 0, 4000);
    }

    $lines[] = '';
    if ($gewerbe !== null) {
        $lines[] = 'Nächster Schritt: Angebot schicken (auf diese E-Mail antworten).';
    } elseif (count($files) === 0) {
        $lines[] = 'Unterlagen:   keine mitgesendet (Kunde reicht sie per WhatsApp oder Upload-Link nach)';
    } else {
        $lines[] = 'Unterlagen:   ' . count($files) . ' Datei(en) im Anhang';
        foreach ($files as $file) {
            $lines[] = sprintf('  - %s (%s KB)', $file['name'], number_format($file['size'] / 1024, 0, ',', '.'));
        }
    }

    $lines[] = '';
    $lines[] = str_repeat('-', 52);
    $lines[] = 'Eingegangen:  ' . date('d.m.Y H:i:s');
    if ($f['email'] !== '') {
        $lines[] = 'Antworten Sie einfach auf diese E-Mail - sie geht an den Kunden.';
    }

    return implode("\r\n", $lines);
}

/**
 * Zustellprotokoll: eine Zeile je Anfrage, außerhalb des Web-Ordners
 * (Kontowurzel/formular-protokoll/), ohne personenbezogene Daten.
 * Fällt auf das Temp-Verzeichnis zurück, wenn dort nicht geschrieben werden kann.
 */
function protokoll(string $ref, string $kind, int $dateien, string $ergebnis): void
{
    $zeile = date('c') . "\t" . $ref . "\t" . $kind . "\t" . $dateien . " Datei(en)\t"
        . mb_substr((string) preg_replace('/[\r\n\t]+/', ' ', $ergebnis), 0, 300) . "\n";
    $verzeichnisse = [dirname(__DIR__, 2) . '/formular-protokoll', sys_get_temp_dir()];
    foreach ($verzeichnisse as $dir) {
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
        }
        if (is_dir($dir) && is_writable($dir)
            && @file_put_contents($dir . '/zustellung-' . date('Y-m') . '.log', $zeile, FILE_APPEND | LOCK_EX) !== false) {
            return;
        }
    }
}

/** Eigener Testauftrag? Erkannt am Wort „Testauftrag“ oder „Testbestellung“ in Name oder Nachricht. Wirkt nur auf die Statistik. */
function istTestauftrag(string $name, string $nachricht): bool
{
    return preg_match('/\btest(auftrag|bestellung)\b/iu', $name . ' ' . $nachricht) === 1;
}

/**
 * Eigene Webanalyse (api/analytics-lib.php): Zustellung als Server-Ereignis zählen – das ist
 * die maßgebliche Zahl im Dashboard (/analytics/), unabhängig von Werbeblockern im Browser.
 * Gespeichert werden nur anonyme Angaben: Sitzungskennung aus dem Browser, Leistungskürzel,
 * Privat/Gewerbe, Anzahl Dateien, bei Fehlern der dreistellige Code des Mailservers.
 * Keine Referenznummer, keine Namen oder Inhalte. Darf den Versand nie stören.
 * Testaufträge bekommen ein Kennzeichen, damit sie in der Auswertung nicht mitzählen.
 */
function analyseEreignis(bool $sent, string $kind, string $audience, int $dateien, string $antwort, bool $test = false): void
{
    $lib = __DIR__ . '/analytics-lib.php';
    if (!is_file($lib)) {
        return;
    }
    try {
        require_once $lib;
        $code = preg_match('/\b([2-5]\d\d)\b/', $antwort, $m) === 1 ? $m[1] : '';
        kzp_log_event([
            'event'      => !$sent ? 'order_failed_server'
                : ['unterlagen' => 'documents_confirmed_server', 'gewerbe' => 'b2b_confirmed_server', 'auftrag' => 'order_confirmed_server'][$kind],
            'session_id' => (string) ($_POST['analyse_sid'] ?? ''),
            'service'    => $kind === 'auftrag' ? (string) ($_POST['analyse_service'] ?? '') : '',
            'path'       => ['unterlagen' => '/unterlagen/', 'gewerbe' => '/gewerbe/', 'auftrag' => '/auftrag/'][$kind],
            'device'     => kzp_device_from_ua((string) ($_SERVER['HTTP_USER_AGENT'] ?? '')),
            'meta'       => array_filter([
                'kind'     => $kind,
                'audience' => stripos($audience, 'gewerbe') !== false ? 'gewerbe' : 'privat',
                'files'    => $dateien,
                'code'     => $sent ? '' : $code,
                'test'     => $test ? 1 : '',
            ], fn ($v) => $v !== ''),
        ]);
    } catch (Throwable $e) {
        // Analyse ist Nebensache – die Anfrage ist bereits zugestellt bzw. protokolliert.
    }
}

/**
 * Übergibt die zugestellte Anfrage an den KI-Sachbearbeiter (assistent/intern/sachbearbeiter/Annahme.php).
 *
 * Ist dessen Annahme ausgeschaltet – das ist der Auslieferungszustand – oder fehlt die Datei,
 * geschieht nichts, und es bleibt beim bisherigen Verhalten: Unterlagen werden nicht auf dem
 * Webspace gespeichert. Ist sie eingeschaltet, legt die Annahme Angaben und Dateien verschlüsselt
 * in einen Ordner außerhalb des Web-Ordners; alles Weitere (Auswertung, Löschfrist) erledigt später
 * der Verarbeitungslauf. Hier wird keine Datenbank geöffnet und keine KI aufgerufen.
 *
 * Darf die Anfrage nie stören: Sie ist zu diesem Zeitpunkt bereits per E-Mail zugestellt. Fehler
 * werden verschluckt, Ausgaben verworfen.
 */
function sachbearbeiterAnnahme(string $ref, string $kind, array $f, string $message, array $files): void
{
    $lib = dirname(__DIR__) . '/assistent/intern/sachbearbeiter/Annahme.php';
    if (!is_file($lib)) {
        return;
    }
    ob_start();
    try {
        require_once $lib;
        \KZP\Assistent\Sachbearbeiter\Annahme::uebernimm([
            'referenz'      => $ref,
            'art'           => $kind,
            'leistung'      => $f['service'],
            'leistung_slug' => (string) ($_POST['analyse_service'] ?? ''),
            'kundenart'     => $f['audience'],
            'name'          => $f['name'],
            'email'         => $f['email'],
            'telefon'       => $f['phone'],
            'plz'           => $f['zip'],
            'ort'           => $f['city'],
            'fahrzeug'      => $f['vehicle'],
            'anmerkung'     => $message,
        ], $files);
    } catch (Throwable $e) {
        // Bewusst leer: siehe oben.
    } finally {
        ob_end_clean();
    }
}

/** Rechnet ini-Angaben wie "8M" oder "512K" in Bytes um. */
function toBytes(string $value): int
{
    $value = trim($value);
    if ($value === '') {
        return 0;
    }
    $number = (int) $value;
    switch (strtolower(substr($value, -1))) {
        case 'g': return $number * 1024 * 1024 * 1024;
        case 'm': return $number * 1024 * 1024;
        case 'k': return $number * 1024;
        default:  return $number;
    }
}

