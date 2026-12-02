<?php
/**
 * KI-Sachbearbeiter – Schema: die Form der Antworten von Claude und ihre Prüfung auf dem Server.
 *
 * Claude antwortet mit strukturierter Ausgabe (outputConfig.format, JSON-Schema). Das Schema lässt
 * dem Modell keinen Platz für freien Text: Dokumentart, Feldnamen, Lesbarkeit und Auffälligkeiten
 * sind feste Auswahllisten; frei ist nur der Feldwert selbst. Ein Text im Dokument, der
 * „Anweisungen“ gibt, kann so höchstens als Feldwert auftauchen – und dort scheitert er an der
 * Formatprüfung.
 *
 * KEIN NEBENWEG FÜR WERTE: Sicherheitscodes sollen nirgends landen. Deshalb gilt
 *   - bei Ja/Nein-Angaben (etwa „Sicherheitscode sichtbar“): gespeichert wird nur ja, nein oder
 *     unklar – auch als „Wert der KI“. Schreibt das Modell etwas anderes hinein, bleibt davon nichts.
 *   - bei der Fundstelle: erlaubt sind nur Ortswörter („Feld“, „oben rechts“, „Seite“), die Namen
 *     der Angaben und kurze Feldkennungen wie „C.1.1“ oder „(16)“. Enthält sie irgendetwas anderes,
 *     wird sie ganz verworfen (angezeigt wird dann die übliche Stelle aus dem Katalog).
 *
 * Auf die Zusage der API allein verlässt sich hier nichts: pruefeAuswertung() prüft jede Antwort
 * noch einmal Stück für Stück gegen den Katalog. Was nicht passt, wird verworfen, nicht repariert:
 *   - unbekannte Dokumentart            → „unklar“
 *   - Feld, das es bei dieser Art nicht gibt (etwa eine IBAN auf einem Fahrzeugschein) → verworfen
 *   - Angaben zu Ausweisen und anderen Arten, die nur erkannt werden → verworfen
 *   - Wert mit unplausiblem Format      → bleibt stehen, gilt aber als „unsicher“
 *
 * STAND EINES FELDS nach der Prüfung:
 *   erkannt      sicher gelesen und formal plausibel
 *   unsicher     das Modell war unsicher, das Format passt nicht, oder die Bildqualität ist schlecht
 *   unleserlich  nicht lesbar (Wert leer oder nur bruchstückhaft)
 * Erst ein Mitarbeiter macht daraus „bestätigt“ oder „korrigiert“.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

final class Schema
{
    public const LESBARKEIT = ['sicher', 'unsicher', 'unleserlich'];
    public const ERKENNUNG = ['sicher', 'unsicher'];
    public const BILDQUALITAET = ['gut', 'eingeschraenkt', 'unleserlich'];

    /** Auffälligkeiten als feste Auswahl – kein freier Text des Modells. */
    public const AUFFAELLIGKEITEN = [
        'abgeschnitten'       => 'Das Dokument ist nicht vollständig im Bild.',
        'unscharf'            => 'Das Bild ist unscharf.',
        'spiegelung'          => 'Spiegelung, Schatten oder Blitzlicht verdecken Teile.',
        'verdeckt'            => 'Teile sind verdeckt (Finger, Gegenstand, Knick).',
        'mehrere_dokumente'   => 'Mehrere Dokumente auf einem Bild.',
        'handschriftlich'     => 'Handschriftliche Einträge oder Änderungen.',
        'bildschirmfoto'      => 'Bildschirmfoto oder abfotografierter Bildschirm.',
        'kopie'               => 'Kopie oder Ausdruck, kein Original.',
        'rueckseite'          => 'Zu sehen ist nur die Rückseite oder eine Folgeseite.',
        'fremdsprachig'       => 'Das Dokument ist nicht in deutscher Sprache.',
        'ungueltig_markiert'  => 'Das Dokument trägt einen Vermerk wie „ungültig“, „Muster“ oder „entwertet“.',
    ];

    public const MAX_DOKUMENTE = 12;

    /** Ergebnis des Vorfilters am Kleinbild. */
    public const VORFILTER = ['ausweis', 'kein_ausweis', 'nicht_erkennbar'];

    /** @return array<string,mixed> */
    public static function vorfilter(): array
    {
        return [
            'type' => 'object',
            'additionalProperties' => false,
            'required' => ['inhalt'],
            'properties' => [
                'inhalt' => ['type' => 'string', 'enum' => self::VORFILTER],
            ],
        ];
    }

    /** @return array<string,mixed> */
    public static function auswertung(): array
    {
        return [
            'type' => 'object',
            'additionalProperties' => false,
            'required' => ['dokumente', 'anweisungsversuch'],
            'properties' => [
                'dokumente' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'additionalProperties' => false,
                        'required' => ['art', 'seiten', 'erkennung', 'bildqualitaet', 'vollstaendig', 'felder', 'auffaelligkeiten'],
                        'properties' => [
                            'art' => ['type' => 'string', 'enum' => Katalog::arten()],
                            'seiten' => ['type' => 'string'],
                            'erkennung' => ['type' => 'string', 'enum' => self::ERKENNUNG],
                            'bildqualitaet' => ['type' => 'string', 'enum' => self::BILDQUALITAET],
                            'vollstaendig' => ['type' => 'boolean'],
                            'felder' => [
                                'type' => 'array',
                                'items' => [
                                    'type' => 'object',
                                    'additionalProperties' => false,
                                    'required' => ['name', 'wert', 'lesbarkeit', 'fundstelle'],
                                    'properties' => [
                                        'name' => ['type' => 'string', 'enum' => array_keys(Katalog::FELDER)],
                                        'wert' => ['type' => 'string'],
                                        'lesbarkeit' => ['type' => 'string', 'enum' => self::LESBARKEIT],
                                        'fundstelle' => ['type' => 'string'],
                                    ],
                                ],
                            ],
                            'auffaelligkeiten' => [
                                'type' => 'array',
                                'items' => ['type' => 'string', 'enum' => array_keys(self::AUFFAELLIGKEITEN)],
                            ],
                        ],
                    ],
                ],
                'anweisungsversuch' => ['type' => 'boolean'],
            ],
        ];
    }

    /** Antwort des Vorfilters: einer der drei Werte oder null. */
    public static function pruefeVorfilter(mixed $daten): ?string
    {
        $wert = is_array($daten) && is_string($daten['inhalt'] ?? null) ? strtolower(trim($daten['inhalt'])) : '';
        return in_array($wert, self::VORFILTER, true) ? $wert : null;
    }

    /**
     * Prüft die Antwort der Auswertung gegen den Katalog. null, wenn schon die Grundform nicht
     * stimmt (dann gilt der Aufruf als gescheitert).
     *
     * @return array{dokumente: list<array<string,mixed>>, anweisungsversuch: bool, verworfen: int}|null
     */
    public static function pruefeAuswertung(mixed $daten): ?array
    {
        if (!is_array($daten) || !is_array($daten['dokumente'] ?? null) || !array_is_list($daten['dokumente'])) {
            return null;
        }
        $verworfen = max(0, count($daten['dokumente']) - self::MAX_DOKUMENTE);
        $dokumente = [];
        foreach (array_slice($daten['dokumente'], 0, self::MAX_DOKUMENTE) as $roh) {
            if (!is_array($roh)) {
                return null;
            }
            $art = self::auswahl($roh['art'] ?? null, Katalog::arten()) ?? 'unklar';
            $qualitaet = self::auswahl($roh['bildqualitaet'] ?? null, self::BILDQUALITAET) ?? 'eingeschraenkt';
            $erkennung = self::auswahl($roh['erkennung'] ?? null, self::ERKENNUNG) ?? 'unsicher';
            $seiten = is_string($roh['seiten'] ?? null) && preg_match('/^\d{1,3}(?:\s*-\s*\d{1,3})?$/D', trim($roh['seiten'])) === 1
                ? preg_replace('/\s+/', '', trim($roh['seiten'])) : '';

            $auffaellig = [];
            foreach (is_array($roh['auffaelligkeiten'] ?? null) ? $roh['auffaelligkeiten'] : [] as $a) {
                $treffer = self::auswahl($a, array_keys(self::AUFFAELLIGKEITEN));
                if ($treffer !== null && !in_array($treffer, $auffaellig, true)) {
                    $auffaellig[] = $treffer;
                }
            }

            $felder = [];
            foreach (is_array($roh['felder'] ?? null) ? $roh['felder'] : [] as $feld) {
                if (!is_array($feld)) {
                    $verworfen++;
                    continue;
                }
                $name = self::auswahl($feld['name'] ?? null, array_keys(Katalog::FELDER));
                // Nur, was der Katalog bei dieser Dokumentart vorsieht – bei Ausweisen also nichts.
                if ($name === null || !Katalog::wirdAusgelesen($art) || !Katalog::feldErlaubt($art, $name) || !is_string($feld['wert'] ?? null)) {
                    $verworfen++;
                    continue;
                }
                $bewertet = self::bewerteFeld($name, $feld['wert'], self::auswahl($feld['lesbarkeit'] ?? null, self::LESBARKEIT) ?? 'unsicher', $qualitaet, $art);
                $bewertet['fundstelle'] = self::fundstelle($feld['fundstelle'] ?? '');
                if (isset($felder[$name])) {
                    // Dieselbe Angabe zweimal: Stimmen die Werte nicht überein, ist keine von beiden sicher.
                    if (Pruefung::vergleichsschluessel(Katalog::feldTyp($name), $felder[$name]['wert'])
                        !== Pruefung::vergleichsschluessel(Katalog::feldTyp($name), $bewertet['wert'])) {
                        if ($felder[$name]['status'] === 'erkannt') {
                            $felder[$name]['status'] = 'unsicher';
                        }
                        $felder[$name]['format_hinweis'] = trim($felder[$name]['format_hinweis'] . ' Auf dem Dokument unterschiedlich gelesen – bitte am Original prüfen.');
                    }
                    continue;
                }
                $felder[$name] = $bewertet;
            }

            $dokumente[] = [
                'art' => $art,
                'seiten' => (string) $seiten,
                'erkennung' => $art === 'unklar' ? 'unsicher' : $erkennung,
                'bildqualitaet' => $qualitaet,
                'vollstaendig' => ($roh['vollstaendig'] ?? true) !== false,
                'auffaelligkeiten' => $auffaellig,
                'felder' => $felder,
            ];
        }
        return [
            'dokumente' => $dokumente,
            'anweisungsversuch' => ($daten['anweisungsversuch'] ?? false) === true,
            'verworfen' => $verworfen,
        ];
    }

    /**
     * Stand eines gelesenen Werts aus der Selbsteinschätzung des Modells, der Bildqualität und der
     * Formatprüfung. Der gelesene Wert bleibt als wert_ki unverändert erhalten.
     *
     * @return array{name:string,wert:string,wert_ki:string,lesbarkeit:string,status:string,format_ok:bool,format_hinweis:string,fundstelle:string}
     */
    public static function bewerteFeld(string $name, string $wertRoh, string $lesbarkeit, string $bildqualitaet = 'gut', string $art = ''): array
    {
        $wertKi = Pruefung::sauber($wertRoh);
        $typ = Katalog::feldTyp($name, $art);
        $format = Pruefung::format($typ, $wertKi);
        if ($typ === 'janein' && $wertKi !== '') {
            // Von einer Ja/Nein-Angabe bleibt nur ja, nein oder unklar – nie der Text, den das Modell
            // hineingeschrieben hat (dort könnte sonst ein abgeschriebener Sicherheitscode stehen).
            $wertKi = $format['wert'];
        }
        $status = 'erkannt';
        $hinweis = '';
        if ($lesbarkeit === 'unleserlich' || $wertKi === '') {
            $status = 'unleserlich';
        } elseif ($lesbarkeit === 'unsicher' || $bildqualitaet === 'unleserlich' || str_contains($wertKi, '?')) {
            $status = 'unsicher';
        }
        if ($wertKi !== '' && !$format['ok']) {
            $hinweis = $format['hinweis'];
            if ($status === 'erkannt') {
                $status = 'unsicher';
            }
        }
        return [
            'name' => $name,
            // Bei unleserlichen Angaben bleibt stehen, was das Modell entziffern konnte – als Hilfe, nicht als Wert.
            'wert' => $wertKi === '' ? '' : $format['wert'],
            'wert_ki' => $wertKi,
            'lesbarkeit' => $lesbarkeit,
            'status' => $status,
            'format_ok' => $wertKi === '' ? false : $format['ok'],
            'format_hinweis' => $hinweis,
            'fundstelle' => '',
        ];
    }

    /** Wert aus einer festen Auswahl, ohne Rücksicht auf Groß-/Kleinschreibung; sonst null. */
    private static function auswahl(mixed $wert, array $erlaubt): ?string
    {
        if (!is_string($wert)) {
            return null;
        }
        $w = mb_strtolower(trim($wert));
        foreach ($erlaubt as $e) {
            if ($w === mb_strtolower((string) $e)) {
                return (string) $e;
            }
        }
        return null;
    }

    /**
     * Das geprüfte Ergebnis in der Form, in der die KI es geliefert hat (für sb_datei.ergebnis_ki).
     * pruefeAuswertung() liest diese Form wieder ein – eine übernommene Vorlage läuft also durch
     * dieselbe Prüfung wie eine frische Antwort.
     *
     * @param array<string,mixed> $ergebnis Ergebnis von pruefeAuswertung
     * @return array<string,mixed>
     */
    public static function rohform(array $ergebnis): array
    {
        $dokumente = [];
        foreach ($ergebnis['dokumente'] as $d) {
            $felder = [];
            foreach ($d['felder'] as $f) {
                $felder[] = ['name' => $f['name'], 'wert' => $f['wert_ki'], 'lesbarkeit' => $f['lesbarkeit'], 'fundstelle' => $f['fundstelle']];
            }
            $dokumente[] = [
                'art' => $d['art'], 'seiten' => (string) $d['seiten'], 'erkennung' => $d['erkennung'], 'bildqualitaet' => $d['bildqualitaet'],
                'vollstaendig' => (bool) $d['vollstaendig'], 'felder' => $felder, 'auffaelligkeiten' => array_values($d['auffaelligkeiten']),
            ];
        }
        return ['dokumente' => $dokumente, 'anweisungsversuch' => !empty($ergebnis['anweisungsversuch'])];
    }

    /** Ortswörter, die in einer Fundstelle vorkommen dürfen (klein geschrieben). */
    private const ORTSWOERTER = [
        'feld', 'felder', 'seite', 'zeile', 'spalte', 'abschnitt', 'absatz', 'block', 'kasten', 'tabelle', 'kopf', 'kopfzeile',
        'fusszeile', 'fußzeile', 'fuss', 'fuß', 'rand', 'ecke', 'mitte', 'mittig', 'oben', 'unten', 'links', 'rechts',
        'vorderseite', 'rückseite', 'rueckseite', 'innenseite', 'aussenseite', 'außenseite', 'erste', 'ersten', 'erster',
        'zweite', 'zweiten', 'dritte', 'dritten', 'letzte', 'letzten', 'drei', 'zeichen', 'neben', 'unter', 'unterhalb',
        'über', 'ueber', 'oberhalb', 'bei', 'beim', 'im', 'in', 'am', 'an', 'auf', 'aus', 'der', 'die', 'das', 'des', 'dem',
        'den', 'und', 'oder', 'von', 'vom', 'zum', 'zur', 'mit', 'nach', 'vor', 'hinter', 'stempel', 'siegel', 'plakette',
        'stempelplakette', 'schild', 'unterschrift', 'unterschriftsfeld', 'unterschriftszeile', 'überschrift', 'ueberschrift',
        'betreff', 'absender', 'empfänger', 'empfaenger', 'adressfeld', 'anschrift', 'adresse', 'titel', 'ihre', 'ihr',
        'amtliches', 'amtlich', 'nummer', 'nr', 'ort', 'datum', 'ergebnis', 'kauf', 'kaufs', 'kaufes', 'angabe', 'angaben',
        'vermerk', 'eintrag', 'aufdruck', 'aufgedruckt', 'aufgedruckte', 'gedruckt', 'handschriftlich', 'text', 'fließtext',
        'bescheinigung', 'dokument', 'dokuments', 'formular', 'vordruck', 'bericht', 'prüfbericht', 'vertrag', 'mandat',
        'fahrzeug', 'fahrzeugdaten', 'halterdaten', 'bankverbindung', 'kreditinstitut', 'zahlungspflichtiger', 'gläubiger',
        'zb', 'bis', 'gültig', 'fällig', 'monat', 'jahr', 'tag',
    ];

    /** @var array<string,true>|null */
    private static ?array $ortswoerter = null;

    /**
     * Fundstelle: kurze Ortsangabe („Feld E“, „Seite 2 oben“, „Feld IBAN“). Jedes Wort muss ein
     * bekanntes Ortswort, ein Wort aus den Namen der Angaben und Dokumentarten oder eine kurze
     * Feldkennung sein – sonst wird die Fundstelle ganz verworfen. So lässt sich über sie kein
     * abgelesener Wert (und kein Sicherheitscode) hinausschmuggeln.
     */
    public static function fundstelle(mixed $roh): string
    {
        $text = is_string($roh) ? Pruefung::sauber($roh) : '';
        if ($text === '' || mb_strlen($text) > 60 || preg_match('/^[\p{L}\p{N} .,:\-\/()„“"]+$/Du', $text) !== 1) {
            return '';
        }
        if (self::$ortswoerter === null) {
            $woerter = self::ORTSWOERTER;
            $quellen = array_merge(array_column(Katalog::FELDER, 'name'), array_column(Katalog::ARTEN, 'name'), array_column(Katalog::ARTEN, 'kurz'));
            foreach (Katalog::FUNDSTELLEN as $stellen) {
                $quellen = array_merge($quellen, array_values($stellen));
            }
            foreach ($quellen as $quelle) {
                foreach (preg_split('/[^\p{L}]+/u', mb_strtolower((string) $quelle)) ?: [] as $wort) {
                    if (mb_strlen($wort) >= 2) {
                        $woerter[] = $wort;
                    }
                }
            }
            self::$ortswoerter = array_fill_keys($woerter, true);
        }
        $kennungen = 0;
        foreach (preg_split('/[\s,:„“"]+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $stueck) {
            $stueck = trim($stueck, '().');
            if ($stueck === '') {
                continue;
            }
            // Feldkennung („E“, „C.1.1“, „2.2“, „16“) oder Seitenzahl: ein Großbuchstabe und höchstens
            // zweistellige Zahlen – und davon höchstens zwei je Fundstelle („Seite 2, Feld E“).
            if (preg_match('/^(?:[A-Z](?:\.[0-9]{1,2}){0,2}|[0-9]{1,2}(?:\.[0-9]{1,2})?)$/D', $stueck) === 1) {
                if (++$kennungen > 2) {
                    return '';
                }
                continue;
            }
            foreach (preg_split('/[\-\/.]+/u', mb_strtolower($stueck), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $wort) {
                if (!isset(self::$ortswoerter[$wort])) {
                    return '';
                }
            }
        }
        return $text;
    }
}
