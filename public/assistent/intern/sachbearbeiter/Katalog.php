<?php
/**
 * KI-Sachbearbeiter – Katalog: welche Dokumentarten es gibt und welche Angaben aus welcher
 * Dokumentart gelesen werden dürfen.
 *
 * Das ist das versionierte Extraktionsschema. Alles Weitere leitet sich daraus ab: das
 * JSON-Schema für Claude (Schema.php), die Prüfung der Antwort auf dem Server, die Formatregeln
 * je Feld (Pruefung.php) und die Beschriftungen im Admin-Bereich. Eine Angabe, die hier nicht bei
 * ihrer Dokumentart steht, wird nie gespeichert – auch wenn das Modell sie liefert.
 *
 * SICHERHEITSCODES stehen bewusst nicht als Feld im Katalog: Gespeichert wird nur, ob der Code
 * freigelegt und sichtbar ist (sicherheitscode_sichtbar: ja/nein/unklar), nie sein Wert. Den Wert
 * liest ein Mitarbeiter bei Bedarf selbst vom Originaldokument ab.
 *
 * AUSWEISE, PÄSSE und MELDEBESCHEINIGUNGEN werden nur erkannt (ki = nur_erkennen) – ausgelesen
 * werden sie nicht. Die Prüfung macht ein Mitarbeiter am Original.
 *
 * Ändert sich hier etwas an Arten oder Feldern: SCHEMA_VERSION hochzählen. Bereits ausgewertete
 * Dateien behalten ihre Version; die Wiederverwendung eines Ergebnisses (gleicher Datei-Hash)
 * gilt nur innerhalb derselben Version.
 */

declare(strict_types=1);

namespace KZP\Assistent\Sachbearbeiter;

final class Katalog
{
    public const SCHEMA_VERSION = '2026-12-02.2';

    /**
     * Dokumentarten. ki: „voll“ = Angaben werden ausgelesen, „nur_erkennen“ = nur die Art wird
     * festgehalten. felder: was aus dieser Art gelesen werden darf (Schlüssel aus FELDER).
     */
    public const ARTEN = [
        'zb1' => [
            'name' => 'Zulassungsbescheinigung Teil I (Fahrzeugschein)', 'kurz' => 'ZB Teil I', 'ki' => 'voll',
            'felder' => ['kennzeichen', 'fin', 'erstzulassung', 'hersteller', 'handelsbezeichnung', 'fahrzeugklasse',
                'hsn', 'tsn', 'halter_name', 'halter_vorname', 'halter_anschrift', 'dokumentnummer', 'zb2_nummer', 'naechste_hu',
                'ausser_betrieb_seit', 'sicherheitscode_sichtbar'],
        ],
        'zb2' => [
            'name' => 'Zulassungsbescheinigung Teil II (Fahrzeugbrief)', 'kurz' => 'ZB Teil II', 'ki' => 'voll',
            'felder' => ['dokumentnummer', 'fin', 'kennzeichen', 'erstzulassung', 'hersteller', 'handelsbezeichnung',
                'hsn', 'tsn', 'halter_name', 'halter_vorname', 'halter_anschrift', 'sicherheitscode_sichtbar'],
        ],
        'coc' => [
            'name' => 'EG-Übereinstimmungsbescheinigung (CoC)', 'kurz' => 'CoC-Papier', 'ki' => 'voll',
            'felder' => ['fin', 'hersteller', 'handelsbezeichnung', 'fahrzeugklasse'],
        ],
        'evb' => [
            'name' => 'eVB-Nachweis (Versicherungsbestätigung)', 'kurz' => 'eVB', 'ki' => 'voll',
            'felder' => ['evb_nummer', 'versicherer', 'versicherungsnehmer', 'kennzeichen', 'fin'],
        ],
        'sepa' => [
            'name' => 'SEPA-Lastschriftmandat für die Kfz-Steuer', 'kurz' => 'SEPA-Mandat', 'ki' => 'voll',
            'felder' => ['iban', 'bic', 'kontoinhaber', 'halter_name', 'kennzeichen', 'unterschrift_vorhanden', 'datum'],
        ],
        'vollmacht' => [
            'name' => 'Zulassungsvollmacht', 'kurz' => 'Vollmacht', 'ki' => 'voll',
            'felder' => ['vollmachtgeber', 'geburtsdatum', 'bevollmaechtigter', 'fin', 'kennzeichen',
                'unterschrift_vorhanden', 'datum'],
        ],
        'hu' => [
            'name' => 'Nachweis der Hauptuntersuchung (HU-Bericht)', 'kurz' => 'HU-Nachweis', 'ki' => 'voll',
            'felder' => ['fin', 'kennzeichen', 'hu_datum', 'naechste_hu', 'hu_ergebnis'],
        ],
        'kaufvertrag' => [
            'name' => 'Kaufvertrag oder Übergabeprotokoll', 'kurz' => 'Kaufvertrag', 'ki' => 'voll',
            'felder' => ['fin', 'kennzeichen', 'kaeufer', 'verkaeufer', 'kaufdatum', 'unterschrift_vorhanden'],
        ],
        'ausweis' => [
            'name' => 'Ausweisdokument (Personalausweis, Reisepass, Aufenthaltstitel)', 'kurz' => 'Ausweis',
            'ki' => 'nur_erkennen', 'felder' => [],
        ],
        'meldebescheinigung' => [
            'name' => 'Meldebescheinigung', 'kurz' => 'Meldebescheinigung', 'ki' => 'nur_erkennen', 'felder' => [],
        ],
        'gewerbe' => [
            'name' => 'Gewerbeanmeldung oder Handelsregisterauszug', 'kurz' => 'Gewerbenachweis', 'ki' => 'voll',
            'felder' => ['firma', 'registernummer'],
        ],
        'kennzeichen_foto' => [
            'name' => 'Foto der Kennzeichenschilder', 'kurz' => 'Kennzeichen-Foto', 'ki' => 'voll',
            'felder' => ['kennzeichen', 'sicherheitscode_sichtbar'],
        ],
        'verwertungsnachweis' => [
            'name' => 'Verwertungsnachweis', 'kurz' => 'Verwertungsnachweis', 'ki' => 'voll',
            'felder' => ['fin', 'kennzeichen', 'datum'],
        ],
        'sonstiges' => [
            'name' => 'Anderes Dokument', 'kurz' => 'Sonstiges', 'ki' => 'nur_erkennen', 'felder' => [],
        ],
        'unklar' => [
            'name' => 'Nicht eindeutig erkannt', 'kurz' => 'Unklar', 'ki' => 'nur_erkennen', 'felder' => [],
        ],
    ];

    /**
     * Angaben. typ steuert die Formatprüfung (Pruefung::format). kritisch = muss ein Mitarbeiter
     * bestätigen, bevor die Vorprüfung abgeschlossen werden kann. abgleich = diese Angabe wird
     * über alle Dokumente eines Auftrags verglichen.
     */
    public const FELDER = [
        'fin'                      => ['name' => 'Fahrzeug-Identifizierungsnummer (FIN)', 'typ' => 'fin', 'kritisch' => true, 'abgleich' => true],
        'kennzeichen'              => ['name' => 'Kennzeichen', 'typ' => 'kennzeichen', 'kritisch' => true, 'abgleich' => true],
        'dokumentnummer'           => ['name' => 'Nummer des Dokuments', 'typ' => 'dokumentnummer', 'kritisch' => true, 'abgleich' => false],
        'zb2_nummer'               => ['name' => 'Nummer der Zulassungsbescheinigung Teil II (laut Teil I)', 'typ' => 'zb2nummer', 'kritisch' => false, 'abgleich' => true],
        'erstzulassung'            => ['name' => 'Datum der Erstzulassung', 'typ' => 'datum', 'kritisch' => false, 'abgleich' => true],
        'hersteller'               => ['name' => 'Hersteller', 'typ' => 'text', 'kritisch' => false, 'abgleich' => false],
        'handelsbezeichnung'       => ['name' => 'Handelsbezeichnung', 'typ' => 'text', 'kritisch' => false, 'abgleich' => false],
        'fahrzeugklasse'           => ['name' => 'Fahrzeugklasse', 'typ' => 'text', 'kritisch' => false, 'abgleich' => false],
        'hsn'                      => ['name' => 'HSN (Herstellerschlüsselnummer)', 'typ' => 'hsn', 'kritisch' => false, 'abgleich' => true],
        'tsn'                      => ['name' => 'TSN (Typschlüsselnummer)', 'typ' => 'tsn', 'kritisch' => false, 'abgleich' => true],
        'halter_name'              => ['name' => 'Halter: Name oder Firma', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'halter_vorname'           => ['name' => 'Halter: Vorname', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'halter_anschrift'         => ['name' => 'Halter: Anschrift', 'typ' => 'text', 'kritisch' => false, 'abgleich' => false],
        'naechste_hu'              => ['name' => 'Nächste Hauptuntersuchung', 'typ' => 'monat', 'kritisch' => false, 'abgleich' => false],
        'ausser_betrieb_seit'      => ['name' => 'Außer Betrieb gesetzt am', 'typ' => 'datum', 'kritisch' => false, 'abgleich' => false],
        'sicherheitscode_sichtbar' => ['name' => 'Sicherheitscode freigelegt und sichtbar', 'typ' => 'janein', 'kritisch' => false, 'abgleich' => false],
        'evb_nummer'               => ['name' => 'eVB-Nummer', 'typ' => 'evb', 'kritisch' => true, 'abgleich' => true],
        'versicherer'              => ['name' => 'Versicherer', 'typ' => 'text', 'kritisch' => false, 'abgleich' => false],
        'versicherungsnehmer'      => ['name' => 'Versicherungsnehmer', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'iban'                     => ['name' => 'IBAN', 'typ' => 'iban', 'kritisch' => true, 'abgleich' => true],
        'bic'                      => ['name' => 'BIC', 'typ' => 'bic', 'kritisch' => false, 'abgleich' => false],
        'kontoinhaber'             => ['name' => 'Kontoinhaber', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'unterschrift_vorhanden'   => ['name' => 'Unterschrift vorhanden', 'typ' => 'janein', 'kritisch' => false, 'abgleich' => false],
        'datum'                    => ['name' => 'Datum des Dokuments', 'typ' => 'datum', 'kritisch' => false, 'abgleich' => false],
        'vollmachtgeber'           => ['name' => 'Vollmachtgeber', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'geburtsdatum'             => ['name' => 'Geburtsdatum', 'typ' => 'datum', 'kritisch' => false, 'abgleich' => false],
        'bevollmaechtigter'        => ['name' => 'Bevollmächtigter', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'hu_datum'                 => ['name' => 'Datum der Hauptuntersuchung', 'typ' => 'datum', 'kritisch' => false, 'abgleich' => false],
        'hu_ergebnis'              => ['name' => 'Ergebnis der Hauptuntersuchung', 'typ' => 'text', 'kritisch' => false, 'abgleich' => false],
        'kaeufer'                  => ['name' => 'Käufer', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'verkaeufer'               => ['name' => 'Verkäufer', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'kaufdatum'                => ['name' => 'Kaufdatum', 'typ' => 'datum', 'kritisch' => false, 'abgleich' => false],
        'firma'                    => ['name' => 'Firmenname', 'typ' => 'name', 'kritisch' => false, 'abgleich' => false],
        'registernummer'           => ['name' => 'Registernummer', 'typ' => 'text', 'kritisch' => false, 'abgleich' => false],
    ];

    /**
     * Abweichende Formatregel je Dokumentart: Die Nummer der Zulassungsbescheinigung Teil II hat
     * acht Zeichen, die der Teil I ist aus Kürzel, Tag des Jahres und laufender Nummer zusammengesetzt
     * (KBA-Leitfaden zur Ausfüllung der Zulassungsbescheinigungen, Stand Juli 2026).
     */
    private const TYP_JE_ART = [
        'zb1' => ['dokumentnummer' => 'zb1nummer'],
        'zb2' => ['dokumentnummer' => 'zb2nummer'],
    ];

    /** Wo eine Angabe auf dem Dokument steht – Hilfe für das Modell und für den Mitarbeiter. */
    public const FUNDSTELLEN = [
        'zb1' => [
            'dokumentnummer' => 'Nummer der Bescheinigung, z. B. N-S-0-244/23-00001',
            'zb2_nummer' => 'Feld (16)',
            'ausser_betrieb_seit' => 'Vermerk der Außerbetriebsetzung',
            'kennzeichen' => 'Feld A', 'erstzulassung' => 'Feld B', 'halter_name' => 'Feld C.1.1',
            'halter_vorname' => 'Feld C.1.2', 'halter_anschrift' => 'Feld C.1.3', 'hersteller' => 'Feld D.1',
            'handelsbezeichnung' => 'Feld D.3', 'fin' => 'Feld E', 'fahrzeugklasse' => 'Feld J',
            'hsn' => 'Feld 2.1', 'tsn' => 'Feld 2.2 (erste drei Zeichen)',
        ],
        'zb2' => [
            'dokumentnummer' => 'aufgedruckte Nummer, acht Zeichen',
            'kennzeichen' => 'Feld A', 'erstzulassung' => 'Feld B', 'halter_name' => 'Feld C.3.1',
            'halter_vorname' => 'Feld C.3.2', 'halter_anschrift' => 'Feld C.3.3', 'hersteller' => 'Feld D.1',
            'handelsbezeichnung' => 'Feld D.3', 'fin' => 'Feld E', 'hsn' => 'Feld 2.1',
            'tsn' => 'Feld 2.2 (erste drei Zeichen)',
        ],
    ];

    /** @return list<string> */
    public static function arten(): array
    {
        return array_keys(self::ARTEN);
    }

    public static function artBekannt(string $art): bool
    {
        return isset(self::ARTEN[$art]);
    }

    public static function artName(string $art, bool $kurz = false): string
    {
        $eintrag = self::ARTEN[$art] ?? self::ARTEN['unklar'];
        return $kurz ? $eintrag['kurz'] : $eintrag['name'];
    }

    /** true, wenn aus dieser Dokumentart Angaben gelesen werden (nicht nur die Art). */
    public static function wirdAusgelesen(string $art): bool
    {
        return (self::ARTEN[$art]['ki'] ?? 'nur_erkennen') === 'voll';
    }

    /** @return list<string> Feldschlüssel, die bei dieser Dokumentart erlaubt sind */
    public static function felderVon(string $art): array
    {
        return self::ARTEN[$art]['felder'] ?? [];
    }

    public static function feldErlaubt(string $art, string $feld): bool
    {
        return in_array($feld, self::felderVon($art), true);
    }

    public static function feldName(string $feld): string
    {
        return self::FELDER[$feld]['name'] ?? $feld;
    }

    /** Formatregel einer Angabe; mit Dokumentart, wo sie davon abhängt (Nummer des Dokuments). */
    public static function feldTyp(string $feld, string $art = ''): string
    {
        return self::TYP_JE_ART[$art][$feld] ?? (self::FELDER[$feld]['typ'] ?? 'text');
    }

    public static function feldKritisch(string $feld): bool
    {
        return (bool) (self::FELDER[$feld]['kritisch'] ?? false);
    }

    /** Übliche Stelle der Angabe auf dem Dokument (leer, wenn es keine feste Stelle gibt). */
    public static function fundstelle(string $art, string $feld): string
    {
        return self::FUNDSTELLEN[$art][$feld] ?? '';
    }
}
