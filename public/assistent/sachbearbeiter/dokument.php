<?php
/**
 * Liefert ein Dokument aus der Akte an die Oberfläche. Nur mit Login, nur von der eigenen Seite.
 *
 *   GET dokument.php?id=N            das Arbeitsbild (JPEG) zur Anzeige neben den Angaben
 *   GET dokument.php?id=N&art=original   das Original: PDFs zur Anzeige, alles andere zum Herunterladen
 *
 * Die Dateien liegen verschlüsselt außerhalb des Web-Ordners; es gibt keine Adresse, unter der sie
 * ohne dieses Skript erreichbar wären. Jeder Abruf wird im Protokoll der Akte vermerkt (je Person
 * und Stunde einmal). Nichts wird zwischengespeichert.
 *
 * Bilder kommen immer als neu erzeugtes JPEG (kein fremder Inhalt wird im Browser ausgeführt).
 * Originale, die keine PDF sind, werden nur als Download ausgeliefert.
 */

declare(strict_types=1);

use KZP\Assistent\Admin;
use KZP\Assistent\Sachbearbeiter\Verwaltung;

require dirname(__DIR__) . '/intern/sachbearbeiter/start.php';

// Bilder und PDFs werden von der eigenen Oberfläche eingebettet („same-origin“) oder in einem
// eigenen Tab geöffnet („none“) – von fremden Seiten aus nie.
$quelle = strtolower(trim((string) ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '')));
if ($quelle === 'cross-site' || $quelle === 'same-site') {
    http_response_code(403);
    exit;
}
$login = Admin::verlangeLogin();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    exit;
}
// Der Name der Person steht bei eingebetteten Bildern nicht in einer Kopfzeile, sondern im Cookie
// der Oberfläche (nur für diesen Ordner, nur lesbar für die eigene Seite).
$bearbeiter = Admin::bearbeiter(rawurldecode((string) ($_COOKIE['kzp_bearbeiter'] ?? '')));
if ($bearbeiter === '') {
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Bitte zuerst in der Oberfläche eintragen, wer gerade bearbeitet.';
    exit;
}

try {
    $dokument = Verwaltung::dokument(
        Admin::id($_GET['id'] ?? null),
        ($_GET['art'] ?? '') === 'original' ? 'original' : 'bild',
        Admin::kennung($login, $bearbeiter)
    );
} catch (\Throwable $e) {
    Admin::protokolliere($e);
    $dokument = null;
}
if ($dokument === null) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Dieses Dokument ist nicht (mehr) vorhanden.';
    exit;
}

header('Content-Type: ' . ($dokument['inline'] ? $dokument['mime'] : 'application/octet-stream'));
header('Content-Length: ' . strlen($dokument['daten']));
header('Content-Disposition: ' . ($dokument['inline'] ? 'inline' : 'attachment') . '; filename="' . $dokument['name'] . '"');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
// Dieselbe Richtlinie steht in .htaccess (dort für dokument.php gesetzt); nur die eigene Seite darf einbetten.
header("Content-Security-Policy: default-src 'none'; object-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'; frame-ancestors 'self'");
header('X-Frame-Options: SAMEORIGIN');
echo $dokument['daten'];
