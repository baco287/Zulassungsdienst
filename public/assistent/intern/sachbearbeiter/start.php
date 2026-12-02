<?php
/**
 * KI-Sachbearbeiter – Einstieg für seine Endpunkte (public/assistent/sachbearbeiter/*.php) und Tests.
 *
 * Lädt zuerst den Assistenten (intern/start.php: Zeitzone, Fehlerbehandlung, Bibliotheken, Login,
 * Speicher, Budget, Claude) und danach die Klassen des KI-Sachbearbeiters in fester Reihenfolge.
 * Der Ordner intern/ ist per .htaccess gesperrt; direkt aufgerufen gibt diese Datei nichts aus.
 *
 * Nur Annahme.php und Tresor.php werden auch ohne diese Datei benutzt – vom Bestellformular
 * (api/auftrag.php), das bewusst nichts weiter lädt.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

require_once dirname(__DIR__) . '/start.php';

if (\defined(__NAMESPACE__ . '\GESTARTET')) {
    return;
}
\define(__NAMESPACE__ . '\GESTARTET', true);

(static function (): void {
    foreach (['Tresor', 'Annahme', 'Katalog', 'Pruefung', 'Schema', 'Prompt', 'Matrix', 'Ablage', 'Kosten', 'Bild', 'Leser',
        'Akte', 'Lauf', 'Testdaten', 'Verwaltung'] as $name) {
        $datei = __DIR__ . '/' . $name . '.php';
        // Während eines Deploys kann eine Datei kurz fehlen: überspringen statt abbrechen.
        if (is_file($datei)) {
            require_once $datei;
        }
    }
})();
