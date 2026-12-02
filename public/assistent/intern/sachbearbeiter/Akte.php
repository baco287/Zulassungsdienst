<?php
/**
 * KI-Sachbearbeiter – Akte: fügt alles zu einem Auftrag zusammen und bewertet ihn.
 *
 * Die Bewertung ist reine Regelarbeit ohne KI: Aus den erkannten Dokumenten, den (von der KI
 * gelesenen oder von Mitarbeitern bestätigten) Angaben und den Daten des Auftrags entstehen
 *   - die Unterlagenliste nach der Anforderungsmatrix (vorhanden, fehlt, unleserlich …),
 *   - die zusammengeführten Angaben (eine FIN, ein Kennzeichen … mit allen Fundstellen),
 *   - Widersprüche zwischen Dokumenten oder zum Auftrag,
 *   - Hinweise, unsichere Felder und was ein Mitarbeiter selbst prüfen muss,
 *   - die empfohlenen nächsten Schritte.
 *
 * LAGE EINES AUFTRAGS (für die Listen im Admin-Bereich):
 *   nicht_analysiert  mindestens eine Datei wartet noch auf die Auswertung
 *   widerspruch       es gibt einen ungeklärten Widerspruch
 *   unvollstaendig    eine erforderliche Unterlage fehlt oder ist unleserlich
 *   mitarbeiter       etwas muss ein Mitarbeiter klären (unklare Datei, unsichere Angabe, Fehler …)
 *   vorgeprueft       nichts davon – bereit für die Schlussprüfung
 * „Vorgeprüft“ heißt nie „freigegeben“: Abschließen kann nur ein Mitarbeiter – und nur, wenn die
 * Vollständigkeit nicht allein auf dem beruht, was die KI erkannt hat (hindernisse()):
 *   - keine Datei wartet, keine ist an der Auswertung gescheitert, keine ist ohne Dokumentart,
 *   - kein Widerspruch ist offen, keine erforderliche Unterlage fehlt oder ist unleserlich,
 *   - jede erforderliche Unterlage hat ein Mensch angesehen (Dokumentart bestätigt oder eine
 *     Angabe daraus am Original bestätigt); Ausweise sind am Original geprüft,
 *   - jede Kernangabe (FIN, Kennzeichen, eVB, IBAN, Dokumentnummer) ist von einem Menschen bestätigt
 *     oder berichtigt – auch eine, die die KI nicht lesen konnte,
 *   - jede Angabe, die der Vorgang braucht, liegt bestätigt vor oder ist von Hand erledigt,
 *   - enthält eine Datei Text, der sich an die KI richtet, ist jedes ihrer Dokumente von Hand bestätigt.
 *
 * Die Wörter der Oberfläche entstehen hier und nicht im Browser – so lassen sie sich ohne
 * Webserver prüfen (tests/sachbearbeiter).
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Umgebung;

final class Akte
{
    public const LAGEN = [
        'nicht_analysiert' => 'Noch nicht analysiert',
        'widerspruch'      => 'Widerspruch',
        'unvollstaendig'   => 'Unvollständig',
        'mitarbeiter'      => 'Mitarbeiter prüft',
        'vorgeprueft'      => 'Vorgeprüft',
        'abgeschlossen'    => 'Abgeschlossen',
    ];

    public const FELD_STAND = [
        'erkannt'     => 'Gelesen – noch nicht geprüft',
        'unsicher'    => 'Unsicher gelesen',
        'unleserlich' => 'Unleserlich',
        'bestaetigt'  => 'Bestätigt',
        'korrigiert'  => 'Korrigiert',
        'leer'        => 'Nicht gelesen',
    ];

    /**
     * Angaben, die über Dokumente hinweg gleich sein müssen. „hart“: Zwischen diesen Dokumentarten
     * ist eine Abweichung ein Widerspruch (null = zwischen allen). Abweichungen auf anderen
     * Dokumenten sind nur ein Hinweis – auf Vollmacht oder SEPA-Mandat kann etwa schon das neue
     * Wunschkennzeichen stehen.
     */
    private const ABGLEICH = [
        'fin'           => null,
        'kennzeichen'   => ['zb1', 'zb2', 'hu', 'kennzeichen_foto', 'verwertungsnachweis'],
        'erstzulassung' => ['zb1', 'zb2'],
        'hsn'           => ['zb1', 'zb2'],
        'tsn'           => ['zb1', 'zb2'],
        'evb_nummer'    => null,
        'iban'          => null,
        // Feld (16) der Teil I nennt die Nummer der zugehörigen Teil II – sie muss zur vorgelegten Teil II passen.
        'zb2_nummer'    => null,
    ];

    /** Warum eine Datei (noch) nicht ausgewertet ist – in Worten. */
    private const DATEI_GRUENDE = [
        'wartet' => [
            ''                => 'Wartet auf die Auswertung (meist innerhalb weniger Minuten).',
            'pausiert'        => 'Wartet – die KI-Auswertung ist ausgeschaltet.',
            'limit_tag'       => 'Wartet – das Tageslimit ist erreicht.',
            'limit_monat'     => 'Wartet – das Monatslimit ist erreicht.',
            'sperre'          => 'Wartet – die KI ist nach einem Fehler vorübergehend gesperrt.',
            'kein_schluessel' => 'Wartet – es ist kein Claude-Schlüssel hinterlegt.',
            'bibliotheken'    => 'Wartet – die Bibliotheken fehlen (Website neu veröffentlichen).',
            'erneut'          => 'Die Auswertung hat nicht geklappt und wird später noch einmal versucht.',
        ],
        'manuell' => [
            'ausweis'        => 'Ausweisdokument – wird nicht an die KI gegeben. Bitte am Original prüfen.',
            'heic'           => 'Das Format (HEIC) kann der Server nicht umwandeln. Bitte das Original öffnen und von Hand prüfen.',
            'nicht_lesbar'   => 'Die Datei lässt sich nicht als Bild oder PDF lesen. Bitte das Original öffnen.',
            'zu_gross'       => 'Das Bild ist zu groß für die automatische Auswertung. Bitte von Hand prüfen.',
            'pdf_zu_lang'    => 'Die PDF hat zu viele Seiten für die automatische Auswertung. Bitte von Hand prüfen.',
            'pdf_geschuetzt' => 'Die PDF ist geschützt oder verschlüsselt. Bitte von Hand prüfen.',
            'pdf_unklar'     => 'Die Seitenzahl der PDF lässt sich nicht bestimmen – sie geht deshalb nicht an die KI. Bitte von Hand prüfen.',
            'pdf_aus'        => 'PDF-Dateien werden nicht an die KI gegeben (Einstellung „Datenschutz“). Bitte von Hand prüfen.',
            'ki_abgelehnt'   => 'Die KI hat die Auswertung dieser Datei abgelehnt. Bitte von Hand prüfen.',
            'von_hand'       => 'Von einem Mitarbeiter als „von Hand geprüft“ markiert.',
            ''               => 'Bitte von Hand prüfen.',
        ],
        'fehler' => [
            'datei_fehlt' => 'Die Datei ist bei der Annahme verloren gegangen. Sie liegt nur im E-Mail-Postfach vor.',
            'abgebrochen' => 'Die Verarbeitung dieser Datei ist mehrfach abgebrochen (vermutlich ist sie zu groß oder beschädigt). Bitte von Hand prüfen.',
            ''            => 'Die automatische Auswertung ist mehrfach gescheitert. Bitte von Hand prüfen oder neu auswerten.',
        ],
    ];

    // -- Bewerten --------------------------------------------------------------

    /**
     * Bewertet einen Auftrag neu und speichert Lage und Kennzahlen. Wird nach jeder Änderung
     * gerufen (Datei ausgewertet, Angabe korrigiert, Widerspruch geklärt).
     *
     * @return array<string,mixed>|null die Bewertung; null, wenn es den Auftrag nicht gibt
     */
    public static function bewerte(int $auftragId): ?array
    {
        $auftrag = Ablage::auftrag($auftragId);
        if ($auftrag === null) {
            return null;
        }
        $b = self::rechne($auftrag);
        $kurz = [
            'fehlend'       => array_column(array_filter($b['unterlagen'], static fn (array $u): bool => in_array($u['stand'], ['fehlend', 'unleserlich'], true)), 'titel'),
            'widersprueche' => count(array_filter($b['widersprueche'], static fn (array $w): bool => $w['geklaert'] === null)),
            'unsicher'      => count($b['unsicher']),
            'klaeren'       => count($b['klaeren']),
            'dateien'       => count($b['dateien']),
            'wartend'       => $b['zahlen']['wartend'],
            'kritisch_offen' => $b['zahlen']['kritisch_offen'],
        ];
        Ablage::db()->prepare(
            'UPDATE sb_auftrag SET lage = ?, hat_wartend = ?, hat_fehlend = ?, hat_widerspruch = ?, hat_manuell = ?, bewertung = ?, bewertet_am = ?, aktualisiert_am = ? WHERE id = ?'
        )->execute([
            $b['lage'], (int) $b['flaggen']['wartend'], (int) $b['flaggen']['fehlend'], (int) $b['flaggen']['widerspruch'],
            (int) $b['flaggen']['manuell'], (string) json_encode($kurz, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
            Umgebung::jetzt(), Umgebung::jetzt(), $auftragId,
        ]);
        return $b;
    }

    /**
     * Darf die Vorprüfung abgeschlossen werden? Gibt die Hinderungsgründe in Worten zurück (leer = ja).
     *
     * @param array<string,mixed> $b Ergebnis von bewerte()/rechne()
     * @return list<string>
     */
    public static function hindernisse(array $b): array
    {
        $h = [];
        if ($b['zahlen']['wartend'] > 0) {
            $h[] = $b['zahlen']['wartend'] === 1
                ? 'Eine Datei ist noch nicht ausgewertet. Auswerten lassen oder als „von Hand geprüft“ markieren.'
                : $b['zahlen']['wartend'] . ' Dateien sind noch nicht ausgewertet. Auswerten lassen oder als „von Hand geprüft“ markieren.';
        }
        if ($b['zahlen']['gescheitert'] > 0) {
            $h[] = ($b['zahlen']['gescheitert'] === 1 ? 'Eine Datei konnte' : $b['zahlen']['gescheitert'] . ' Dateien konnten')
                . ' nicht ausgewertet werden. Neu auswerten lassen oder als „von Hand geprüft“ markieren.';
        }
        if ($b['zahlen']['unklar'] > 0) {
            $h[] = ($b['zahlen']['unklar'] === 1 ? 'Bei einem Dokument' : 'Bei ' . $b['zahlen']['unklar'] . ' Dokumenten')
                . ' ist die Dokumentart nicht festgelegt. Bitte die Dokumentart wählen oder den Eintrag entfernen.';
        }
        $offen = count(array_filter($b['widersprueche'], static fn (array $w): bool => $w['geklaert'] === null));
        if ($offen > 0) {
            $h[] = $offen === 1 ? 'Ein Widerspruch ist noch nicht geklärt.' : $offen . ' Widersprüche sind noch nicht geklärt.';
        }
        $fehlt = array_column(array_filter($b['unterlagen'], static fn (array $u): bool => in_array($u['stand'], ['fehlend', 'unleserlich'], true)), 'titel');
        if ($fehlt !== []) {
            $h[] = 'Es fehlt noch: ' . implode('; ', $fehlt) . '. (Liegt eine Unterlage auf anderem Weg vor, bei der Unterlage „Erledigt …“ wählen.)';
        }
        if ($b['offen']['original'] !== []) {
            $h[] = 'Noch am Original zu prüfen: ' . implode('; ', $b['offen']['original']) . '. Beim Dokument „Am Original geprüft“ wählen – oder bei der Unterlage „Erledigt …“.';
        }
        if ($b['offen']['ungesehen'] !== []) {
            $h[] = 'Bisher nur von der KI erkannt, von niemandem bestätigt: ' . implode('; ', $b['offen']['ungesehen'])
                . '. Beim Dokument „Dokumentart stimmt“ wählen oder eine Angabe daraus am Original bestätigen.';
        }
        foreach ($b['offen']['anweisung'] as $name) {
            $h[] = '„' . $name . '“ enthält Text, der sich an die KI richtet. Bitte jedes Dokument dieser Datei von Hand bestätigen („Dokumentart stimmt“).';
        }
        if ($b['zahlen']['kritisch_offen'] > 0) {
            $h[] = $b['zahlen']['kritisch_offen'] === 1
                ? 'Eine Kernangabe (FIN, Kennzeichen, eVB, IBAN oder Dokumentnummer) ist noch nicht von einem Mitarbeiter bestätigt oder berichtigt.'
                : $b['zahlen']['kritisch_offen'] . ' Kernangaben (FIN, Kennzeichen, eVB, IBAN, Dokumentnummer) sind noch nicht von einem Mitarbeiter bestätigt oder berichtigt.';
        }
        if ($b['offen']['angaben'] !== []) {
            $h[] = 'Für diesen Vorgang gebraucht, aber noch nicht bestätigt: ' . implode('; ', $b['offen']['angaben'])
                . '. Die Angabe am Dokument bestätigen oder eintragen – oder im Überblick „Erledigt …“ wählen.';
        }
        if ($b['vorgang'] === null) {
            $h[] = 'Der Vorgang ist nicht festgelegt. Bitte oben den Vorgang wählen.';
        }
        return $h;
    }

    // -- Anzeigen --------------------------------------------------------------

    /**
     * Die vollständige Akte für die Detailansicht.
     *
     * @return array<string,mixed>|null
     */
    public static function zeige(int $auftragId): ?array
    {
        $auftrag = Ablage::auftrag($auftragId);
        if ($auftrag === null) {
            return null;
        }
        $b = self::rechne($auftrag);
        $abgeschlossen = $auftrag['status'] === 'abgeschlossen';

        $stmt = Ablage::db()->prepare('SELECT id, art, name, referenz_angabe, dateien, eingang_am FROM sb_eingang WHERE auftrag_id = ? ORDER BY id');
        $stmt->execute([$auftragId]);
        $eingaenge = [];
        foreach ($stmt as $e) {
            $abweichend = (string) $e['name'] !== '' && Pruefung::nameGleich((string) $e['name'], (string) $auftrag['name']) === false;
            $eingaenge[] = [
                'id' => (int) $e['id'],
                'art' => (string) $e['art'],
                'art_name' => match ((string) $e['art']) {
                    'unterlagen' => 'Nachgereichte Unterlagen',
                    'test' => 'Testauftrag',
                    default => 'Auftrag über das Formular',
                },
                'name' => (string) $e['name'],
                'dateien' => (int) $e['dateien'],
                'eingang_am' => (int) $e['eingang_am'],
                'abweichender_name' => $abweichend,
            ];
        }

        $stmt = Ablage::db()->prepare('SELECT zeit, art, nutzer, feld, alt, neu, notiz, datei_id FROM sb_protokoll WHERE auftrag_id = ? ORDER BY id DESC LIMIT 200');
        $stmt->execute([$auftragId]);
        $protokoll = [];
        foreach ($stmt as $p) {
            $protokoll[] = [
                'zeit' => (int) $p['zeit'],
                'nutzer' => (string) $p['nutzer'],
                'text' => self::protokollText($p),
            ];
        }

        return [
            'ok' => true,
            'auftrag' => [
                'id' => (int) $auftrag['id'],
                'referenz' => (string) $auftrag['referenz'],
                'vorgang' => (string) $auftrag['vorgang'],
                'vorgang_name' => $b['vorgang'] !== null ? (string) $b['vorgang']['name'] : '',
                'vorgang_quelle' => (string) $auftrag['vorgang_quelle'],
                'leistung' => (string) $auftrag['leistung'],
                'kundenart' => (string) $auftrag['kundenart'],
                'kundenart_name' => $auftrag['kundenart'] === 'gewerbe' ? 'Autohaus / Gewerbe' : 'Privatkunde',
                'name' => (string) $auftrag['name'],
                'email' => (string) $auftrag['email'],
                'telefon' => (string) $auftrag['telefon'],
                'plz' => (string) $auftrag['plz'],
                'ort' => (string) $auftrag['ort'],
                'fahrzeug' => (string) $auftrag['fahrzeug'],
                'anmerkung' => (string) $auftrag['anmerkung'],
                'eingang_am' => (int) $auftrag['eingang_am'],
                'loeschen_ab' => (int) $auftrag['loeschen_ab'],
                'test' => (int) $auftrag['test'] === 1,
                'abgeschlossen' => $abgeschlossen,
                'abgeschlossen_von' => (string) $auftrag['abgeschlossen_von'],
                'abgeschlossen_am' => (int) $auftrag['abgeschlossen_am'],
                'lage' => $abgeschlossen ? 'abgeschlossen' : $b['lage'],
                'lage_name' => self::LAGEN[$abgeschlossen ? 'abgeschlossen' : $b['lage']],
                'marken' => self::marken($b, $abgeschlossen),
            ],
            'vorgaenge' => Matrix::vorgaenge(),
            'dokumentarten' => array_map(static fn (array $a): string => $a['kurz'], Katalog::ARTEN),
            'eingaenge' => $eingaenge,
            'dateien' => $b['dateien'],
            'angaben' => $b['angaben'],
            'unterlagen' => $b['unterlagen'],
            'matrix_stand' => $b['vorgang'] !== null ? (string) (Matrix::laden()['stand'] ?? '') : '',
            'widersprueche' => $b['widersprueche'],
            'hinweise' => $b['hinweise'],
            'unsicher' => $b['unsicher'],
            'klaeren' => $b['klaeren'],
            'routine' => $b['routine'],
            'fehlende_angaben' => $b['fehlende_angaben'],
            'schritte' => $abgeschlossen ? [] : $b['schritte'],
            'hindernisse' => $abgeschlossen ? [] : self::hindernisse($b),
            'kosten' => Kosten::fuerAuftrag($auftragId),
            'protokoll' => $protokoll,
        ];
    }

    /**
     * Zeile der Auftragsliste.
     *
     * @param array<string,mixed> $a Zeile aus sb_auftrag
     * @return array<string,mixed>
     */
    public static function listenzeile(array $a): array
    {
        $kurz = json_decode((string) $a['bewertung'], true);
        $kurz = is_array($kurz) ? $kurz : [];
        $abgeschlossen = $a['status'] === 'abgeschlossen';
        $lage = $abgeschlossen ? 'abgeschlossen' : (string) $a['lage'];
        $marken = [];
        if ((int) $a['test'] === 1) {
            $marken[] = ['text' => 'Test', 'farbe' => 'grau'];
        }
        if (!$abgeschlossen) {
            if ((int) $a['gesehen_am'] === 0) {
                $marken[] = ['text' => 'Neu', 'farbe' => 'blau'];
            }
            if ((int) $a['hat_wartend'] === 1) {
                $marken[] = ['text' => 'Noch nicht analysiert', 'farbe' => 'grau'];
            }
            if ((int) $a['hat_widerspruch'] === 1) {
                $marken[] = ['text' => 'Widerspruch', 'farbe' => 'rot'];
            }
            if ((int) $a['hat_fehlend'] === 1) {
                $marken[] = ['text' => 'Unvollständig', 'farbe' => 'gelb'];
            }
            if ((int) $a['hat_manuell'] === 1) {
                $marken[] = ['text' => 'Mitarbeiter prüft', 'farbe' => 'gelb'];
            }
            if ($lage === 'vorgeprueft') {
                $marken[] = ['text' => 'Vorgeprüft', 'farbe' => 'gruen'];
            }
        } else {
            $marken[] = ['text' => 'Abgeschlossen', 'farbe' => 'gruen'];
        }
        $fehlend = is_array($kurz['fehlend'] ?? null) ? array_values(array_filter($kurz['fehlend'], 'is_string')) : [];
        $satz = match (true) {
            $abgeschlossen => 'Prüfung abgeschlossen.',
            $lage === 'nicht_analysiert' => (int) ($kurz['dateien'] ?? 0) === 0 ? 'Ohne Unterlagen eingegangen.' : 'Unterlagen warten auf die Auswertung.',
            $fehlend !== [] => 'Es fehlt: ' . implode('; ', array_slice($fehlend, 0, 3)) . (count($fehlend) > 3 ? ' …' : ''),
            $lage === 'widerspruch' => 'Angaben widersprechen sich – bitte klären.',
            $lage === 'mitarbeiter' => 'Bitte einzelne Punkte von Hand prüfen.',
            default => 'Unterlagen vollständig, keine Widersprüche. Bereit für die Schlussprüfung.',
        };
        return [
            'id' => (int) $a['id'],
            'referenz' => (string) $a['referenz'],
            'name' => (string) $a['name'],
            'vorgang_name' => $a['vorgang'] !== '' ? (Matrix::vorgaenge()[(string) $a['vorgang']] ?? (string) $a['leistung']) : ((string) $a['leistung'] !== '' ? (string) $a['leistung'] : 'Vorgang offen'),
            'eingang_am' => (int) $a['eingang_am'],
            'lage' => $lage,
            'marken' => $marken,
            'satz' => $satz,
            'dateien' => (int) ($kurz['dateien'] ?? 0),
        ];
    }

    // -- Rechnen ---------------------------------------------------------------

    /**
     * Die eigentliche Bewertung – ohne zu speichern.
     *
     * @param array<string,mixed> $auftrag
     * @return array<string,mixed>
     */
    public static function rechne(array $auftrag): array
    {
        $auftragId = (int) $auftrag['id'];
        $jetzt = Umgebung::jetzt();
        $dateienRoh = Ablage::dateien($auftragId);
        $dokumenteRoh = Ablage::dokumente($auftragId);
        $felderRoh = Ablage::felder($auftragId);
        $vorgang = (string) $auftrag['vorgang'] !== '' ? Matrix::vorgang((string) $auftrag['vorgang']) : null;

        $stmt = Ablage::db()->prepare('SELECT schluessel, notiz, von, am FROM sb_klaerung WHERE auftrag_id = ?');
        $stmt->execute([$auftragId]);
        $klaerungen = [];
        foreach ($stmt as $k) {
            $klaerungen[(string) $k['schluessel']] = ['notiz' => (string) $k['notiz'], 'von' => (string) $k['von'], 'am' => (int) $k['am']];
        }

        $felderJeDokument = [];
        foreach ($felderRoh as $f) {
            $felderJeDokument[(int) $f['dokument_id']][(string) $f['name']] = $f;
        }
        $dokumenteJeDatei = [];
        $artVonDokument = [];
        foreach ($dokumenteRoh as $d) {
            $dokumenteJeDatei[(int) $d['datei_id']][] = $d;
            $artVonDokument[(int) $d['id']] = (string) $d['art'];
        }

        // 1. Zusammengeführte Angaben und Widersprüche zwischen Dokumenten.
        $werte = [];   // name => list<array{schluessel,wert,art,dokument_id,datei_id,status}>
        foreach ($dokumenteRoh as $d) {
            foreach ($felderJeDokument[(int) $d['id']] ?? [] as $name => $f) {
                $schluessel = Pruefung::vergleichsschluessel(Katalog::feldTyp($name), (string) $f['wert']);
                if ($schluessel === '' || $f['status'] === 'unleserlich') {
                    continue;
                }
                $eintrag = [
                    'schluessel' => $schluessel, 'wert' => (string) $f['wert'], 'art' => (string) $d['art'],
                    'dokument_id' => (int) $d['id'], 'datei_id' => (int) $d['datei_id'], 'status' => (string) $f['status'],
                ];
                $werte[$name][] = $eintrag;
                // Die Nummer auf der Teil II selbst zählt beim Abgleich mit Feld (16) der Teil I mit.
                if ($name === 'dokumentnummer' && (string) $d['art'] === 'zb2') {
                    $werte['zb2_nummer'][] = $eintrag;
                }
            }
        }

        $widersprueche = [];
        $hinweise = [];
        $dokumentImWiderspruch = [];
        foreach (self::ABGLEICH as $name => $harteArten) {
            $eintraege = $werte[$name] ?? [];
            $hart = array_values(array_filter($eintraege, static fn (array $e): bool => $harteArten === null || in_array($e['art'], $harteArten, true)));
            $gruppen = self::gruppiere($hart);
            if (count($gruppen) > 1) {
                $schluessel = self::widerspruchSchluessel($name, array_keys($gruppen), array_column($hart, 'dokument_id'));
                $geklaert = $klaerungen[$schluessel] ?? null;
                $paare = array_keys($gruppen);
                $widersprueche[] = [
                    'schluessel' => $schluessel,
                    'feld' => $name,
                    'titel' => Katalog::feldName($name) . ' stimmt nicht überein',
                    'werte' => array_values(array_map(static fn (array $g): array => [
                        'wert' => $g[0]['wert'],
                        'quellen' => array_values(array_unique(array_map(static fn (array $e): string => Katalog::artName($e['art'], true), $g))),
                        'dateien' => array_values(array_unique(array_column($g, 'datei_id'))),
                    ], $gruppen)),
                    'lesefehler' => count($paare) === 2 && Pruefung::vermutlichLesefehler((string) $paare[0], (string) $paare[1]),
                    'geklaert' => $geklaert,
                ];
                if ($geklaert === null) {
                    // Als „widersprüchlich“ gilt in der Unterlagenliste, was von der Mehrheit abweicht:
                    // Steht dieselbe FIN auf vier Dokumenten und auf einem eine andere, ist dieses eine
                    // der Ausreißer. Gibt es keine Mehrheit, sind es alle.
                    $groesste = max(array_map('count', $gruppen));
                    $mehrheiten = count(array_filter($gruppen, static fn (array $g): bool => count($g) === $groesste));
                    foreach ($gruppen as $gruppe) {
                        if ($mehrheiten === 1 && count($gruppe) === $groesste) {
                            continue;
                        }
                        foreach ($gruppe as $e) {
                            $dokumentImWiderspruch[$e['dokument_id']] = true;
                        }
                    }
                }
            }
            // Abweichungen auf Dokumenten außerhalb der harten Gruppe: nur Hinweis.
            if ($harteArten !== null && count($gruppen) === 1) {
                $soll = (string) array_key_first($gruppen);
                foreach ($eintraege as $e) {
                    if (!in_array($e['art'], $harteArten, true) && $e['schluessel'] !== $soll) {
                        $hinweise[] = [
                            'art' => 'abweichung',
                            'text' => Katalog::feldName($name) . ' auf ' . Katalog::artName($e['art'], true) . ' („' . $e['wert'] . '“) weicht von den Fahrzeugpapieren ab („' . $gruppen[$soll][0]['wert'] . '“).'
                                . ($name === 'kennzeichen' ? ' Das kann das neue Wunschkennzeichen sein – bitte prüfen.' : ' Bitte prüfen.'),
                            'dateien' => [$e['datei_id']],
                        ];
                    }
                }
            }
        }

        // 2. Namen: Auftrag gegen Dokumente.
        $kunde = (string) $auftrag['name'];
        $halterIstKunde = $vorgang !== null && ($vorgang['halter_ist_kunde'] ?? false) === true;
        foreach ($dokumenteRoh as $d) {
            $f = $felderJeDokument[(int) $d['id']] ?? [];
            $art = (string) $d['art'];
            $wert = static fn (string $n): string => isset($f[$n]) && $f[$n]['status'] !== 'unleserlich' ? (string) $f[$n]['wert'] : '';
            if (in_array($art, ['zb1', 'zb2'], true)) {
                $halter = trim($wert('halter_vorname') . ' ' . $wert('halter_name'));
                if ($halterIstKunde && $halter !== '' && Pruefung::nameGleich($kunde, $halter) === false) {
                    $schluessel = 'halter:' . substr(sha1(implode('|', Pruefung::namensWoerter($kunde)) . '#' . implode('|', Pruefung::namensWoerter($halter)) . '#' . $art . '#' . (int) $d['id']), 0, 16);
                    $geklaert = $klaerungen[$schluessel] ?? null;
                    $widersprueche[] = [
                        'schluessel' => $schluessel,
                        'feld' => 'halter_name',
                        'titel' => 'Halter in ' . Katalog::artName($art, true) . ' passt nicht zum Auftraggeber',
                        'werte' => [
                            ['wert' => $halter, 'quellen' => [Katalog::artName($art, true)], 'dateien' => [(int) $d['datei_id']]],
                            ['wert' => $kunde, 'quellen' => ['Auftrag'], 'dateien' => []],
                        ],
                        'lesefehler' => false,
                        'geklaert' => $geklaert,
                    ];
                    if ($geklaert === null) {
                        $dokumentImWiderspruch[(int) $d['id']] = true;
                    }
                }
            }
            foreach (['vollmacht' => 'vollmachtgeber', 'kaufvertrag' => 'kaeufer'] as $dokArt => $feld) {
                if ($art === $dokArt && $wert($feld) !== '' && Pruefung::nameGleich($kunde, $wert($feld)) === false) {
                    $hinweise[] = [
                        'art' => 'name',
                        'text' => Katalog::feldName($feld) . ' auf ' . Katalog::artName($art, true) . ' („' . $wert($feld) . '“) ist nicht der Auftraggeber („' . $kunde . '“). Bitte prüfen, für wen zugelassen wird.',
                        'dateien' => [(int) $d['datei_id']],
                    ];
                }
            }
            // 3. Einzelprüfungen je Dokument.
            if (in_array($art, ['vollmacht', 'sepa', 'kaufvertrag'], true) && $wert('unterschrift_vorhanden') === 'nein') {
                $hinweise[] = ['art' => 'unterschrift', 'text' => 'Auf ' . Katalog::artName($art, true) . ' fehlt die Unterschrift.', 'dateien' => [(int) $d['datei_id']], 'klaeren' => true];
            }
            if ($vorgang !== null && ($vorgang['hu_pruefen'] ?? false) && in_array($art, ['zb1', 'hu'], true) && Pruefung::monatVergangen($wert('naechste_hu'), $jetzt) === true) {
                $hinweise[] = ['art' => 'hu', 'text' => 'Die Hauptuntersuchung ist laut ' . Katalog::artName($art, true) . ' abgelaufen (fällig ' . $wert('naechste_hu') . ').', 'dateien' => [(int) $d['datei_id']], 'klaeren' => true];
            }
            if ($vorgang !== null && ($vorgang['sicherheitscodes'] ?? false) && in_array($art, ['zb1', 'kennzeichen_foto'], true) && $wert('sicherheitscode_sichtbar') !== 'ja') {
                $hinweise[] = ['art' => 'sicherheitscode', 'text' => 'Auf ' . Katalog::artName($art, true) . ' ist kein freigelegter Sicherheitscode erkennbar. Für die Online-Abmeldung muss er freigelegt und lesbar sein.', 'dateien' => [(int) $d['datei_id']], 'klaeren' => true];
            }
            // Ein freigelegter Code entwertet das Dokument (§ 13 Abs. 1 FZV). Gewollt ist das nur beim Online-Verfahren.
            if ($vorgang !== null && !($vorgang['sicherheitscodes'] ?? false) && $art === 'zb1' && (string) $auftrag['vorgang'] !== 'wiederzulassung' && $wert('sicherheitscode_sichtbar') === 'ja') {
                $hinweise[] = ['art' => 'entwertet', 'text' => 'Der Sicherheitscode der ' . Katalog::artName($art, true) . ' ist freigelegt. Am Schalter gilt die Bescheinigung damit als entwertet – das passt nur zu einem Online-Vorgang oder einer früheren Abmeldung.', 'dateien' => [(int) $d['datei_id']]];
            }
            if ($art === 'zb1' && $vorgang !== null && in_array((string) $auftrag['vorgang'], ['ummeldung', 'halterwechsel', 'adressaenderung', 'abmeldung'], true) && $wert('ausser_betrieb_seit') !== '') {
                $hinweise[] = ['art' => 'ausser_betrieb', 'text' => 'Laut ' . Katalog::artName($art, true) . ' ist das Fahrzeug außer Betrieb gesetzt (' . $wert('ausser_betrieb_seit') . '). Passt der gewählte Vorgang?', 'dateien' => [(int) $d['datei_id']], 'klaeren' => true];
            }
        }

        // 4. Dateien mit ihren Dokumenten und Feldern für die Anzeige; nebenbei zählen.
        $dateien = [];
        $klaeren = [];
        $routine = [];
        $unsicher = [];
        $wartend = 0;
        $gescheitert = 0;
        $unklar = 0;
        $kritischOffen = 0;
        $anweisungOffen = [];
        $arten = [];
        foreach ($dateienRoh as $datei) {
            $dateiId = (int) $datei['id'];
            $status = (string) $datei['status'];
            $grund = (string) $datei['status_grund'];
            if ($status === Ablage::DATEI_WARTET) {
                $wartend++;
            }
            if ($status === Ablage::DATEI_FEHLER) {
                $gescheitert++;
            }
            $dokumente = [];
            $alleVonHand = true;
            foreach ($dokumenteJeDatei[$dateiId] ?? [] as $d) {
                $art = (string) $d['art'];
                $dokId = (int) $d['id'];
                $unleserlich = (string) $d['bildqualitaet'] === 'unleserlich';
                $vonHand = (string) $d['art_quelle'] === 'mensch';
                $alleVonHand = $alleVonHand && $vonHand;
                // „Gesehen“ hat ein Mensch das Dokument, wenn er die Dokumentart festgelegt oder bestätigt
                // hat – oder eine Angabe daraus am Original bestätigt oder berichtigt hat.
                $gesehen = $vonHand;
                foreach ($felderJeDokument[$dokId] ?? [] as $f) {
                    $gesehen = $gesehen || in_array((string) $f['status'], ['bestaetigt', 'korrigiert'], true);
                }
                if ($art === 'unklar') {
                    $unklar++;
                }
                if (!isset($arten[$art])) {
                    $arten[$art] = ['vorhanden' => true, 'unleserlich' => true, 'widerspruch' => false, 'nur_erkannt' => !Katalog::wirdAusgelesen($art), 'gesehen' => false, 'dateien' => []];
                }
                // Eine Art gilt nur dann als unleserlich, wenn KEIN Exemplar davon lesbar ist.
                $arten[$art]['unleserlich'] = $arten[$art]['unleserlich'] && $unleserlich;
                $arten[$art]['widerspruch'] = $arten[$art]['widerspruch'] || isset($dokumentImWiderspruch[$dokId]);
                // Dokumente, die nur erkannt werden (Ausweis), gelten erst als gesehen, wenn die Art von Hand bestätigt ist.
                $arten[$art]['gesehen'] = $arten[$art]['gesehen'] || (Katalog::wirdAusgelesen($art) ? $gesehen : $vonHand);
                $arten[$art]['dateien'][] = $dateiId;

                $felder = [];
                foreach (Katalog::felderVon($art) as $name) {
                    $f = $felderJeDokument[$dokId][$name] ?? null;
                    $stand = $f === null ? 'leer' : (string) $f['status'];
                    $kritisch = Katalog::feldKritisch($name);
                    if ($f !== null && in_array($stand, ['unsicher', 'unleserlich'], true)) {
                        $unsicher[] = [
                            'feld_id' => (int) $f['id'], 'datei_id' => $dateiId,
                            'text' => Katalog::feldName($name) . ' auf ' . Katalog::artName($art, true) . ': ' . mb_strtolower(self::FELD_STAND[$stand])
                                . ((string) $f['format_hinweis'] !== '' ? ' – ' . $f['format_hinweis'] : ''),
                        ];
                    }
                    // Auch eine Kernangabe, die die KI nicht lesen konnte (leerer Wert), ist offen, bis ein
                    // Mensch sie einträgt oder ausdrücklich als „steht nicht auf dem Dokument“ erledigt.
                    if ($f !== null && $kritisch && !in_array($stand, ['bestaetigt', 'korrigiert'], true)) {
                        $kritischOffen++;
                    }
                    $geleert = $f !== null && $stand === 'korrigiert' && (string) $f['wert'] === '';
                    $felder[] = [
                        'id' => $f === null ? 0 : (int) $f['id'],
                        'name' => $name,
                        'titel' => Katalog::feldName($name),
                        'typ' => Katalog::feldTyp($name),
                        'kritisch' => $kritisch,
                        'wert' => $f === null ? '' : (string) $f['wert'],
                        'wert_ki' => $f === null ? '' : (string) $f['wert_ki'],
                        'stand' => $stand,
                        'stand_name' => $geleert ? 'Steht nicht auf dem Dokument' : (self::FELD_STAND[$stand] ?? $stand),
                        'geleert' => $geleert,
                        'fundstelle' => $f !== null && (string) $f['fundstelle'] !== '' ? (string) $f['fundstelle'] : Katalog::fundstelle($art, $name),
                        'hinweis' => $f === null ? '' : (string) $f['format_hinweis'],
                        'geprueft_von' => $f === null ? '' : (string) $f['geprueft_von'],
                        'geprueft_am' => $f === null ? 0 : (int) $f['geprueft_am'],
                    ];
                }
                $auffaellig = [];
                foreach (json_decode((string) $d['auffaelligkeiten'], true) ?: [] as $a) {
                    if (is_string($a) && isset(Schema::AUFFAELLIGKEITEN[$a])) {
                        $auffaellig[] = Schema::AUFFAELLIGKEITEN[$a];
                    }
                }
                if ((int) $d['vollstaendig'] === 0 && !in_array(Schema::AUFFAELLIGKEITEN['abgeschnitten'], $auffaellig, true)) {
                    $auffaellig[] = Schema::AUFFAELLIGKEITEN['abgeschnitten'];
                }
                if ($art === 'unklar' || ((string) $d['erkennung'] === 'unsicher' && (string) $d['art_quelle'] !== 'mensch')) {
                    $klaeren[] = ['art' => 'dokumentart', 'datei_id' => $dateiId, 'text' => $art === 'unklar'
                        ? '„' . $datei['name'] . '“ wurde nicht eindeutig erkannt. Bitte die Dokumentart festlegen.'
                        : '„' . $datei['name'] . '“: Die Dokumentart (' . Katalog::artName($art, true) . ') ist unsicher erkannt. Bitte bestätigen oder ändern.'];
                }
                if ($unleserlich) {
                    $klaeren[] = ['art' => 'unleserlich', 'datei_id' => $dateiId, 'text' => Katalog::artName($art, true) . ' („' . $datei['name'] . '“) ist kaum lesbar. Besseres Foto anfordern oder am Original prüfen.'];
                }
                $dokumente[] = [
                    'id' => $dokId,
                    'art' => $art,
                    'art_name' => Katalog::artName($art),
                    'art_kurz' => Katalog::artName($art, true),
                    'art_quelle' => (string) $d['art_quelle'],
                    'von_hand' => $vonHand,
                    'gesehen' => $gesehen,
                    'bestaetigt_von' => $vonHand ? (string) $d['geaendert_von'] : '',
                    'bestaetigt_am' => $vonHand ? (int) $d['geaendert_am'] : 0,
                    'seiten' => (string) $d['seiten'],
                    'erkennung' => (string) $d['erkennung'],
                    'bildqualitaet' => (string) $d['bildqualitaet'],
                    'wird_ausgelesen' => Katalog::wirdAusgelesen($art),
                    'auffaelligkeiten' => $auffaellig,
                    'felder' => $felder,
                ];
            }

            $text = self::DATEI_GRUENDE[$status][$grund] ?? (self::DATEI_GRUENDE[$status][''] ?? '');
            if ($status === Ablage::DATEI_FERTIG) {
                $text = (int) $datei['duplikat_von'] > 0 ? 'Ausgewertet (Ergebnis einer identischen Datei übernommen – kein neuer KI-Aufruf).' : 'Ausgewertet.';
            }
            if ($status === Ablage::DATEI_MANUELL && $grund !== 'von_hand') {
                $eintrag = ['art' => 'datei', 'datei_id' => $dateiId, 'text' => '„' . $datei['name'] . '“: ' . $text];
                // Ein Ausweis, der nicht an die KI geht, ist der gewollte Ablauf – Routine, kein Klärungsfall.
                // Ist er am Original geprüft (Dokument von Hand bestätigt), ist der Punkt erledigt.
                if ($grund === 'ausweis') {
                    if (!$alleVonHand || ($dokumenteJeDatei[$dateiId] ?? []) === []) {
                        $routine[] = $eintrag;
                    }
                } else {
                    $klaeren[] = $eintrag;
                }
            }
            if ($status === Ablage::DATEI_FEHLER) {
                $klaeren[] = ['art' => 'datei', 'datei_id' => $dateiId, 'text' => '„' . $datei['name'] . '“: ' . $text];
            }
            if ((int) $datei['anweisungsversuch'] === 1) {
                $klaeren[] = ['art' => 'anweisung', 'datei_id' => $dateiId, 'text' => '„' . $datei['name'] . '“ enthält Text, der sich an die KI richtet. Die Auswertung hat ihn nicht befolgt – diese Datei bitte besonders genau prüfen.'];
                // Einer solchen Datei wird nichts geglaubt, was nicht ein Mensch bestätigt hat.
                if (!$alleVonHand) {
                    $anweisungOffen[] = (string) $datei['name'];
                }
            }
            $istPdf = (string) $datei['mime'] === 'application/pdf';
            $dateien[] = [
                'id' => $dateiId,
                'name' => (string) $datei['name'],
                'mime' => (string) $datei['mime'],
                'bytes' => (int) $datei['bytes'],
                'status' => $status,
                'status_grund' => $grund,
                'status_text' => $text,
                'ansicht' => $istPdf ? 'pdf' : ((int) $datei['hat_arbeitsbild'] === 1 ? 'bild' : 'keine'),
                'eingang_id' => (int) $datei['eingang_id'],
                'dokumente' => $dokumente,
                'neu_auswertbar' => in_array($status, [Ablage::DATEI_FERTIG, Ablage::DATEI_FEHLER, Ablage::DATEI_MANUELL], true) && $grund !== 'ausweis' && $grund !== 'datei_fehlt',
                'von_hand_moeglich' => in_array($status, [Ablage::DATEI_WARTET, Ablage::DATEI_FEHLER], true)
                    || ($status === Ablage::DATEI_MANUELL && !in_array($grund, ['von_hand', 'ausweis'], true)),
            ];
        }
        foreach ($hinweise as $h) {
            if (!empty($h['klaeren'])) {
                $klaeren[] = ['art' => (string) $h['art'], 'datei_id' => (int) ($h['dateien'][0] ?? 0), 'text' => (string) $h['text']];
            }
        }

        // 5. Unterlagen nach der Matrix; von Hand bestätigte Unterlagen („liegt auf anderem Weg vor“) gelten als vorhanden.
        $unterlagen = [];
        $ungesehen = [];      // erforderlich, von der KI erkannt, aber von keinem Menschen bestätigt
        $originalOffen = [];  // erforderlich, wird nie ausgelesen (Ausweis) und ist noch nicht am Original geprüft
        if ($vorgang !== null) {
            foreach (Matrix::werteAus((string) $auftrag['vorgang'], (string) $auftrag['kundenart'], $arten) as $zeile) {
                $k = $klaerungen['unterlage:' . $zeile['id']] ?? null;
                $zeile['von_hand'] = $k;
                if ($k !== null && (in_array($zeile['stand'], ['fehlend', 'unleserlich', 'manuell'], true) || ($zeile['stand'] === 'vorhanden' && !$zeile['gesehen']))) {
                    $zeile['stand'] = 'vorhanden';
                    $zeile['stand_name'] = 'Liegt vor (von Hand bestätigt)';
                    $zeile['gesehen'] = true;
                }
                if ($zeile['stand'] === 'manuell') {
                    // Fallabhängige Unterlagen und Ausweise: Routine, kein Klärungsfall.
                    $routine[] = ['art' => 'unterlage', 'datei_id' => (int) ($zeile['dateien'][0] ?? 0), 'text' => $zeile['titel'] . ': ' . ($zeile['hinweis'] !== '' ? $zeile['hinweis'] : 'Bitte prüfen, ob sie für diesen Fall nötig ist.')];
                    if ($zeile['erforderlich']) {
                        $originalOffen[] = (string) $zeile['titel'];
                    }
                } elseif ($zeile['erforderlich'] && $zeile['stand'] === 'vorhanden' && !$zeile['gesehen']) {
                    $ungesehen[] = (string) $zeile['titel'];
                }
                // Lässt sich die Zeile von Hand erledigen? (Fehlt, unleserlich, am Original zu prüfen oder noch von niemandem bestätigt.)
                $zeile['erledigbar'] = $k === null && !str_starts_with((string) $zeile['id'], 'zusatz_')
                    && (in_array($zeile['stand'], ['fehlend', 'unleserlich', 'manuell'], true) || ($zeile['erforderlich'] && $zeile['stand'] === 'vorhanden' && !$zeile['gesehen']));
                $unterlagen[] = $zeile;
            }
        } else {
            $klaeren[] = ['art' => 'vorgang', 'datei_id' => 0, 'text' => (string) $auftrag['leistung'] !== ''
                ? 'Für die Leistung „' . $auftrag['leistung'] . '“ sind keine Anforderungen hinterlegt. Bitte den passenden Vorgang wählen oder die Unterlagen von Hand prüfen.'
                : 'Der Vorgang ist nicht bekannt (nachgereichte Unterlagen ohne passenden Auftrag). Bitte den Vorgang wählen.'];
        }

        // 6. Angaben, die der Vorgang braucht.
        $angaben = [];
        $fehlendeAngaben = [];
        $angabenOffen = [];
        $namen = array_values(array_unique(array_merge($vorgang !== null ? (array) ($vorgang['angaben'] ?? []) : [], array_keys(self::ABGLEICH), ['halter_name'])));
        foreach ($namen as $name) {
            $eintraege = $werte[$name] ?? [];
            $gruppen = self::gruppiere($eintraege);
            $gebraucht = $vorgang !== null && in_array($name, (array) ($vorgang['angaben'] ?? []), true);
            if ($eintraege === [] && !$gebraucht) {
                continue;
            }
            // „Von Hand erledigt“: Ein Mitarbeiter hat vermerkt, dass die Angabe auf anderem Weg vorliegt.
            $vonHand = $gebraucht ? ($klaerungen['angabe:' . $name] ?? null) : null;
            $bestaetigt = self::irgendein($eintraege, ['bestaetigt', 'korrigiert']);
            $stand = match (true) {
                count($gruppen) > 1 => 'abweichend',
                $bestaetigt => 'bestaetigt',
                $vonHand !== null => 'bestaetigt',
                $eintraege === [] => 'fehlt',
                self::irgendein($eintraege, ['erkannt']) => 'erkannt',
                default => 'unsicher',
            };
            if ($eintraege === [] && $gebraucht && $vonHand === null) {
                $fehlendeAngaben[] = Katalog::feldName($name);
            }
            // Was der Vorgang braucht, muss ein Mensch bestätigt haben – „von der KI gelesen“ genügt nicht.
            $offen = $gebraucht && !$bestaetigt && $vonHand === null;
            if ($offen) {
                $angabenOffen[] = Katalog::feldName($name);
            }
            $angaben[] = [
                'name' => $name,
                'titel' => Katalog::feldName($name),
                'gebraucht' => $gebraucht,
                'offen' => $offen,
                'von_hand' => $vonHand,
                'stand' => $stand,
                'stand_name' => match (true) {
                    $stand === 'fehlt' => $wartend > 0 ? 'Noch nicht gelesen' : 'Fehlt',
                    $stand === 'abweichend' => 'Abweichend',
                    $stand === 'bestaetigt' && !$bestaetigt => 'Von Hand erledigt',
                    $stand === 'bestaetigt' => 'Bestätigt',
                    $stand === 'erkannt' => 'Gelesen – noch nicht geprüft',
                    default => 'Unsicher gelesen',
                },
                'werte' => array_values(array_map(static fn (array $g): array => [
                    'wert' => $g[0]['wert'],
                    'quellen' => array_values(array_unique(array_map(static fn (array $e): string => Katalog::artName($e['art'], true), $g))),
                    'dateien' => array_values(array_unique(array_column($g, 'datei_id'))),
                ], $gruppen)),
            ];
        }
        if ($fehlendeAngaben !== [] && $wartend === 0) {
            $klaeren[] = ['art' => 'angabe', 'datei_id' => 0, 'text' => 'In den Unterlagen nicht gefunden: ' . implode(', ', $fehlendeAngaben) . '.'];
        }
        if ($unsicher !== []) {
            $klaeren[] = ['art' => 'unsicher', 'datei_id' => (int) $unsicher[0]['datei_id'], 'text' => count($unsicher) === 1 ? 'Eine Angabe ist unsicher oder unleserlich gelesen.' : count($unsicher) . ' Angaben sind unsicher oder unleserlich gelesen.'];
        }

        // 7. Lage.
        $offeneWidersprueche = count(array_filter($widersprueche, static fn (array $w): bool => $w['geklaert'] === null));
        $fehlt = array_values(array_filter($unterlagen, static fn (array $u): bool => in_array($u['stand'], ['fehlend', 'unleserlich'], true)));
        $flaggen = [
            'wartend' => $wartend > 0,
            'fehlend' => $fehlt !== [],
            'widerspruch' => $offeneWidersprueche > 0,
            'manuell' => $klaeren !== [],
        ];
        $lage = match (true) {
            $flaggen['wartend'] => 'nicht_analysiert',
            $flaggen['widerspruch'] => 'widerspruch',
            $flaggen['fehlend'] => 'unvollstaendig',
            $flaggen['manuell'] => 'mitarbeiter',
            default => 'vorgeprueft',
        };

        // 8. Empfohlene nächste Schritte – in der Reihenfolge, in der man sie abarbeitet.
        $schritte = [];
        if ($wartend > 0) {
            $schritte[] = 'Auswertung abwarten oder mit „Jetzt prüfen“ anstoßen (' . $wartend . ($wartend === 1 ? ' Datei wartet' : ' Dateien warten') . ').';
        }
        if ($vorgang === null) {
            $schritte[] = 'Vorgang festlegen, damit die Unterlagen geprüft werden können.';
        }
        if ($offeneWidersprueche > 0) {
            $schritte[] = 'Widersprüche am Original klären: Angabe berichtigen oder den Widerspruch mit einer Notiz als geklärt markieren.';
        }
        if ($fehlt !== []) {
            $schritte[] = 'Beim Kunden anfordern: ' . implode('; ', array_column($fehlt, 'titel')) . '.';
        }
        foreach ($klaeren as $k) {
            if (in_array($k['art'], ['dokumentart', 'datei', 'anweisung', 'unleserlich'], true)) {
                $schritte[] = 'Dateien ansehen, die nicht automatisch ausgewertet werden konnten, und die Dokumentart festlegen.';
                break;
            }
        }
        if ($unsicher !== []) {
            $schritte[] = 'Unsichere Angaben mit dem Original vergleichen und berichtigen oder bestätigen.';
        }
        if ($routine !== []) {
            $schritte[] = 'Ausweis und fallabhängige Unterlagen am Original prüfen.';
        }
        if ($ungesehen !== [] || $anweisungOffen !== []) {
            $schritte[] = 'Jede erkannte Pflichtunterlage ansehen und die Dokumentart bestätigen.';
        }
        if ($kritischOffen > 0 || $angabenOffen !== []) {
            $schritte[] = 'Kernangaben (FIN, Kennzeichen, eVB, IBAN, Dokumentnummer) mit dem Original vergleichen und bestätigen.';
        }

        $ergebnis = [
            'vorgang' => $vorgang,
            'lage' => $lage,
            'flaggen' => $flaggen,
            'zahlen' => ['wartend' => $wartend, 'gescheitert' => $gescheitert, 'unklar' => $unklar, 'kritisch_offen' => $kritischOffen],
            'offen' => ['ungesehen' => $ungesehen, 'original' => $originalOffen, 'anweisung' => $anweisungOffen, 'angaben' => $angabenOffen],
            'widersprueche' => $widersprueche,
            'unterlagen' => $unterlagen,
        ];
        // „Kann abgeschlossen werden“ steht nur da, wenn wirklich nichts mehr im Weg steht.
        if (self::hindernisse($ergebnis) === []) {
            $schritte[] = $schritte === [] ? 'Alles geprüft – die Vorprüfung kann abgeschlossen werden.' : 'Danach die Vorprüfung abschließen.';
        } elseif ($schritte === []) {
            $schritte[] = 'Die offenen Punkte unter „Abschluss“ erledigen.';
        }

        return $ergebnis + [
            'dateien' => $dateien,
            'angaben' => $angaben,
            'hinweise' => array_values(array_filter($hinweise, static fn (array $h): bool => empty($h['klaeren']))),
            'unsicher' => $unsicher,
            'klaeren' => $klaeren,
            'routine' => $routine,
            'fehlende_angaben' => $fehlendeAngaben,
            'schritte' => array_values(array_unique($schritte)),
        ];
    }

    /**
     * Schlüssel eines Widerspruchs: Ändert sich einer der Werte ODER kommt ein Dokument hinzu oder
     * fällt eines weg, gilt eine frühere Klärung nicht mehr – geklärt wurde genau diese Lage.
     *
     * @param list<int|string> $vergleichswerte
     * @param list<int> $dokumentIds die Dokumente, deren Angaben verglichen wurden
     */
    public static function widerspruchSchluessel(string $feld, array $vergleichswerte, array $dokumentIds = []): string
    {
        $werte = array_map('strval', $vergleichswerte);
        sort($werte);
        $dokumente = array_values(array_unique(array_map('intval', $dokumentIds)));
        sort($dokumente);
        return $feld . ':' . substr(sha1(implode('|', $werte) . '#' . implode(',', $dokumente)), 0, 16);
    }

    /**
     * @param list<array<string,mixed>> $eintraege
     * @return array<string,list<array<string,mixed>>> nach Vergleichsschlüssel
     */
    private static function gruppiere(array $eintraege): array
    {
        $gruppen = [];
        foreach ($eintraege as $e) {
            $gruppen[(string) $e['schluessel']][] = $e;
        }
        return $gruppen;
    }

    /** @param list<array<string,mixed>> $eintraege */
    private static function irgendein(array $eintraege, array $stande): bool
    {
        foreach ($eintraege as $e) {
            if (in_array($e['status'], $stande, true)) {
                return true;
            }
        }
        return false;
    }

    /**
     * @param array<string,mixed> $b
     * @return list<array{text:string,farbe:string}>
     */
    private static function marken(array $b, bool $abgeschlossen): array
    {
        if ($abgeschlossen) {
            return [['text' => 'Abgeschlossen', 'farbe' => 'gruen']];
        }
        $m = [];
        if ($b['flaggen']['wartend']) {
            $m[] = ['text' => 'Noch nicht analysiert', 'farbe' => 'grau'];
        }
        if ($b['flaggen']['widerspruch']) {
            $m[] = ['text' => 'Widerspruch', 'farbe' => 'rot'];
        }
        if ($b['flaggen']['fehlend']) {
            $m[] = ['text' => 'Unvollständig', 'farbe' => 'gelb'];
        }
        if ($b['flaggen']['manuell']) {
            $m[] = ['text' => 'Mitarbeiter prüft', 'farbe' => 'gelb'];
        }
        if ($b['lage'] === 'vorgeprueft') {
            $m[] = ['text' => 'Vorgeprüft', 'farbe' => 'gruen'];
        }
        return $m;
    }

    /** Eine Protokollzeile in Worten. */
    private static function protokollText(array $p): string
    {
        $feld = (string) $p['feld'] !== '' ? Katalog::feldName((string) $p['feld']) : '';
        $notiz = (string) $p['notiz'];
        return match ((string) $p['art']) {
            'auftrag_eingegangen'    => 'Auftrag eingegangen' . ($notiz !== '' ? ' (' . $notiz . ')' : ''),
            'unterlagen_eingegangen' => 'Unterlagen nachgereicht' . ($notiz !== '' ? ' (' . $notiz . ')' : ''),
            'ausgewertet'            => 'Datei ausgewertet' . ($notiz !== '' ? ': ' . $notiz : ''),
            'akte_geoeffnet'         => 'Akte geöffnet',
            'dokument_angesehen'     => 'Dokument angesehen' . ($notiz !== '' ? ' (' . $notiz . ')' : ''),
            'feld_bestaetigt'        => $feld . ' bestätigt: „' . $p['neu'] . '“',
            'feld_korrigiert'        => $feld . ' geändert: „' . $p['alt'] . '“ → „' . $p['neu'] . '“',
            'feld_ergaenzt'          => $feld . ' von Hand eingetragen: „' . $p['neu'] . '“',
            'feld_geleert'           => $feld . ' als „steht nicht auf dem Dokument“ erledigt' . ((string) $p['alt'] !== '' ? ' (vorher: „' . $p['alt'] . '“)' : ''),
            'feld_entfernt'          => $feld . ' entfernt (war: „' . $p['alt'] . '“)' . ($notiz !== '' ? ' – ' . $notiz : ''),
            'dokumentart'            => 'Dokumentart geändert: ' . $p['alt'] . ' → ' . $p['neu'],
            'dokument_bestaetigt'    => 'Dokument von Hand bestätigt: ' . $p['neu'],
            'dokument_angelegt'      => 'Dokument von Hand angelegt: ' . $p['neu'],
            'dokument_entfernt'      => 'Dokument entfernt: ' . $p['alt'],
            'widerspruch_geklaert'   => 'Widerspruch als geklärt markiert' . ($notiz !== '' ? ': ' . $notiz : ''),
            'unterlage_liegt_vor'    => 'Unterlage von Hand bestätigt' . ($notiz !== '' ? ': ' . $notiz : ''),
            'klaerung_zurueck'       => 'Bestätigung von Hand zurückgenommen' . ($notiz !== '' ? ': ' . $notiz : ''),
            'angabe_erledigt'        => 'Angabe von Hand erledigt' . ($notiz !== '' ? ': ' . $notiz : ''),
            'vorgang'                => 'Vorgang festgelegt: ' . $p['neu'] . ((string) $p['alt'] !== '' ? ' (vorher: ' . $p['alt'] . ')' : ''),
            'datei_von_hand'         => 'Datei als „von Hand geprüft“ markiert' . ($notiz !== '' ? ' (' . $notiz . ')' : ''),
            'neu_auswerten'          => 'Neue Auswertung angefordert',
            'abgeschlossen'          => 'Vorprüfung abgeschlossen',
            'wieder_geoeffnet'       => 'Vorprüfung wieder geöffnet' . ($notiz !== '' ? ' (' . $notiz . ')' : ''),
            default                  => (string) $p['art'] . ($notiz !== '' ? ': ' . $notiz : ''),
        };
    }
}
