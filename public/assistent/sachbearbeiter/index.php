<?php
/**
 * KI-Sachbearbeiter von KFZ-Zulassungsprofis: https://kfz-zulassungsprofis.de/assistent/sachbearbeiter/
 * Liefert die Oberfläche (oberflaeche.html) erst nach dem Login aus – derselbe Login wie der
 * KI-Assistent für E-Mail und das Analytics-Dashboard. Die HTML-Datei selbst ist per .htaccess
 * gesperrt. Daten holt die Oberfläche über daten.php, Aktionen gehen an aktion.php, Dokumente
 * kommen über dokument.php.
 */

declare(strict_types=1);

use KZP\Assistent\Admin;

require dirname(__DIR__) . '/intern/sachbearbeiter/start.php';

Admin::verlangeLogin();
Admin::seitenKopf();
readfile(__DIR__ . '/oberflaeche.html');
