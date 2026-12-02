<?php
/**
 * Verarbeitungslauf des KI-Sachbearbeiters für den Zeitauftrag (alle 5 Minuten, zusammen mit dem
 * Abruf des E-Mail-Assistenten: .github/workflows/assistent-abruf.yml). Derselbe Login.
 *
 * Ruft Lauf::starte('cron'): Eingänge einsortieren, wartende Dateien verarbeiten, Aufträge bewerten,
 * Löschfristen. Die Antwort enthält nur Zähler und ein Hinweiswort – nie Namen, Referenzen oder
 * Inhalte; das Protokoll des Aufrufers ist öffentlich. „Ausgeschaltet“, „läuft bereits“ und ein
 * erreichtes Limit sind kein Fehler (HTTP 200).
 */

declare(strict_types=1);

use KZP\Assistent\Admin;
use KZP\Assistent\Sachbearbeiter\Lauf;

require dirname(__DIR__) . '/intern/sachbearbeiter/start.php';

Admin::pruefeLeseHerkunft();
Admin::verlangeLogin();

// Der Lauf soll zu Ende gehen, auch wenn der Aufrufer nicht auf die Antwort wartet.
ignore_user_abort(true);
@set_time_limit(120);

if (!in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    Admin::json(['ok' => false, 'hinweis' => 'nur GET oder POST'], 405);
}

try {
    $lauf = Lauf::starte('cron', 45, null, (float) ($_SERVER['REQUEST_TIME_FLOAT'] ?? 0));
    Admin::json([
        'ok' => $lauf['ok'],
        'eingaenge' => $lauf['eingaenge'],
        'dateien' => $lauf['dateien'],
        'ki_aufrufe' => $lauf['ki_aufrufe'],
        'fehler' => $lauf['fehler'],
        'hinweis' => $lauf['hinweis'],
    ]);
} catch (\Throwable $e) {
    Admin::protokolliere($e);
    Admin::json(['ok' => false, 'hinweis' => 'Fehler'], 500);
}
