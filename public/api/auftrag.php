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
 *   Fehler:  { "ok": false, "error": "...", "field": "zip" }
 */

declare(strict_types=1);

// -- Konfiguration -----------------------------------------------------------
/**
 * Empfänger: neues Postfach seit 20.11.2026 (muss zu site.contact.email passen).
 * Absender: das per SMTP angemeldete Postfach (siehe mailZugang()). Beide Domains
 * liegen im selben all-inkl-Vertrag, SPF und DMARC greifen also für beide.
 */
const RECIPIENT       = 'info@kfz-zulassungsprofis.de';
/**
 * Absender, falls der SMTP-Benutzername keine E-Mail-Adresse ist. Ist er eine,
 * wird er selbst Absender – all-inkl nimmt nach der Anmeldung nur eigene Adressen an.
 */
const SENDER          = 'no-reply@deutschezulassung.de';
/** Mailserver des all-inkl-Vertrags (MX beider Domains); in mail-zugang.php überschreibbar. */
const SMTP_HOST       = 'w0216162.kasserver.com';
const SMTP_PORT       = 587;          // STARTTLS; 465 = TLS von Anfang an
const SMTP_TIMEOUT    = 20;           // Sekunden je Schritt
const SENDER_NAME     = 'KFZ-Zulassungsprofis Website';
/** Name der Website in Betreff und Text der Benachrichtigung. */
const SITE_DOMAIN     = 'kfz-zulassungsprofis.de';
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
$kind = (($_POST['kind'] ?? 'auftrag') === 'unterlagen') ? 'unterlagen' : 'auftrag';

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

if (($_POST['consent'] ?? '') !== 'ja') {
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
if ($kind === 'auftrag' && !$hasPhone) {
    fail(422, 'Bitte geben Sie eine Telefonnummer an, unter der wir Sie erreichen.', 'phone');
}
if (!$hasEmail && !$hasPhone) {
    fail(422, 'Bitte hinterlassen Sie eine E-Mail-Adresse oder eine Telefonnummer.', 'contact');
}
if ($kind === 'auftrag') {
    if ($f['service'] === '') {
        fail(422, 'Bitte wählen Sie eine Leistung aus.', 'service');
    }
    if (preg_match('/^\d{5}$/', $f['zip']) !== 1) {
        fail(422, 'Bitte geben Sie eine gültige Postleitzahl an.', 'zip');
    }
}

$files = collectFiles();
$ref   = ($kind === 'unterlagen' && $f['reference'] !== '') ? $f['reference'] : reference();

// -- E-Mail bauen und zustellen ----------------------------------------------
$subject = $kind === 'unterlagen'
    ? 'Unterlagen ' . $ref . ' - ' . $f['name']
    : 'Neue Auftragsanfrage: ' . ($f['service'] !== '' ? $f['service'] . ' ' : '') . $ref . ' - ' . $f['name'];

$antwort = '';
$sent = sendMail(
    $subject,
    buildBody($kind, $f, $message, $files, $ref),
    $files,
    $hasEmail ? $f['email'] : '',
    $f['name'],
    $antwort
);
protokoll($ref, $kind, count($files), ($sent ? 'zugestellt: ' : 'FEHLER: ') . $antwort);
analyseEreignis($sent, $kind, $f['audience'], count($files), $antwort);

if (!$sent) {
    fail(500, 'Ihre Anfrage konnte gerade nicht zugestellt werden. Bitte schreiben Sie uns direkt per WhatsApp oder an ' . RECIPIENT . '.');
}

// KI-Sachbearbeiter (docs/ki-sachbearbeiter/): Kopie für die Vorprüfung der Unterlagen. Erst NACH
// der Zustellung, nur wenn die Annahme im Admin-Bereich eingeschaltet ist (ausgeliefert: aus), und
// ohne Einfluss auf die Antwort an den Kunden.
sachbearbeiterAnnahme($ref, $kind, $f, $message, $files);

respond(['ok' => true, 'reference' => $ref]);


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
 * Liest die Uploads aus $_FILES['dateien'] und prüft jede Datei einzeln.
 * Geprüft wird der tatsächliche Inhaltstyp (finfo), nicht der vom Browser
 * gemeldete - Letzterer ist frei wählbar und damit wertlos.
 *
 * @return array<int, array{name:string, mime:string, data:string, size:int}>
 */
function collectFiles(): array
{
    if (!isset($_FILES['dateien']) || !is_array($_FILES['dateien']['name'])) {
        return [];
    }

    $out   = [];
    $total = 0;
    $count = count($_FILES['dateien']['name']);

    if ($count > MAX_FILES) {
        fail(422, 'Bitte senden Sie höchstens ' . MAX_FILES . ' Dateien auf einmal.', 'dateien');
    }

    for ($i = 0; $i < $count; $i++) {
        $error = (int) $_FILES['dateien']['error'][$i];
        if ($error === UPLOAD_ERR_NO_FILE) {
            continue;
        }

        $original = (string) $_FILES['dateien']['name'][$i];
        $label    = safeStem($original);

        if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
            fail(413, 'Die Datei "' . $label . '" ist zu groß (max. 10 MB je Datei).', 'dateien');
        }
        if ($error !== UPLOAD_ERR_OK) {
            fail(400, 'Die Datei "' . $label . '" konnte nicht übertragen werden. Bitte erneut versuchen.', 'dateien');
        }

        $tmp = (string) $_FILES['dateien']['tmp_name'][$i];
        if (!is_uploaded_file($tmp)) {
            fail(400, 'Ungültiger Upload.', 'dateien');
        }

        $size = (int) $_FILES['dateien']['size'][$i];
        if ($size <= 0) {
            continue;
        }
        if ($size > MAX_FILE_BYTES) {
            fail(413, 'Die Datei "' . $label . '" ist zu groß (max. 10 MB je Datei).', 'dateien');
        }

        $total += $size;
        if ($total > MAX_TOTAL_BYTES) {
            fail(413, 'Die Dateien sind zusammen zu groß (max. 25 MB). Bitte senden Sie sie in zwei Nachrichten.', 'dateien');
        }

        $ext = strtolower((string) pathinfo($original, PATHINFO_EXTENSION));
        if (!isset(ALLOWED[$ext])) {
            fail(415, '"' . $label . '" hat ein nicht unterstütztes Format. Erlaubt sind Fotos (JPG, PNG, HEIC, WEBP) und PDF.', 'dateien');
        }

        // HEIC/HEIF erkennt finfo je nach Serverversion nicht zuverlässig;
        // dort bleibt die Endungsprüfung oben die maßgebliche Schranke.
        $finfo    = new finfo(FILEINFO_MIME_TYPE);
        $detected = $finfo->file($tmp);
        $detected = is_string($detected) ? $detected : 'application/octet-stream';
        $isHeic   = in_array($ext, ['heic', 'heif'], true);

        if (!$isHeic && $detected !== ALLOWED[$ext] && strpos($detected, 'image/') !== 0) {
            fail(415, 'Der Inhalt von "' . $label . '" passt nicht zum Dateityp. Bitte laden Sie die Datei erneut hoch.', 'dateien');
        }

        $data = file_get_contents($tmp);
        if ($data === false) {
            fail(500, 'Die Datei "' . $label . '" konnte nicht gelesen werden.', 'dateien');
        }

        $out[] = [
            // Dateiname neu vergeben: Originalnamen können Sonderzeichen
            // enthalten, die in MIME-Kopfzeilen Ärger machen.
            'name' => sprintf('%02d-%s.%s', $i + 1, $label, $ext),
            'mime' => $isHeic ? ALLOWED[$ext] : $detected,
            'data' => $data,
            'size' => $size,
        ];
    }

    return $out;
}

/** Reduziert einen Dateinamen auf unbedenkliche Zeichen. */
function safeStem(string $original): string
{
    $stem = (string) pathinfo($original, PATHINFO_FILENAME);
    $stem = preg_replace('/[^A-Za-z0-9_-]+/', '-', $stem);
    $stem = trim(is_string($stem) ? $stem : '', '-');
    return $stem === '' ? 'unterlage' : substr($stem, 0, 40);
}

function buildBody(string $kind, array $f, string $message, array $files, string $ref): string
{
    $lines = [];
    $lines[] = $kind === 'unterlagen'
        ? 'Nachgereichte Unterlagen über ' . SITE_DOMAIN
        : 'Neue Auftragsanfrage über ' . SITE_DOMAIN;
    $lines[] = str_repeat('=', 52);
    $lines[] = '';
    $lines[] = 'Referenz:     ' . $ref;

    if ($f['service'] !== '') {
        $lines[] = 'Leistung:     ' . $f['service'];
    }
    if ($f['audience'] !== '') {
        $lines[] = 'Kundenart:    ' . $f['audience'];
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

    if ($message !== '') {
        $lines[] = '';
        $lines[] = 'Anmerkung des Kunden:';
        $lines[] = mb_substr($message, 0, 4000);
    }

    $lines[] = '';
    if (count($files) === 0) {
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
 * Baut die Nachricht als multipart/mixed (Text + Anhänge) und stellt sie
 * angemeldet per SMTP zu. $antwort enthält die letzte Antwort des Mailservers
 * bzw. den Fehlergrund – für das Zustellprotokoll, nie für den Kunden.
 */
function sendMail(string $subject, string $body, array $files, string $replyTo, string $replyName, string &$antwort): bool
{
    $zugang = mailZugang();
    if ($zugang === null) {
        $antwort = 'kein Mailzugang hinterlegt';
        return false;
    }
    $absender = $zugang['absender'];
    $boundary = 'kzp' . bin2hex(random_bytes(16));

    $headers = [
        'Date: ' . date('r'),
        'From: ' . mimeWord(SENDER_NAME) . ' <' . $absender . '>',
        'To: <' . RECIPIENT . '>',
        'Subject: ' . mimeWord($subject),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . SITE_DOMAIN . '>',
        'MIME-Version: 1.0',
        'Content-Type: multipart/mixed; boundary="' . $boundary . '"',
        'X-Mailer: kfz-zulassungsprofis-form',
    ];
    if ($replyTo !== '') {
        $headers[] = 'Reply-To: ' . mimeWord($replyName) . ' <' . $replyTo . '>';
    }

    $parts   = [];
    $parts[] = '--' . $boundary;
    $parts[] = 'Content-Type: text/plain; charset=UTF-8';
    $parts[] = 'Content-Transfer-Encoding: base64';
    $parts[] = '';
    $parts[] = chunk_split(base64_encode($body));

    foreach ($files as $file) {
        $parts[] = '--' . $boundary;
        $parts[] = 'Content-Type: ' . $file['mime'] . '; name="' . $file['name'] . '"';
        $parts[] = 'Content-Transfer-Encoding: base64';
        $parts[] = 'Content-Disposition: attachment; filename="' . $file['name'] . '"';
        $parts[] = '';
        $parts[] = chunk_split(base64_encode($file['data']));
    }

    $parts[] = '--' . $boundary . '--';
    $parts[] = '';

    $nachricht = implode("\r\n", $headers) . "\r\n\r\n" . implode("\r\n", $parts);

    return smtpSitzung($zugang, ['von' => $absender, 'an' => RECIPIENT, 'daten' => $nachricht], $antwort);
}

/**
 * Zugangsdaten aus api/mail-zugang.php (vom Deploy geschrieben, nicht im Repository).
 * Rückgabe null, wenn die Datei fehlt oder unvollständig ist.
 *
 * @return array{host:string,port:int,user:string,pass:string,absender:string}|null
 */
function mailZugang(): ?array
{
    static $cache = false;
    if ($cache !== false) {
        return $cache;
    }
    $pfad = __DIR__ . '/mail-zugang.php';
    $z = is_file($pfad) ? include $pfad : null;
    if (!is_array($z) || empty($z['user']) || empty($z['pass'])) {
        return $cache = null;
    }
    $user = (string) $z['user'];
    return $cache = [
        'host'     => (string) ($z['host'] ?? SMTP_HOST) ?: SMTP_HOST,
        'port'     => (int) ($z['port'] ?? SMTP_PORT) ?: SMTP_PORT,
        'user'     => $user,
        'pass'     => (string) $z['pass'],
        'absender' => filter_var($user, FILTER_VALIDATE_EMAIL) !== false ? $user : SENDER,
    ];
}

/**
 * Eine SMTP-Sitzung: verbinden, verschlüsseln, anmelden und – wenn $post
 * übergeben wird – genau eine Nachricht einliefern. Ohne $post nur Anmeldetest.
 * true nur, wenn jeder Schritt mit dem erwarteten Code beantwortet wurde.
 *
 * @param array{host:string,port:int,user:string,pass:string,absender:string} $z
 * @param array{von:string,an:string,daten:string}|null $post
 */
function smtpSitzung(array $z, ?array $post, string &$antwort): bool
{
    $tlsDirekt = $z['port'] === 465;
    $kontext = stream_context_create(['ssl' => [
        'peer_name'         => $z['host'],
        'verify_peer'       => true,
        'verify_peer_name'  => true,
        'SNI_enabled'       => true,
    ]]);
    $errno = 0;
    $errstr = '';
    $s = @stream_socket_client(
        ($tlsDirekt ? 'ssl://' : 'tcp://') . $z['host'] . ':' . $z['port'],
        $errno,
        $errstr,
        SMTP_TIMEOUT,
        STREAM_CLIENT_CONNECT,
        $kontext
    );
    if ($s === false) {
        $antwort = 'Verbindung fehlgeschlagen: ' . $errstr;
        return false;
    }
    stream_set_timeout($s, SMTP_TIMEOUT);

    $schritt = static function (?string $befehl, array $erwartet, string $name) use ($s, &$antwort): bool {
        if ($befehl !== null && fwrite($s, $befehl . "\r\n") === false) {
            $antwort = $name . ': Schreiben fehlgeschlagen';
            return false;
        }
        $text = '';
        while (($zeile = fgets($s, 2048)) !== false) {
            $text .= $zeile;
            // Mehrzeilige Antworten: „250-…“ geht weiter, „250 …“ ist die letzte Zeile.
            if (strlen($zeile) < 4 || $zeile[3] !== '-') {
                break;
            }
        }
        $code = (int) substr($text, 0, 3);
        $antwort = $name . ': ' . trim(preg_replace('/\s+/', ' ', $text) ?? '');
        return in_array($code, $erwartet, true);
    };

    $ok = $schritt(null, [220], 'Begrüßung')
        && $schritt('EHLO ' . SITE_DOMAIN, [250], 'EHLO');
    if ($ok && !$tlsDirekt) {
        $ok = $schritt('STARTTLS', [220], 'STARTTLS');
        if ($ok && @stream_socket_enable_crypto($s, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT) !== true) {
            $ok = false;
            $antwort = 'TLS-Aufbau fehlgeschlagen (Zertifikat oder Verschlüsselung)';
        }
        $ok = $ok && $schritt('EHLO ' . SITE_DOMAIN, [250], 'EHLO nach STARTTLS');
    }
    $ok = $ok
        && $schritt('AUTH LOGIN', [334], 'AUTH')
        && $schritt(base64_encode($z['user']), [334], 'AUTH Benutzer')
        && $schritt(base64_encode($z['pass']), [235], 'AUTH Passwort');

    if ($ok && $post !== null) {
        // Punkt am Zeilenanfang verdoppeln (RFC 5321, „dot-stuffing“), Zeilenenden als CRLF.
        $daten = preg_replace('/(?<=\r\n)\./', '..', "\r\n" . str_replace(["\r\n", "\n"], ["\n", "\r\n"], $post['daten']));
        $daten = substr((string) $daten, 2);
        if (substr($daten, -2) !== "\r\n") {
            $daten .= "\r\n";
        }
        $ok = $schritt('MAIL FROM:<' . $post['von'] . '>', [250], 'MAIL FROM')
            && $schritt('RCPT TO:<' . $post['an'] . '>', [250, 251], 'RCPT TO')
            && $schritt('DATA', [354], 'DATA');
        if ($ok) {
            foreach (str_split($daten, 65536) as $stueck) {
                if (fwrite($s, $stueck) === false) {
                    $ok = false;
                    $antwort = 'DATA: Schreiben fehlgeschlagen';
                    break;
                }
            }
            $ok = $ok && $schritt('.', [250], 'Einlieferung');
        }
    }

    $letzte = $antwort;
    $schritt('QUIT', [221], 'QUIT');
    $antwort = $letzte;
    fclose($s);
    return $ok;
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

/**
 * Eigene Webanalyse (api/analytics-lib.php): Zustellung als Server-Ereignis zählen – das ist
 * die maßgebliche Zahl im Dashboard (/analytics/), unabhängig von Werbeblockern im Browser.
 * Gespeichert werden nur anonyme Angaben: Sitzungskennung aus dem Browser, Leistungskürzel,
 * Privat/Gewerbe, Anzahl Dateien, bei Fehlern der dreistellige Code des Mailservers.
 * Keine Referenznummer, keine Namen oder Inhalte. Darf den Versand nie stören.
 */
function analyseEreignis(bool $sent, string $kind, string $audience, int $dateien, string $antwort): void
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
                : ($kind === 'unterlagen' ? 'documents_confirmed_server' : 'order_confirmed_server'),
            'session_id' => (string) ($_POST['analyse_sid'] ?? ''),
            'service'    => $kind === 'auftrag' ? (string) ($_POST['analyse_service'] ?? '') : '',
            'path'       => $kind === 'unterlagen' ? '/unterlagen/' : '/auftrag/',
            'device'     => kzp_device_from_ua((string) ($_SERVER['HTTP_USER_AGENT'] ?? '')),
            'meta'       => array_filter([
                'kind'     => $kind,
                'audience' => stripos($audience, 'gewerbe') !== false ? 'gewerbe' : 'privat',
                'files'    => $dateien,
                'code'     => $sent ? '' : $code,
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

/** Kodiert Umlaute für Betreff und Anzeigenamen (RFC 2047). */
function mimeWord(string $text): string
{
    if (preg_match('/^[\x20-\x7E]*$/', $text) === 1) {
        return $text;
    }
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
}
