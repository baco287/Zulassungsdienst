<?php
/**
 * KI-Sachbearbeiter – Anforderungsmatrix: welche Unterlagen und Angaben ein Vorgang braucht.
 *
 * Die Regeln stehen an EINER Stelle: anforderungen.json in diesem Ordner. Das Sprachmodell kennt
 * diese Datei nicht und entscheidet nichts davon – es liest nur Dokumente ab. Ob etwas fehlt,
 * rechnet dieser Baustein aus den erkannten Dokumentarten und den Angaben des Auftrags.
 *
 * EINSTUFUNG einer Unterlage in der Matrix (Feld „pflicht“):
 *   erforderlich        fehlt sie, ist der Auftrag unvollständig
 *   bedingt             nur unter einer Bedingung, die das System selbst kennt (derzeit: „gewerbe“ –
 *                       der Kunde hat im Formular „Autohaus / Gewerbe“ gewählt)
 *   fallabhaengig       hängt vom Einzelfall oder von der Zulassungsbehörde ab – das System kann es
 *                       nicht wissen und legt die Frage einem Mitarbeiter vor
 *   nicht_erforderlich  wird für diesen Vorgang nicht gebraucht
 *
 * ERGEBNIS je Unterlage (Feld „stand“):
 *   vorhanden · fehlend · unleserlich · widerspruechlich · nicht_erforderlich · manuell
 * Eine Unterlage, die der Vorgang nicht verlangt, gilt nie als fehlend. Liegt sie trotzdem vor,
 * steht sie als „nicht erforderlich“ in der Liste.
 *
 * „VORHANDEN“ HEISST ZUNÄCHST NUR: Die KI hat ein solches Dokument erkannt. Ob ein Mensch es
 * angesehen hat, steht daneben im Feld „gesehen“ – ohne das lässt sich die Vorprüfung nicht
 * abschließen (Akte::hindernisse). Dokumente, die nur erkannt und nie ausgelesen werden (Ausweis),
 * bleiben „manuell zu prüfen“, bis ein Mitarbeiter sie am Original geprüft hat.
 *
 * Für Leistungen ohne Eintrag (Kurzzeitkennzeichen, Ersatzdokumente …) gibt es keine Regeln: Die
 * Akte sagt das ausdrücklich und überlässt die Vollständigkeit dem Mitarbeiter.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

final class Matrix
{
    public const PFLICHT = ['erforderlich', 'bedingt', 'fallabhaengig', 'nicht_erforderlich'];

    public const STAND_NAMEN = [
        'vorhanden'          => 'Vorhanden',
        'fehlend'            => 'Fehlt',
        'unleserlich'        => 'Unleserlich',
        'widerspruechlich'   => 'Widersprüchlich',
        'nicht_erforderlich' => 'Nicht erforderlich',
        'manuell'            => 'Manuell zu prüfen',
    ];

    /** @var array<string,mixed>|null */
    private static ?array $daten = null;

    /**
     * Die Matrix aus anforderungen.json. Wirft, wenn die Datei fehlt oder nicht stimmig ist –
     * ohne Regeln gibt es keine Vollständigkeitsprüfung, und das soll auffallen.
     *
     * @return array<string,mixed>
     */
    public static function laden(): array
    {
        if (self::$daten !== null) {
            return self::$daten;
        }
        $roh = @file_get_contents(__DIR__ . '/anforderungen.json');
        $daten = is_string($roh) ? json_decode($roh, true) : null;
        if (!is_array($daten) || self::fehler($daten) !== []) {
            throw new \RuntimeException('Die Anforderungsmatrix (anforderungen.json) fehlt oder ist fehlerhaft.');
        }
        return self::$daten = $daten;
    }

    /**
     * Prüft die Matrix auf Stimmigkeit (für Tests und den Selbsttest): bekannte Dokumentarten,
     * bekannte Einstufungen, Quelle an jeder Regel.
     *
     * @param array<string,mixed> $daten
     * @return list<string> Fehlertexte; leer = in Ordnung
     */
    public static function fehler(array $daten): array
    {
        $fehler = [];
        if (!is_string($daten['version'] ?? null) || !is_string($daten['stand'] ?? null)) {
            $fehler[] = 'version oder stand fehlt';
        }
        if (!is_array($daten['vorgaenge'] ?? null) || $daten['vorgaenge'] === []) {
            return array_merge($fehler, ['vorgaenge fehlt']);
        }
        foreach ($daten['vorgaenge'] as $schluessel => $vorgang) {
            $wo = 'Vorgang ' . $schluessel . ': ';
            if (!is_array($vorgang) || !is_string($vorgang['name'] ?? null) || !is_array($vorgang['unterlagen'] ?? null)) {
                $fehler[] = $wo . 'name oder unterlagen fehlt';
                continue;
            }
            $ids = [];
            foreach ($vorgang['unterlagen'] as $u) {
                $id = is_array($u) ? (string) ($u['id'] ?? '') : '';
                if ($id === '' || isset($ids[$id])) {
                    $fehler[] = $wo . 'Unterlage ohne oder mit doppelter id';
                    continue;
                }
                $ids[$id] = true;
                if (!is_string($u['titel'] ?? null) || $u['titel'] === '') {
                    $fehler[] = $wo . $id . ' ohne titel';
                }
                if (!in_array($u['pflicht'] ?? '', self::PFLICHT, true)) {
                    $fehler[] = $wo . $id . ' mit unbekannter Einstufung';
                }
                if (($u['pflicht'] ?? '') === 'bedingt' && ($u['bedingung'] ?? '') !== 'gewerbe') {
                    $fehler[] = $wo . $id . ': „bedingt“ braucht eine bekannte bedingung';
                }
                if (!is_array($u['arten'] ?? null) || $u['arten'] === []) {
                    $fehler[] = $wo . $id . ' ohne arten';
                } else {
                    foreach ($u['arten'] as $art) {
                        if (!is_string($art) || !Katalog::artBekannt($art)) {
                            $fehler[] = $wo . $id . ' nennt eine unbekannte Dokumentart';
                        }
                    }
                }
                if (!is_string($u['quelle'] ?? null) || trim($u['quelle']) === '') {
                    $fehler[] = $wo . $id . ' ohne quelle';
                }
            }
            foreach (is_array($vorgang['angaben'] ?? null) ? $vorgang['angaben'] : [] as $angabe) {
                if (!is_string($angabe) || !isset(Katalog::FELDER[$angabe])) {
                    $fehler[] = $wo . 'unbekannte Angabe';
                }
            }
        }
        return $fehler;
    }

    /** @return array<string,string> Schlüssel => Name aller Vorgänge mit Regeln */
    public static function vorgaenge(): array
    {
        $liste = [];
        foreach (self::laden()['vorgaenge'] as $schluessel => $vorgang) {
            $liste[(string) $schluessel] = (string) $vorgang['name'];
        }
        return $liste;
    }

    /** @return array<string,mixed>|null */
    public static function vorgang(string $schluessel): ?array
    {
        $v = self::laden()['vorgaenge'][$schluessel] ?? null;
        return is_array($v) ? $v : null;
    }

    /**
     * Vorgang zu einer Leistung aus dem Formular: zuerst das Kürzel, sonst der Klartextname.
     * Leer, wenn es für die Leistung keine Regeln gibt.
     */
    public static function vorgangFuer(string $slug, string $name): string
    {
        $slug = strtolower(trim($slug));
        $name = mb_strtolower(trim($name));
        foreach (self::laden()['vorgaenge'] as $schluessel => $vorgang) {
            foreach (is_array($vorgang['leistungen'] ?? null) ? $vorgang['leistungen'] : [] as $leistung) {
                $l = mb_strtolower((string) $leistung);
                if ($l !== '' && ($l === $slug || $l === $name)) {
                    return (string) $schluessel;
                }
            }
        }
        return '';
    }

    /**
     * Wendet die Matrix an.
     *
     * @param array<string,array{vorhanden:bool, unleserlich:bool, widerspruch:bool, nur_erkannt:bool, gesehen?:bool, dateien:list<int>}> $arten
     *        je Dokumentart, was im Auftrag vorliegt; gesehen = ein Mitarbeiter hat ein Dokument dieser
     *        Art bestätigt (Dokumentart oder eine Angabe daraus)
     * @return list<array<string,mixed>> eine Zeile je Unterlage: id, titel, pflicht, erforderlich (bool),
     *         stand, stand_name, liegt_vor, gesehen, hinweis, quelle, dateien
     */
    public static function werteAus(string $vorgangSchluessel, string $kundenart, array $arten): array
    {
        $vorgang = self::vorgang($vorgangSchluessel);
        if ($vorgang === null) {
            return [];
        }
        $zeilen = [];
        $genannt = [];
        foreach ($vorgang['unterlagen'] as $u) {
            $pflicht = (string) $u['pflicht'];
            if ($pflicht === 'bedingt') {
                $pflicht = ($u['bedingung'] === 'gewerbe' && $kundenart === 'gewerbe') ? 'erforderlich' : 'nicht_erforderlich';
            }
            $da = false;
            // Unleserlich ist die Unterlage nur, wenn KEINE der passenden Dokumentarten lesbar vorliegt
            // (CoC unleserlich, Teil II lesbar: Der Fahrzeugnachweis ist lesbar).
            $alleUnleserlich = true;
            $widerspruch = false;
            $nurErkannt = false;
            $gesehen = false;
            $dateien = [];
            foreach ($u['arten'] as $art) {
                $genannt[$art] = true;
                $lage = $arten[$art] ?? null;
                if ($lage === null || !$lage['vorhanden']) {
                    continue;
                }
                $da = true;
                $alleUnleserlich = $alleUnleserlich && $lage['unleserlich'];
                $widerspruch = $widerspruch || $lage['widerspruch'];
                $nurErkannt = $nurErkannt || $lage['nur_erkannt'];
                $gesehen = $gesehen || ($lage['gesehen'] ?? false);
                $dateien = array_merge($dateien, $lage['dateien']);
            }
            $hinweis = (string) ($u['hinweis'] ?? '');
            $standName = null;
            if ($da) {
                $stand = match (true) {
                    $pflicht === 'nicht_erforderlich' => 'nicht_erforderlich',
                    $widerspruch => 'widerspruechlich',
                    $alleUnleserlich => 'unleserlich',
                    // Ausweise und Ähnliches liest die KI nicht – vorhanden ist so etwas erst, wenn ein
                    // Mitarbeiter es am Original geprüft hat.
                    $nurErkannt && !$gesehen => 'manuell',
                    default => 'vorhanden',
                };
                if ($stand === 'manuell') {
                    $hinweis = trim('Liegt vor, wird aber nicht automatisch ausgelesen – bitte am Original prüfen. ' . $hinweis);
                } elseif ($stand === 'nicht_erforderlich') {
                    $hinweis = trim('Liegt vor, wird für diesen Vorgang aber nicht gebraucht. ' . $hinweis);
                } elseif ($stand === 'vorhanden' && $nurErkannt) {
                    $standName = 'Vorhanden (am Original geprüft)';
                } elseif ($stand === 'vorhanden' && !$gesehen) {
                    $standName = 'Erkannt – noch nicht bestätigt';
                }
            } else {
                $stand = match ($pflicht) {
                    'erforderlich' => 'fehlend',
                    'fallabhaengig' => 'manuell',
                    default => 'nicht_erforderlich',
                };
            }
            $zeilen[] = [
                'id' => (string) $u['id'],
                'titel' => (string) $u['titel'],
                'pflicht' => $pflicht,
                'erforderlich' => $pflicht === 'erforderlich',
                'stand' => $stand,
                'stand_name' => $standName ?? self::STAND_NAMEN[$stand],
                'liegt_vor' => $da,
                'gesehen' => $da && $gesehen,
                'hinweis' => $hinweis,
                'quelle' => (string) ($u['quelle'] ?? ''),
                'dateien' => array_values(array_unique($dateien)),
            ];
        }
        // Was vorliegt, aber in der Matrix dieses Vorgangs gar nicht vorkommt: nie „fehlend“, nur zur Kenntnis.
        foreach ($arten as $art => $lage) {
            if (!$lage['vorhanden'] || isset($genannt[$art]) || in_array($art, ['unklar', 'sonstiges'], true)) {
                continue;
            }
            $zeilen[] = [
                'id' => 'zusatz_' . $art,
                'titel' => Katalog::artName($art),
                'pflicht' => 'nicht_erforderlich',
                'erforderlich' => false,
                'stand' => 'nicht_erforderlich',
                'stand_name' => self::STAND_NAMEN['nicht_erforderlich'],
                'liegt_vor' => true,
                'gesehen' => $lage['gesehen'] ?? false,
                'hinweis' => 'Liegt vor, ist für diesen Vorgang aber nicht vorgesehen.',
                'quelle' => '',
                'dateien' => $lage['dateien'],
            ];
        }
        return $zeilen;
    }

    /** Für Tests: gelesene Matrix verwerfen. */
    public static function vergiss(): void
    {
        self::$daten = null;
    }
}
