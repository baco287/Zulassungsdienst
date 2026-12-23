<?php
/**
 * E-Mails an Kunden: Bestellbestätigung, Zahlungsbestätigung, Eingang von Unterlagen, Erstattung.
 *
 * REGELN
 *   - Nur Nachrichten zum eigenen Auftrag. Keine Werbung, keine Zählpixel, keine fremden Bilder.
 *     Das Logo (mail-logo.png) liegt der Nachricht selbst bei; beim Öffnen wird nichts nachgeladen.
 *   - Jede Nachricht geht als reiner Text und als schlichtes HTML hinaus (gleicher Inhalt).
 *   - Was der Besucher frei eintippt (Anmerkung, Fahrzeug), steht NIE in einer Kundenmail: Sonst
 *     ließe sich das Formular missbrauchen, um Fremden beliebige Texte zu schicken. Der Name steht
 *     nur in der Anrede und nur, wenn er wie ein Name aussieht.
 *   - Je Empfänger und Tag höchstens KM_JE_TAG Nachrichten (Schutz gegen Missbrauch).
 *   - Scheitert der Versand, bleibt der Auftrag gültig. Das Team hat seine eigene Nachricht.
 *
 * Abschalten: KM_AN auf false setzen und neu ausliefern.
 *
 * Diese Datei definiert nur Konstanten und Funktionen; ein direkter Aufruf gibt nichts aus.
 */

declare(strict_types=1);

require_once __DIR__ . '/mail-lib.php';
require_once __DIR__ . '/zahlung-lib.php';

const KM_AN            = true;
const KM_JE_TAG        = 8;
const KM_ABSENDER      = 'KFZ-Zulassungsprofis';
/** Muss zu site.contact in lib/site.ts passen (tests/bestellung/regeln-test.php vergleicht). */
const KM_TELEFON       = '0179 / 152 82 05';
const KM_WHATSAPP      = 'https://wa.me/491791528205';
/** Logo für dunklen Grund, 840 × 126, Hintergrund genau #04183f wie der Kopf der Mail. */
const KM_LOGO          = __DIR__ . '/mail-logo.png';
const KM_LOGO_ID       = 'logo@kfz-zulassungsprofis.de';
const KM_ZEITEN        = 'Mo–Fr 8:00–18:00 Uhr';
const KM_FIRMA         = 'Volt Gas UG (haftungsbeschränkt), Pappelallee 64, 10437 Berlin · Sitz: Berlin · Amtsgericht Charlottenburg (Berlin), HRB 289458 B · Geschäftsführer: Ahmet Kerim Akan';

/** Unterlagen je Leistung in Kurzform; ausführlich auf der Seite der Leistung. */
const KM_UNTERLAGEN = [
    'neuzulassung'    => ['Fahrzeugbrief (Zulassungsbescheinigung Teil II) oder CoC-Papier', 'eVB-Nummer Ihrer Kfz-Versicherung', 'Ausweis', 'IBAN für die Kfz-Steuer'],
    'ummeldung'       => ['Fahrzeugschein und Fahrzeugbrief', 'Ausweis mit neuer Adresse oder Meldebescheinigung', 'IBAN für die Kfz-Steuer', 'eVB-Nummer, falls Sie die Versicherung wechseln'],
    'halterwechsel'   => ['Fahrzeugschein und Fahrzeugbrief', 'eVB-Nummer Ihrer Kfz-Versicherung', 'Ausweis', 'IBAN für die Kfz-Steuer', 'Nachweis der gültigen Hauptuntersuchung (HU)'],
    'wiederzulassung' => ['Fahrzeugschein und Fahrzeugbrief', 'eVB-Nummer Ihrer Kfz-Versicherung', 'Nachweis der gültigen Hauptuntersuchung (HU)', 'Ausweis', 'IBAN für die Kfz-Steuer'],
    'abmeldung'       => ['Fahrzeugschein mit freigelegtem Sicherheitscode', 'Beide Kennzeichen mit freigelegten Codes unter den Plaketten'],
    'adressaenderung' => ['Fahrzeugschein', 'Ausweis mit neuer Adresse oder Meldebescheinigung'],
];

/**
 * Bestellung oder Anfrage ist eingegangen.
 *
 * @param array{leistung:string,positionen:list<array{name:string,cent:int}>,summe:int}|null $preis null = Anfrage ohne Online-Zahlung
 */
function kmBestellung(string $an, string $name, string $referenz, string $leistungsName, ?array $preis, bool $mitUnterlagen, string &$antwort): bool
{
    $online = $preis !== null;
    $t = kmAnrede($name);
    $t[] = $online
        ? ['p', 'Ihre Bestellung ist bei uns eingegangen. Das haben Sie bestellt:']
        : ['p', 'Ihre Anfrage ist bei uns eingegangen. Wir prüfen Ihre Angaben und melden uns bei Ihnen, bevor Kosten entstehen.'];
    $zeilen = [['Auftragsnummer', $referenz]];
    if ($online) {
        foreach ($preis['positionen'] as $p) {
            $zeilen[] = [$p['name'], euroText($p['cent'])];
        }
        $zeilen[] = ['Gesamtpreis inkl. MwSt. und amtlicher Gebühren', euroText($preis['summe'])];
    } elseif ($leistungsName !== '') {
        $zeilen[] = ['Leistung', $leistungsName];
    }
    $t[] = ['tabelle', $zeilen];

    if ($online) {
        $token = zahlungToken($referenz, $preis);
        $t[] = ['h', 'Zahlung'];
        $t[] = ['p', 'Wir beginnen, sobald Ihre Zahlung eingegangen ist. Dazu bekommen Sie eine eigene Bestätigung. Haben Sie die Zahlung schon abgeschlossen, müssen Sie hier nichts mehr tun.'];
        if ($token !== '') {
            $t[] = ['knopf', 'Bestellung bezahlen', ZAHLUNG_BASIS_URL . '/auftrag/bezahlt/?ref=' . rawurlencode($referenz) . '#z=' . $token];
        }
    }
    $liste = KM_UNTERLAGEN[$preis['leistung'] ?? array_search($leistungsName, LEISTUNG_NAMEN, true) ?: ''] ?? [];
    if (!$mitUnterlagen && $liste !== []) {
        $t[] = ['h', 'Das brauchen wir von Ihnen'];
        $t[] = ['liste', $liste];
        $t[] = ['p', 'Fotos vom Handy genügen. Schicken Sie sie bequem per WhatsApp oder über unsere verschlüsselte Upload-Seite. Ihre Auftragsnummer ist dort schon eingetragen. Bitte schicken Sie keine Ausweisbilder als Antwort auf diese E-Mail.'];
        $t[] = kmUnterlagenKnoepfe($referenz, 'knopf2');
    }
    if ($online) {
        $t[] = ['h', 'Wenn es nicht klappt'];
        $t[] = ['p', 'Kann Ihr Auftrag nicht ausgeführt werden, erhalten Sie den vollen Betrag zurück, ohne Abzug von Gebühren für Zahlung oder Service. Ausgenommen sind nur amtliche Gebühren, die die Behörde bereits erhoben hat und nicht zurückzahlt.'];
        $t[] = ['h', 'Beginn vor Ablauf der Widerrufsfrist'];
        $t[] = ['p', 'Sie haben bei der Bestellung ausdrücklich verlangt, dass wir vor Ablauf der Widerrufsfrist mit der Ausführung beginnen. Ihnen ist bekannt, dass Ihr Widerrufsrecht mit vollständiger Ausführung der Leistung erlischt.'];
        $widerruf = kmRechtstext('widerruf');
        $t[] = $widerruf !== ''
            ? ['klein', $widerruf]
            : ['p', 'Ihre Widerrufsbelehrung: ' . ZAHLUNG_BASIS_URL . '/widerruf/'];
    }
    return kundenMail($an, ($online ? 'Ihre Bestellung ' : 'Ihre Anfrage ') . $referenz . ' ist eingegangen', $t, $antwort);
}

/** Eingangsbestätigung eines Widerrufs mit Inhalt, Datum und Uhrzeit (§ 356a Abs. 4 BGB). */
function kmWiderruf(string $an, string $name, string $referenz, string $vertrag, string &$antwort): bool
{
    $t = kmAnrede($name);
    $t[] = ['p', 'Ihr Widerruf ist bei uns eingegangen. Sie haben erklärt:'];
    $t[] = ['p', '„Hiermit widerrufe ich meinen Vertrag mit KFZ-Zulassungsprofis.“'];
    $t[] = ['tabelle', [['Auftrag', $vertrag], ['Eingegangen', date('d.m.Y, H:i:s') . ' Uhr'], ['Vorgangsnummer', $referenz]]];
    $t[] = ['p', 'Wir prüfen Ihren Widerruf und melden uns bei Ihnen. Bitte bewahren Sie diese E-Mail auf.'];
    return kundenMail($an, 'Eingangsbestätigung Ihres Widerrufs ' . $referenz, $t, $antwort);
}

/** Angebotsanfrage eines Betriebs ist eingegangen. Der Firmenname steht bewusst nicht in der Mail (freie Eingabe). */
function kmGewerbe(string $an, string $name, string $referenz, array $gewerbe, string &$antwort): bool
{
    $t = kmAnrede($name);
    $t[] = ['p', 'Ihre Anfrage ist bei uns eingegangen. Wir melden uns mit einem Angebot für Ihren Betrieb. Bis dahin entstehen keine Kosten.'];
    $t[] = ['tabelle', [
        ['Vorgangsnummer', $referenz],
        ['Anmeldungen im Monat', $gewerbe['anmeldungen']],
        ['Abmeldungen im Monat', $gewerbe['abmeldungen']],
    ]];
    return kundenMail($an, 'Ihre Gewerbeanfrage ' . $referenz . ' ist eingegangen', $t, $antwort);
}

/** @param bool $codesDa Die Abmeldung kam mit allen Codes und der FIN (Stripe-Metadaten codes=ja). */
function kmZahlungErhalten(string $an, string $referenz, int $cent, string $leistung, string &$antwort, bool $codesDa = false): bool
{
    $t = [
        ['p', 'Guten Tag,'],
        ['p', 'Ihre Zahlung ist eingegangen. Vielen Dank! Wir beginnen jetzt mit der Bearbeitung.'],
        ['tabelle', [['Auftragsnummer', $referenz], ['Bezahlt', euroText($cent)]]],
        ['h', 'So geht es weiter'],
    ];
    if ($codesDa && $leistung === 'abmeldung') {
        $t[] = ['p', 'Ihre Sicherheitscodes und die Fahrgestellnummer haben wir mit Ihrer Bestellung bekommen. Sie müssen nichts weiter tun. Wir melden uns, falls etwas fehlt oder ein Foto nicht lesbar ist.'];
        return kundenMail($an, 'Zahlung erhalten: ' . $referenz, $t, $antwort);
    }
    $t[] = ['p', 'Haben Sie uns Ihre Unterlagen schon geschickt, prüfen wir sie und melden uns, falls etwas fehlt. Wenn nicht, schicken Sie sie uns bitte jetzt. Vorher können wir nicht beginnen.'];
    if (isset(KM_UNTERLAGEN[$leistung])) {
        $t[] = ['liste', KM_UNTERLAGEN[$leistung]];
    }
    $t[] = ['p', 'Fotos vom Handy genügen, bequem per WhatsApp oder über unsere verschlüsselte Upload-Seite. Ihre Auftragsnummer ist dort schon eingetragen.'];
    $t[] = kmUnterlagenKnoepfe($referenz, 'knopf');
    return kundenMail($an, 'Zahlung erhalten: ' . $referenz, $t, $antwort);
}

function kmZahlungFehlgeschlagen(string $an, string $referenz, int $cent, string &$antwort): bool
{
    return kundenMail($an, 'Ihre Zahlung hat nicht geklappt: ' . $referenz, [
        ['p', 'Guten Tag,'],
        ['p', 'die Zahlung von ' . euroText($cent) . ' für Ihren Auftrag ' . $referenz . ' ist leider nicht bei uns angekommen. Ihr Auftrag bleibt bestehen, wir beginnen aber erst nach der Zahlung.'],
        ['p', 'Den Link zum Bezahlen finden Sie in Ihrer Bestellbestätigung. Wenn es wieder nicht klappt, antworten Sie einfach auf diese E-Mail. Wir finden eine Lösung.'],
    ], $antwort);
}

function kmUnterlagenErhalten(string $an, string $name, string $referenz, int $anzahl, string &$antwort): bool
{
    $t = kmAnrede($name);
    $t[] = ['p', ($anzahl === 1 ? 'eine Datei ist' : $anzahl . ' Dateien sind') . ' bei uns angekommen. Wir prüfen Ihre Unterlagen und melden uns, falls etwas fehlt oder nicht lesbar ist.'];
    $t[] = ['tabelle', [['Auftragsnummer', $referenz]]];
    return kundenMail($an, 'Unterlagen erhalten: ' . $referenz, $t, $antwort);
}

function kmErstattung(string $an, string $referenz, int $cent, bool $voll, string &$antwort): bool
{
    return kundenMail($an, 'Erstattung zu Ihrem Auftrag ' . $referenz, [
        ['p', 'Guten Tag,'],
        ['p', 'wir haben Ihnen ' . ($voll ? 'den vollen Betrag von ' : '') . euroText($cent) . ' erstattet. Das Geld geht auf das Zahlungsmittel zurück, mit dem Sie bezahlt haben. Wann es dort sichtbar ist, hängt von Ihrer Bank oder Ihrem Zahlungsanbieter ab.'],
        ['tabelle', [['Auftragsnummer', $referenz], ['Erstattet', euroText($cent)]]],
    ], $antwort);
}

// -- Bausteine ---------------------------------------------------------------

/** @return list<array> Anrede; der Name nur, wenn er wie ein Name aussieht. */
function kmAnrede(string $name): array
{
    $ok = preg_match('/^[\p{L}\p{M}][\p{L}\p{M}\'’.\- ]{1,58}$/u', $name) === 1
        && preg_match('/www|http|\.(de|com|net|org|info)\b/iu', $name) !== 1;
    return [['p', $ok ? 'Guten Tag ' . $name . ',' : 'Guten Tag,']];
}

function kmUnterlagenLink(string $referenz): string
{
    return ZAHLUNG_BASIS_URL . '/unterlagen/?ref=' . rawurlencode($referenz);
}

/** Beide Wege für die Unterlagen nebeneinander; der Chat öffnet sich mit der Auftragsnummer. */
function kmUnterlagenKnoepfe(string $referenz, string $art): array
{
    $text = 'Hallo KFZ-Zulassungsprofis, hier sind meine Unterlagen zum Auftrag ' . $referenz . '.';
    return ['knoepfe', [
        [$art, 'Unterlagen hochladen', kmUnterlagenLink($referenz)],
        ['knopfwa', 'Per WhatsApp schicken', KM_WHATSAPP . '?text=' . rawurlencode($text)],
    ]];
}

/** Rechtstext im Wortlaut der Website, beim Deploy abgelegt (scripts/rechtstexte-mail.mjs). */
function kmRechtstext(string $name): string
{
    $pfad = __DIR__ . '/rechtstexte/' . $name . '.txt';
    return is_file($pfad) ? trim((string) file_get_contents($pfad)) : '';
}

/**
 * Baut und versendet eine Kundenmail aus Bausteinen.
 *   ['p', Text] · ['h', Überschrift] · ['liste', Texte] · ['tabelle', [[Bezeichnung, Wert], …]]
 *   ['knopf', Beschriftung, Adresse] · ['knopf2', …] · ['knopfwa', …] · ['knoepfe', [Knopf, …]]
 *   ['klein', mehrzeiliger Text]
 */
function kundenMail(string $an, string $betreff, array $bausteine, string &$antwort): bool
{
    if (!KM_AN) {
        $antwort = 'Kundenmails ausgeschaltet';
        return false;
    }
    if (strlen($an) > 190 || preg_match('/[\r\n<>,;\s]/', $an) === 1 || filter_var($an, FILTER_VALIDATE_EMAIL) === false) {
        $antwort = 'keine gültige Empfängeradresse';
        return false;
    }
    $zugang = mailZugang();
    if ($zugang === null) {
        $antwort = 'kein Mailzugang hinterlegt';
        return false;
    }
    if (!zsBremse('mail:' . hash_hmac('sha256', strtolower($an), zahlungGeheimwert()), KM_JE_TAG, 86400)) {
        $antwort = 'Tagesgrenze je Empfänger erreicht';
        return false;
    }

    $grenze = 'kzpk' . bin2hex(random_bytes(16));
    $kopf = [
        'Date: ' . date('r'),
        'From: ' . mimeWord(KM_ABSENDER) . ' <' . $zugang['absender'] . '>',
        'To: <' . $an . '>',
        'Reply-To: ' . mimeWord(KM_ABSENDER) . ' <' . RECIPIENT . '>',
        'Subject: ' . mimeWord($betreff),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . SITE_DOMAIN . '>',
        'MIME-Version: 1.0',
        'Auto-Submitted: auto-generated',
        'X-Auto-Response-Suppress: All',
        'Content-Type: multipart/alternative; boundary="' . $grenze . '"',
    ];
    $logo = is_file(KM_LOGO) ? (string) file_get_contents(KM_LOGO) : '';
    $teil = static fn (string $typ, string $inhalt, array $mehr = []): array => [
        'Content-Type: ' . $typ, 'Content-Transfer-Encoding: base64', ...$mehr, '', chunk_split(base64_encode($inhalt)),
    ];
    $html = $teil('text/html; charset=UTF-8', kmHtml($betreff, $bausteine, $logo !== ''));
    if ($logo !== '') {
        // Text ODER (HTML samt Logo): So erscheint das Bild im Kopf und nicht als Anhang.
        $innen = 'kzpb' . bin2hex(random_bytes(16));
        $html = [
            'Content-Type: multipart/related; type="text/html"; boundary="' . $innen . '"', '',
            '--' . $innen, ...$html,
            '--' . $innen, ...$teil('image/png; name="logo.png"', $logo, ['Content-ID: <' . KM_LOGO_ID . '>', 'Content-Disposition: inline; filename="logo.png"']),
            '--' . $innen . '--', '',
        ];
    }
    $teile = [
        '--' . $grenze, ...$teil('text/plain; charset=UTF-8', kmText($bausteine)),
        '--' . $grenze, ...$html,
        '--' . $grenze . '--', '',
    ];
    return smtpSitzung($zugang, [
        'von'   => $zugang['absender'],
        'an'    => $an,
        'daten' => implode("\r\n", $kopf) . "\r\n\r\n" . implode("\r\n", $teile),
    ], $antwort);
}

function kmText(array $bausteine): string
{
    $z = [];
    $klein = [];
    foreach ($bausteine as $b) {
        switch ($b[0]) {
            case 'klein':   $klein[] = $b[1]; break;
            case 'h':       $z[] = $b[1]; $z[] = str_repeat('-', mb_strlen($b[1])); break;
            case 'liste':   foreach ($b[1] as $p) { $z[] = '- ' . $p; } $z[] = ''; break;
            case 'tabelle': foreach ($b[1] as [$k, $w]) { $z[] = $k . ': ' . $w; } $z[] = ''; break;
            case 'knopf':
            case 'knopf2':  $z[] = $b[1] . ':'; $z[] = $b[2]; $z[] = ''; break;
            case 'knoepfe': foreach ($b[1] as $k) { $z[] = $k[1] . ':'; $z[] = $k[2]; $z[] = ''; } break;
            default:        $z[] = $b[1]; $z[] = '';
        }
    }
    $z[] = 'Fragen? Antworten Sie einfach auf diese E-Mail oder rufen Sie an: ' . KM_TELEFON . ' (' . KM_ZEITEN . ').';
    $z[] = 'WhatsApp: ' . KM_WHATSAPP;
    $z[] = '';
    foreach ($klein as $k) { $z[] = $k; $z[] = ''; }
    $z[] = '-- ';
    $z[] = KM_FIRMA;
    $z[] = 'Privater Zulassungsdienst, keine Behörde.';
    $z[] = 'Impressum: ' . ZAHLUNG_BASIS_URL . '/impressum/ · Datenschutz: ' . ZAHLUNG_BASIS_URL . '/datenschutz/';
    return str_replace("\n", "\r\n", implode("\n", $z));
}

function kmHtml(string $betreff, array $bausteine, bool $mitLogo = false): string
{
    $e = static fn (string $t): string => htmlspecialchars($t, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $abs = 'margin:0 0 16px;font-size:16px;line-height:1.55;color:#26364a';
    $h = '';
    $klein = ''; // Rechtstext: ganz am Ende, unter „Fragen?“
    $knopf = static function (array $b, string $abstand) use ($e): string {
        $farbe = [
            'knopf'   => 'border:2px solid #04183f;background:#04183f;color:#ffffff',
            'knopf2'  => 'border:2px solid #04183f;background:#ffffff;color:#04183f',
            'knopfwa' => 'border:2px solid #25d366;background:#25d366;color:#04183f',
        ][$b[0]];
        return '<a href="' . $e($b[2]) . '" style="display:inline-block;margin:' . $abstand . ';padding:14px 22px;border-radius:8px;font-size:16px;font-weight:700;text-decoration:none;' . $farbe . '">' . $e($b[1]) . '</a>';
    };
    $marke = $mitLogo
        ? '<img src="cid:' . KM_LOGO_ID . '" width="240" height="36" alt="' . KM_ABSENDER . '" style="display:block;width:240px;max-width:100%;height:auto;border:0;font-size:18px;font-weight:700;color:#ffffff">'
        : KM_ABSENDER;
    foreach ($bausteine as $b) {
        switch ($b[0]) {
            case 'h':
                $h .= '<h2 style="margin:28px 0 8px;font-size:18px;line-height:1.3;color:#04183f">' . $e($b[1]) . '</h2>';
                break;
            case 'liste':
                $h .= '<ul style="margin:0 0 16px;padding-left:20px;font-size:16px;line-height:1.55;color:#26364a">';
                foreach ($b[1] as $p) {
                    $h .= '<li style="margin:0 0 4px">' . $e($p) . '</li>';
                }
                $h .= '</ul>';
                break;
            case 'tabelle':
                $h .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-top:1px solid #d5dde7">';
                foreach ($b[1] as [$k, $w]) {
                    $fett = str_starts_with($k, 'Gesamtpreis') ? 'font-weight:700;color:#04183f' : 'color:#26364a';
                    $h .= '<tr><td style="padding:10px 12px 10px 0;border-bottom:1px solid #d5dde7;font-size:15px;line-height:1.4;' . $fett . '">' . $e($k)
                        . '</td><td align="right" style="padding:10px 0;border-bottom:1px solid #d5dde7;font-size:15px;line-height:1.4;white-space:nowrap;font-weight:700;color:#04183f">' . $e($w) . '</td></tr>';
                }
                $h .= '</table>';
                break;
            case 'knopf':
            case 'knopf2':
                $h .= '<p style="margin:0 0 20px">' . $knopf($b, '0') . '</p>';
                break;
            case 'knoepfe': // nebeneinander, am Handy untereinander
                $h .= '<p style="margin:0 0 12px">' . implode(' ', array_map(static fn (array $k): string => $knopf($k, '0 8px 10px 0'), $b[1])) . '</p>';
                break;
            case 'klein':
                $klein .= '<div style="margin:24px 0 0;padding-top:16px;border-top:1px solid #d5dde7;font-size:13px;line-height:1.5;color:#44546a">' . nl2br($e($b[1])) . '</div>';
                break;
            default:
                $h .= '<p style="' . $abs . '">' . $e($b[1]) . '</p>';
        }
    }
    return '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<title>' . $e($betreff) . '</title></head><body style="margin:0;padding:0;background:#eef1f6;font-family:Arial,Helvetica,sans-serif">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f6"><tr><td align="center" style="padding:16px 8px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff">'
        . '<tr><td style="padding:20px 24px;background:#04183f;font-size:18px;font-weight:700;color:#ffffff">' . $marke . '</td></tr>'
        . '<tr><td style="padding:24px">' . $h
        . '<p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #d5dde7;font-size:15px;line-height:1.55;color:#26364a">Fragen? Antworten Sie einfach auf diese E-Mail, schreiben Sie per <a href="' . $e(KM_WHATSAPP) . '" style="color:#0058f8">WhatsApp</a> oder rufen Sie an: ' . $e(KM_TELEFON) . ' (' . $e(KM_ZEITEN) . ').</p>' . $klein
        . '</td></tr><tr><td style="padding:16px 24px;background:#eef1f6;font-size:13px;line-height:1.5;color:#44546a">' . $e(KM_FIRMA)
        . '<br>Privater Zulassungsdienst, keine Behörde.<br><a href="' . ZAHLUNG_BASIS_URL . '/impressum/" style="color:#44546a">Impressum</a> &nbsp; <a href="'
        . ZAHLUNG_BASIS_URL . '/datenschutz/" style="color:#44546a">Datenschutz</a></td></tr></table></td></tr></table></body></html>';
}
