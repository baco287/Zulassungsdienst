<?php
/**
 * Mailversand der Website: Formular-Anfragen (api/auftrag.php) und Zahlungsmeldungen
 * (api/stripe-webhook.php) gehen über dasselbe angemeldete SMTP-Postfach.
 *
 * Die Zugangsdaten stehen NICHT im Repository. Der Deploy schreibt sie aus den
 * GitHub-Secrets in api/mail-zugang.php (siehe scripts/mail-zugang.mjs).
 *
 * Diese Datei definiert nur Konstanten und Funktionen; ein direkter Aufruf gibt nichts aus.
 */

declare(strict_types=1);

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
    // Nur für Testläufe auf dem eigenen Rechner: Nachrichten als Datei ablegen statt senden.
    // Auf dem Webspace läuft PHP nie als „cli-server“, dort ist dieser Zweig tot.
    if ((PHP_SAPI === 'cli' || PHP_SAPI === 'cli-server') && is_string($ablage = getenv('KZP_TEST_POST')) && $ablage !== '') {
        if (is_file($ablage . '/AUSFALL') || ($post !== null && is_file($ablage . '/AUSFALL-' . md5($post['an'])))) {
            $antwort = 'Einlieferung: 451 Testausfall';
            return false;
        }
        if ($post !== null) {
            file_put_contents(sprintf('%s/%s-%s.eml', $ablage, str_replace('.', '', sprintf('%.6F', microtime(true))), bin2hex(random_bytes(3))),
                'X-Test-An: ' . $post['an'] . "\r\n" . $post['daten']);
        }
        $antwort = 'Einlieferung: 250 Test';
        return true;
    }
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

/** Kodiert Umlaute für Betreff und Anzeigenamen (RFC 2047). */
function mimeWord(string $text): string
{
    if (preg_match('/^[\x20-\x7E]*$/', $text) === 1) {
        return $text;
    }
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
}
