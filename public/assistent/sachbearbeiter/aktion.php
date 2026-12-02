<?php
/**
 * Schreibende JSON-Schnittstelle des KI-Sachbearbeiters. Nur mit Login, nur POST mit JSON-Körper,
 * nur mit CSRF-Token (Kopfzeile X-KZP-CSRF) und passender Herkunft – wie beim KI-Assistenten.
 *
 * Körper: { "aktion": "…", "bearbeiter": "Name der Person am Bildschirm", … }
 * Welche Aktionen es gibt und was sie prüfen, steht in intern/sachbearbeiter/Verwaltung.php (fuehreAus).
 * Antwort: { "ok": true, "meldung": "…" } oder { "ok": false, "fehler": "…" }; bei einer Rückfrage
 * zusätzlich "bestaetigen": true, beim abgelehnten Abschluss "hindernisse": […].
 */

declare(strict_types=1);

use KZP\Assistent\Admin;
use KZP\Assistent\Sachbearbeiter\Verwaltung;

require dirname(__DIR__) . '/intern/sachbearbeiter/start.php';

$login = Admin::verlangeLogin();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    Admin::json(['ok' => false, 'fehler' => 'Aktionen gehen nur per POST.'], 405);
}
Admin::pruefeCsrf($login);

$eingabe = Admin::leseJsonKoerper();
if ($eingabe === null) {
    Admin::json(['ok' => false, 'fehler' => 'Die Anfrage war unvollständig.'], 400);
}

// Eine begonnene Auswertung läuft zu Ende, auch wenn der Tab geschlossen wird.
ignore_user_abort(true);
@set_time_limit(120);

try {
    $ergebnis = Verwaltung::fuehreAus($eingabe, $login);
    Admin::json($ergebnis['daten'], $ergebnis['status']);
} catch (\Throwable $e) {
    Admin::protokolliere($e);
    Admin::json(['ok' => false, 'fehler' => 'Das hat nicht geklappt. Bitte die Seite neu laden und den Stand prüfen.'], 500);
}
