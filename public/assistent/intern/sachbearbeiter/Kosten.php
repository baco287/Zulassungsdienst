<?php
/**
 * KI-Sachbearbeiter – Kosten: was die Dokumentenprüfung verbraucht und ob noch ein Aufruf erlaubt ist.
 *
 * Das Claude-Guthaben teilen sich mehrere Projekte. Die Dokumentenprüfung hat deshalb
 *   - einen eigenen Schalter (sb_ki_aktiv, ausgeliefert: aus),
 *   - ein eigenes Monats- und Tageslimit (sb_limit_monat_usd, sb_limit_tag_usd),
 *   - eine eigene Verbrauchstabelle (sb_verbrauch) – die Limits und Zähler des E-Mail-Assistenten
 *     werden nicht berührt.
 * Gemeinsam mit dem E-Mail-Assistenten gelten nur der Not-Aus (Datei STOP im Datenordner) und die
 * Sperre nach harten Fehlern des Anbieters (Schlüssel abgelehnt, Ausgabenlimit bei Anthropic
 * erreicht): Beide hängen am selben Schlüssel.
 *
 * Ist ein Limit erreicht oder die KI aus, bleibt nichts liegen: Die Aufträge erscheinen im
 * Admin-Bereich als „nicht analysiert“ und werden von Hand bearbeitet.
 *
 * Preise und Rechenweg kommen aus Budget (Budget::PREISE, Budget::kostenMikroUsd).
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

use KZP\Assistent\Budget;
use KZP\Assistent\Speicher;
use KZP\Assistent\Umgebung;
use KZP\Assistent\Zugang;

final class Kosten
{
    /** Gründe, aus denen gerade kein Aufruf startet – in Worten für den Admin-Bereich. */
    public const GRUENDE = [
        'pausiert'        => 'Die KI-Auswertung ist ausgeschaltet.',
        'sperre'          => 'Die KI ist nach einem Fehler des Anbieters vorübergehend gesperrt.',
        'kein_schluessel' => 'Es ist kein Claude-Schlüssel hinterlegt.',
        'limit_monat'     => 'Das Monatslimit der Dokumentenprüfung ist erreicht.',
        'limit_tag'       => 'Das Tageslimit der Dokumentenprüfung ist erreicht.',
        'bibliotheken'    => 'Die Bibliotheken fehlen – die Website muss neu veröffentlicht werden.',
    ];

    /**
     * Darf jetzt ein Claude-Aufruf starten? Genannt wird der erste Hinderungsgrund.
     *
     * @return array{ok:bool,grund:string}
     */
    public static function darfAufrufen(): array
    {
        $jetzt = Umgebung::jetzt();
        if (file_exists(Umgebung::datenOrdner() . '/STOP') || Ablage::einstellung('sb_ki_aktiv') !== '1') {
            return ['ok' => false, 'grund' => 'pausiert'];
        }
        if ((int) Speicher::einstellung('sperre_bis') > $jetzt) {
            return ['ok' => false, 'grund' => 'sperre'];
        }
        if (Zugang::claude() === null) {
            return ['ok' => false, 'grund' => 'kein_schluessel'];
        }
        if (self::summe(Budget::monatsbeginn($jetzt))['mikro'] >= self::mikro(Ablage::zahl('sb_limit_monat_usd'))) {
            return ['ok' => false, 'grund' => 'limit_monat'];
        }
        if (self::summe(Budget::tagesbeginn($jetzt))['mikro'] >= self::mikro(Ablage::zahl('sb_limit_tag_usd'))) {
            return ['ok' => false, 'grund' => 'limit_tag'];
        }
        return ['ok' => true, 'grund' => ''];
    }

    /**
     * Bucht einen Aufruf (auch einen gescheiterten oder geschätzten). Versteht das Ergebnis von
     * Claude::rufe unverändert (usage, http, stop, fehler_art). Rückgabe: Nummer der Zeile.
     *
     * @param array<string,mixed> $zeile
     */
    public static function buche(array $zeile): int
    {
        Ablage::db()->prepare(
            'INSERT INTO sb_verbrauch (zeit, zweck, modell, auftrag_id, datei_id, request_id, input_tokens, cache_schreiben_5m,
                 cache_schreiben_1h, cache_lesen, output_tokens, denk_tokens, kosten_mikro_usd, geschaetzt, stop_reason,
                 http_status, dauer_ms, fehler)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute(self::werte($zeile));
        return (int) Ablage::db()->lastInsertId();
    }

    /**
     * Ersetzt die Vorab-Buchung (Höchstpreis vor dem Aufruf) durch die echten Zahlen.
     *
     * @param array<string,mixed> $zeile
     */
    public static function ersetze(int $id, array $zeile): void
    {
        $werte = self::werte($zeile);
        $werte[] = $id;
        $stmt = Ablage::db()->prepare(
            'UPDATE sb_verbrauch SET zeit = ?, zweck = ?, modell = ?, auftrag_id = ?, datei_id = ?, request_id = ?, input_tokens = ?,
                 cache_schreiben_5m = ?, cache_schreiben_1h = ?, cache_lesen = ?, output_tokens = ?, denk_tokens = ?,
                 kosten_mikro_usd = ?, geschaetzt = ?, stop_reason = ?, http_status = ?, dauer_ms = ?, fehler = ?
             WHERE id = ?'
        );
        $stmt->execute($werte);
        if ($stmt->rowCount() < 1) {
            self::buche($zeile);
        }
    }

    /**
     * Höchstpreis eines Aufrufs, bevor die Antwort da ist: geschätzte Eingabe plus volle erlaubte
     * Ausgabe. Wird vor dem Aufruf gebucht und danach ersetzt – so zählt ein Aufruf, dessen Antwort
     * ausbleibt, trotzdem gegen das Limit.
     */
    public static function hoechstpreis(string $modell, int $eingabeTokens, int $maxTokens): int
    {
        return Budget::kostenMikroUsd($modell, ['input_tokens' => max(0, $eingabeTokens), 'output_tokens' => max(0, $maxTokens)]);
    }

    /**
     * Stand für den Kopf des Admin-Bereichs.
     *
     * @return array<string,mixed>
     */
    public static function stand(): array
    {
        $jetzt = Umgebung::jetzt();
        $heute = self::summe(Budget::tagesbeginn($jetzt));
        $monat = self::summe(Budget::monatsbeginn($jetzt));
        $darf = self::darfAufrufen();
        return [
            'ki_aktiv'      => Ablage::einstellung('sb_ki_aktiv') === '1',
            'bereit'        => $darf['ok'],
            'grund'         => $darf['grund'],
            'grund_text'    => $darf['ok'] ? '' : (self::GRUENDE[$darf['grund']] ?? 'Die KI ist gerade nicht verfügbar.'),
            'heute_usd'     => self::usd($heute['mikro']),
            'monat_usd'     => self::usd($monat['mikro']),
            'aufrufe_heute' => $heute['aufrufe'],
            'aufrufe_monat' => $monat['aufrufe'],
            'limit_tag_usd'   => Ablage::zahl('sb_limit_tag_usd'),
            'limit_monat_usd' => Ablage::zahl('sb_limit_monat_usd'),
        ];
    }

    /**
     * Zahlen für die Kostenübersicht: Tage, Monate, Aufteilung nach Zweck und Modell, Kosten je
     * ausgewerteter Datei und je Auftrag – dazu, was der E-Mail-Assistent im selben Monat
     * verbraucht hat (dasselbe Guthaben).
     *
     * @return array<string,mixed>
     */
    public static function uebersicht(): array
    {
        $db = Ablage::db();
        $jetzt = Umgebung::jetzt();
        $zone = new \DateTimeZone('Europe/Berlin');
        $heuteFrueh = (new \DateTimeImmutable('@' . $jetzt))->setTimezone($zone)->setTime(0, 0);
        $monatsErster = $heuteFrueh->modify('first day of this month');
        $monatsbeginn = $monatsErster->getTimestamp();

        $jeTag = [];
        for ($i = 13; $i >= 0; $i--) {
            $beginn = $heuteFrueh->modify('-' . $i . ' days');
            $s = self::summe($beginn->getTimestamp(), $beginn->modify('+1 day')->getTimestamp());
            $jeTag[] = ['tag' => $beginn->format('Y-m-d'), 'usd' => self::usd($s['mikro']), 'aufrufe' => $s['aufrufe']];
        }
        $jeMonat = [];
        for ($i = 5; $i >= 0; $i--) {
            $beginn = $monatsErster->modify('-' . $i . ' months');
            $s = self::summe($beginn->getTimestamp(), $beginn->modify('+1 month')->getTimestamp());
            $jeMonat[] = ['monat' => $beginn->format('Y-m'), 'usd' => self::usd($s['mikro']), 'aufrufe' => $s['aufrufe']];
        }

        $gruppe = static function (string $sql) use ($db, $monatsbeginn): array {
            $stmt = $db->prepare($sql);
            $stmt->execute([$monatsbeginn]);
            $liste = [];
            foreach ($stmt as $zeile) {
                $liste[] = ['name' => (string) $zeile['name'], 'usd' => self::usd((int) $zeile['mikro']), 'aufrufe' => (int) $zeile['aufrufe']];
            }
            return $liste;
        };

        $monat = self::summe($monatsbeginn);
        $stmt = $db->prepare('SELECT COUNT(DISTINCT datei_id) AS dateien, COUNT(DISTINCT auftrag_id) AS auftraege FROM sb_verbrauch WHERE zeit >= ? AND datei_id IS NOT NULL');
        $stmt->execute([$monatsbeginn]);
        $bezug = $stmt->fetch() ?: ['dateien' => 0, 'auftraege' => 0];

        // Der E-Mail-Assistent im selben Monat – nur zur Einordnung, gerechnet wird hier getrennt.
        $stmt = $db->prepare('SELECT COALESCE(SUM(kosten_mikro_usd), 0) FROM verbrauch WHERE zeit >= ?');
        $stmt->execute([$monatsbeginn]);
        $email = (int) $stmt->fetchColumn();

        return [
            'stand'                 => self::stand(),
            'je_tag'                => $jeTag,
            'je_monat'              => $jeMonat,
            'je_zweck'              => $gruppe('SELECT zweck AS name, COALESCE(SUM(kosten_mikro_usd), 0) AS mikro, COUNT(*) AS aufrufe FROM sb_verbrauch WHERE zeit >= ? GROUP BY zweck ORDER BY mikro DESC'),
            'je_modell'             => $gruppe('SELECT modell AS name, COALESCE(SUM(kosten_mikro_usd), 0) AS mikro, COUNT(*) AS aufrufe FROM sb_verbrauch WHERE zeit >= ? GROUP BY modell ORDER BY mikro DESC'),
            'dateien_monat'         => (int) $bezug['dateien'],
            'auftraege_monat'       => (int) $bezug['auftraege'],
            'kosten_je_datei_usd'   => (int) $bezug['dateien'] > 0 ? self::usd(intdiv($monat['mikro'], (int) $bezug['dateien'])) : 0.0,
            'kosten_je_auftrag_usd' => (int) $bezug['auftraege'] > 0 ? self::usd(intdiv($monat['mikro'], (int) $bezug['auftraege'])) : 0.0,
            'email_assistent_monat_usd' => self::usd($email),
            'preise_stand'          => Budget::PREISE['stand'],
        ];
    }

    /** Kosten eines Auftrags (alle Aufrufe zu seinen Dateien). */
    public static function fuerAuftrag(int $auftragId): array
    {
        $stmt = Ablage::db()->prepare('SELECT COALESCE(SUM(kosten_mikro_usd), 0) AS mikro, COUNT(*) AS aufrufe FROM sb_verbrauch WHERE auftrag_id = ?');
        $stmt->execute([$auftragId]);
        $zeile = $stmt->fetch() ?: [];
        return ['usd' => self::usd((int) ($zeile['mikro'] ?? 0)), 'aufrufe' => (int) ($zeile['aufrufe'] ?? 0)];
    }

    /** @return array{mikro:int,aufrufe:int} */
    private static function summe(int $von, int $bis = PHP_INT_MAX): array
    {
        $stmt = Ablage::db()->prepare('SELECT COALESCE(SUM(kosten_mikro_usd), 0) AS mikro, COUNT(*) AS aufrufe FROM sb_verbrauch WHERE zeit >= ? AND zeit < ?');
        $stmt->execute([$von, $bis]);
        $zeile = $stmt->fetch() ?: [];
        return ['mikro' => (int) ($zeile['mikro'] ?? 0), 'aufrufe' => (int) ($zeile['aufrufe'] ?? 0)];
    }

    /**
     * @param array<string,mixed> $zeile
     * @return list<mixed>
     */
    private static function werte(array $zeile): array
    {
        if (isset($zeile['usage']) && is_array($zeile['usage'])) {
            $zeile += $zeile['usage'];
        }
        $zeile += ['http_status' => $zeile['http'] ?? 0, 'stop_reason' => $zeile['stop'] ?? ''];
        if (trim((string) ($zeile['fehler'] ?? '')) === '') {
            $zeile['fehler'] = $zeile['fehler_art'] ?? '';
        }
        $zahl = static fn (string $feld): int => is_numeric($zeile[$feld] ?? null) ? max(0, (int) $zeile[$feld]) : 0;
        $modell = mb_substr((string) ($zeile['modell'] ?? ''), 0, 80);
        $kosten = (array_key_exists('kosten_mikro_usd', $zeile) && is_numeric($zeile['kosten_mikro_usd']))
            ? max(0, (int) $zeile['kosten_mikro_usd'])
            : Budget::kostenMikroUsd($modell, $zeile);
        $fehler = preg_replace('/sk-ant-[A-Za-z0-9_-]+/', '[Schlüssel]', (string) ($zeile['fehler'] ?? '')) ?? '';
        return [
            $zahl('zeit') > 0 ? $zahl('zeit') : Umgebung::jetzt(),
            mb_substr((string) ($zeile['zweck'] ?? 'auswertung'), 0, 20) ?: 'auswertung',
            $modell,
            $zahl('auftrag_id') > 0 ? $zahl('auftrag_id') : null,
            $zahl('datei_id') > 0 ? $zahl('datei_id') : null,
            mb_substr((string) ($zeile['request_id'] ?? ''), 0, 120),
            $zahl('input_tokens'), $zahl('cache_schreiben_5m'), $zahl('cache_schreiben_1h'), $zahl('cache_lesen'),
            $zahl('output_tokens'), $zahl('denk_tokens'),
            $kosten,
            empty($zeile['geschaetzt']) ? 0 : 1,
            mb_substr((string) ($zeile['stop_reason'] ?? ''), 0, 40),
            $zahl('http_status'), $zahl('dauer_ms'),
            mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $fehler) ?? ''), 0, 300),
        ];
    }

    private static function mikro(float $usd): int
    {
        return (int) round($usd * 1000000);
    }

    private static function usd(int $mikro): float
    {
        return round($mikro / 1000000, 6);
    }
}
