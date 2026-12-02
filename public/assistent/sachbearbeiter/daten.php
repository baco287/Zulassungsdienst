<?php
/**
 * Lesende JSON-Schnittstelle des KI-Sachbearbeiters. Nur mit Login.
 *
 *   GET daten.php?was=start                              Zustand, Zähler je Liste, Einstellungen, CSRF-Token
 *   GET daten.php?was=liste&filter=offen|neu|…&seite=N   Aufträge, je 25, neueste oben
 *   GET daten.php?was=akte&id=N                          die Bearbeitungsakte zu einem Auftrag
 *   GET daten.php?was=kosten                             Verbrauch und Aufteilungen
 *   GET daten.php?was=selbsttest                         Selbsttest (ohne Kosten)
 *
 * Wer eine Akte öffnet, wird im Protokoll der Akte vermerkt – deshalb fragt die Oberfläche einmal
 * nach dem Namen der Person am Bildschirm und schickt ihn in der Kopfzeile X-KZP-Bearbeiter mit.
 */

declare(strict_types=1);

use KZP\Assistent\Admin;
use KZP\Assistent\Sachbearbeiter\Verwaltung;

require dirname(__DIR__) . '/intern/sachbearbeiter/start.php';

Admin::pruefeLeseHerkunft();
$login = Admin::verlangeLogin();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    header('Allow: GET');
    Admin::json(['ok' => false, 'fehler' => 'Diese Adresse ist nur zum Lesen da.'], 405);
}
$was = is_string($_GET['was'] ?? null) ? $_GET['was'] : '';
// Der Name kommt URL-kodiert (Umlaute sind in Kopfzeilen nicht erlaubt).
$bearbeiter = Admin::bearbeiter(rawurldecode((string) ($_SERVER['HTTP_X_KZP_BEARBEITER'] ?? '')));
$nutzer = Admin::kennung($login, $bearbeiter);

try {
    switch ($was) {
        case 'start':
            Admin::json(Verwaltung::start($login));

        case 'liste':
            $filter = is_string($_GET['filter'] ?? null) ? $_GET['filter'] : 'offen';
            $seite = is_string($_GET['seite'] ?? null) ? (int) $_GET['seite'] : 1;
            Admin::json(Verwaltung::liste($filter, $seite));

        case 'akte':
            if ($bearbeiter === '') {
                Admin::json(['ok' => false, 'name_fehlt' => true, 'fehler' => 'Bitte zuerst oben rechts eintragen, wer gerade bearbeitet.'], 400);
            }
            $akte = Verwaltung::akte(Admin::id($_GET['id'] ?? null), $nutzer);
            if ($akte === null) {
                Admin::json(['ok' => false, 'fehler' => 'Diesen Auftrag gibt es nicht mehr.'], 404);
            }
            Admin::json($akte);

        case 'kosten':
            Admin::json(Verwaltung::kosten());

        case 'selbsttest':
            @set_time_limit(60);
            Admin::json(Verwaltung::selbsttest());

        default:
            Admin::json(['ok' => false, 'fehler' => 'Unbekannte Abfrage.'], 400);
    }
} catch (\Throwable $e) {
    Admin::protokolliere($e);
    Admin::json(['ok' => false, 'fehler' => 'Die Daten konnten nicht geladen werden. Bitte in ein paar Minuten noch einmal versuchen.'], 500);
}
