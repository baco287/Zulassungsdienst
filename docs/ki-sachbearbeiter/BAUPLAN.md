# Bauplan: KI-Sachbearbeiter (Version 1)

Stand 02.12.2026. Beschreibt, wie der KI-Sachbearbeiter aufgebaut ist und worauf sich seine
Bausteine verlassen. Betrieb in einfachen Worten: `BETRIEB.md`. Nachweise zur Anforderungsmatrix:
`ANFORDERUNGEN.md`.

## 1. Auftrag und Grenzen

Der KI-Sachbearbeiter prüft die Unterlagen eines Zulassungsauftrags vor: Er erkennt, welche
Dokumente hochgeladen wurden, liest Fahrzeug- und Auftragsdaten ab, stellt fest, was fehlt oder sich
widerspricht, und legt das als Bearbeitungsakte in den Admin-Bereich. **Die KI liest, Regeln
bewerten, ein Mensch entscheidet.**

Grundsätze, an denen jede Entscheidung gemessen wird:

1. **Vorprüfung, keine Behörde.** Nichts hier bestätigt eine Zulassung, löst eine Zahlung aus oder
   erklärt ein Dokument für gültig. „Formal plausibel“ heißt nie „gültig“.
2. **Die KI liest nur ab.** Ob etwas fehlt, widerspricht oder genügt, rechnen feste Regeln
   (`Matrix`, `Pruefung`, `Akte`). Das Modell kennt weder den Auftrag noch die Regeln.
3. **Nichts wird erraten.** Ein Zeichen, das nicht sicher lesbar ist, macht die Angabe „unsicher“.
   Formatprüfungen berichtigen nie stillschweigend (ein „O“ in einer FIN bleibt stehen).
4. **Kernangaben bestätigt ein Mensch.** FIN, Kennzeichen, eVB-Nummer, IBAN und Dokumentnummer
   gelten erst als geprüft, wenn ein Mitarbeiter sie am Original bestätigt oder berichtigt hat.
   Ohne das, bei offenem Widerspruch oder fehlender Pflichtunterlage lässt sich die Vorprüfung nicht
   abschließen.
5. **Datensparsam.** Ausweise werden nie ausgelesen und – soweit technisch möglich – gar nicht in
   lesbarer Größe an die KI gegeben (Vorfilter). Sicherheitscodes werden nie abgeschrieben.
   An die KI geht nur das Bild selbst, keine Angabe aus dem Auftrag.
6. **Sparsam.** Regeln ohne KI, wo es geht; günstiges Modell; gleiche Datei wird nie zweimal
   bezahlt; eigenes Tages- und Monatslimit; jede Antwort wird gebucht.
7. **Der Auftrag des Kunden bleibt unberührt.** Bestellformular, E-Mail-Zustellung und Website
   arbeiten wie bisher. Fällt der KI-Sachbearbeiter aus, merkt der Kunde nichts.
8. **Auslieferungszustand: aus.** Weder die Annahme echter Aufträge noch die KI-Auswertung läuft,
   bevor sie im Admin-Bereich ausdrücklich eingeschaltet wird.
9. **Öffentliches Repository.** Keine Zugangsdaten, keine echten Kundendaten, keine echten
   Dokumente in Code, Tests oder Doku. Testdokumente sind gezeichnet (`Testdaten.php`).

## 2. Ausgangslage (Analyse vom 02.12.2026)

- Die Website ist ein statischer Next.js-Export auf einem all-inkl-Webspace; dort läuft PHP 8.5,
  aber kein Dauerprozess und keine Datenbank im üblichen Sinn.
- **Es gibt keine Auftragsdatenbank.** Ein Auftrag ist eine E-Mail an das Auftragspostfach:
  `public/api/auftrag.php` nimmt das Formular (`components/AuftragForm.tsx`,
  `components/UnterlagenForm.tsx`, `components/DocumentUpload.tsx`) entgegen, prüft die Uploads
  (JPG, PNG, HEIC, WEBP, PDF; 12 Dateien, 10 MB je Datei, 25 MB gesamt) und stellt alles per SMTP
  zu. Dateien wurden bisher bewusst nicht auf dem Webspace gespeichert.
- Vorhanden ist der **KI-Assistent für E-Mail** (`public/assistent/`, `docs/ki-assistent/`): Login
  (derselbe wie `/analytics/`), SQLite außerhalb des Web-Ordners, Claude über das offizielle
  PHP-SDK, Kostenbuchung, Admin-Oberfläche, Zeitauftrag über GitHub Actions (geplant alle fünf
  Minuten; GitHub startet ihn tatsächlich nur einige Male am Tag – siehe 5.4).
  Dort gilt: Anhänge gehen nie an die KI; Formular-Mails bekommen keinen Entwurf.
- Der KI-Sachbearbeiter baut auf diesem Rahmen auf (Login, Datenordner, Claude-Schnittstelle,
  Preise, Stil) und ändert an ihm nur zwei Stellen: `Claude::rufeMitInhalt()` (Bild oder PDF statt
  Text) und `Kern::manifestStimmt()` (jetzt öffentlich).

## 3. Datenfluss

```
Kunde ── Formular ──▶ api/auftrag.php ──▶ E-Mail ans Postfach            (wie bisher, unverändert)
                            │
                            │ nur wenn „Annahme“ eingeschaltet, erst NACH der Zustellung
                            ▼
                  Annahme::uebernimm()  ──▶ <Datenordner>/sachbearbeiter/eingang/<zeit>-<zufall>/
                  (verschlüsselt, keine Datenbank, keine KI)        auftrag.bin, 01.bin, 02.bin …

Zeitauftrag (alle 5 min) / „Jetzt prüfen“ ──▶ sachbearbeiter/lauf.php ──▶ Lauf::starte()
   1. Ablage::sortiereEin()   Eingang → sb_auftrag, sb_eingang, sb_datei; Dateien nach akten/<Auftrag>/
   2. je wartender Datei (Lauf::verarbeite)
        a) Bild::arbeitsbild()        JPEG, aufrecht, lange Kante ≤ 2000 px  (PDF: Seiten zählen)
        b) gleiche Datei schon gelesen? (SHA-256 + Schema- und Prompt-Stand) → Ergebnis übernehmen
        c) Leser::vorfilter()         Kleinbild 256 px → „Ausweis?“  ── ja ─▶ Stand „manuell: ausweis“
        d) Leser::auswertung()        Bild/PDF + fester Prompt → strukturierte Antwort (JSON-Schema)
           ggf. einmal Nachlesen mit dem stärkeren Modell (unsichere Kernangabe)
        e) Schema::pruefeAuswertung() gegen den Katalog; Pruefung::format() je Angabe
           → sb_dokument, sb_feld   (getrennt vom Original)
   3. Akte::bewerte()         Unterlagen nach Matrix, Abgleich, Widersprüche, Lage
   4. Ablage::raeumeAuf()     Löschfristen

Mitarbeiter ──▶ /assistent/sachbearbeiter/ (Login)
   daten.php     Listen, Akte, Kosten, Selbsttest
   dokument.php  Arbeitsbild bzw. Original aus dem Tresor (jeder Abruf wird vermerkt)
   aktion.php    bestätigen, berichtigen, Dokumentart, Widerspruch klären, abschließen, löschen …
                 → jede Änderung in sb_protokoll (alt/neu, wer, wann)
```

## 4. Verzeichnisse

```
public/assistent/sachbearbeiter/      Admin-Bereich und Endpunkte (kommt ins Webroot)
  index.php  oberflaeche.html  sachbearbeiter.js  sachbearbeiter.css
  daten.php  aktion.php  dokument.php  lauf.php  .htaccess
public/assistent/intern/sachbearbeiter/   Klassen (über intern/.htaccess komplett gesperrt)
  start.php       lädt den Assistenten und danach diese Klassen
  Katalog.php     Dokumentarten und Felder – das versionierte Extraktionsschema
  Pruefung.php    Formatregeln und Vergleiche ohne KI
  Schema.php      JSON-Schema für Claude und Prüfung jeder Antwort
  Prompt.php      feste Anweisungstexte (Vorfilter, Auswertung)
  Leser.php       die beiden Claude-Aufrufe samt Limitprüfung und Buchung
  Bild.php        Arbeitsbild und Kleinbild
  Tresor.php      verschlüsselte Ablage der Dokumente
  Annahme.php     Übernahme aus dem Formular in den Eingangsordner
  Ablage.php      Tabellen sb_*, Einsortieren, Löschen, Löschfristen
  Kosten.php      Limits und Verbrauch
  Matrix.php      Anforderungsmatrix anwenden
  anforderungen.json   die Matrix selbst (mit Quelle je Regel)
  Akte.php        Bewertung und Anzeige eines Auftrags
  Lauf.php        Verarbeitungslauf (Warteschlange)
  Verwaltung.php  Auskünfte und Aktionen des Admin-Bereichs
  Testdaten.php   gezeichnete Musterdokumente; schrift/ (Lexend, SIL OFL)
tests/sachbearbeiter/                 regeln-test.php (kostenlos), modell-test.php (echte Aufrufe),
                                      vorschau-fuellen.php (lokale Vorschau ohne Kosten)
docs/ki-sachbearbeiter/               BAUPLAN.md, BETRIEB.md, ANFORDERUNGEN.md
```

Daten liegen **außerhalb des Web-Ordners** im Datenordner des Assistenten:
`<Kontowurzel>/assistent-daten/assistent.sqlite` (Tabellen `sb_*`) und
`<Kontowurzel>/assistent-daten/sachbearbeiter/` (`eingang/`, `akten/<Auftrag>/<Datei>.bin`,
`akten/<Auftrag>/<Datei>.bild.bin`, Schalterdatei `ANNAHME_AN`, ggf. `schluessel.key`).
Lokal lenkt `KZP_ASSISTENT_DIR` um.

## 5. Bausteine

### 5.1 Katalog (Extraktionsschema)

`Katalog::SCHEMA_VERSION`. 15 Dokumentarten: `zb1`, `zb2`, `coc`, `evb`, `sepa`, `vollmacht`, `hu`,
`kaufvertrag`, `ausweis`, `meldebescheinigung`, `gewerbe`, `kennzeichen_foto`,
`verwertungsnachweis`, `sonstiges`, `unklar`. Je Art steht fest, welche Felder gelesen werden
dürfen. `ausweis`, `meldebescheinigung`, `sonstiges`, `unklar` werden nur erkannt (`ki =
nur_erkennen`, keine Felder). Für den Wert eines Sicherheitscodes gibt es kein Feld – nur
`sicherheitscode_sichtbar` (ja/nein/unklar).

Kernangaben (`kritisch`): `fin`, `kennzeichen`, `dokumentnummer`, `evb_nummer`, `iban`.

### 5.2 Formatregeln (`Pruefung::format`)

| Typ | Regel | Grundlage |
|---|---|---|
| `fin` | 17 Zeichen A–Z/0–9 ohne I, O, Q; letzte vier Stellen Ziffern | § 59 Abs. 2 StVZO, DIN ISO 3779 |
| `kennzeichen` | 1–3 Buchstaben, 1–2 Buchstaben, 1–4 Ziffern ohne führende Null, optional E/H, höchstens 8 Zeichen | § 9 FZV, Anlagen 1 und 4 FZV |
| `evb` | 7 Zeichen A–Z/0–9 | Behördenseiten; eVB-Verfahren von KBA und GDV |
| `iban` | Aufbau und Prüfziffer (Rest 1 bei Teilung durch 97, Prüfziffern nur 02–98), DE: 22 Zeichen | ISO 13616 |
| `zb2nummer` | 8 Zeichen A–Z/0–9 | KBA-Leitfaden zur Ausfüllung der Zulassungsbescheinigungen |
| `zb1nummer` | `N-S-0-244/23-00001` | KBA-Leitfaden |
| `hsn` / `tsn` | 4 Ziffern / 3 Zeichen (erste drei von Feld 2.2) | KBA-Leitfaden |
| `datum` / `monat` | TT.MM.JJJJ / MM/JJJJ, echtes Kalenderdatum; ein zweistelliges Jahr wird ausgeschrieben, gilt aber nie als plausibel | – |
| `janein` | ja / nein / unklar | – |

Unplausibel heißt: Der Wert bleibt, wie er gelesen wurde, und gilt als „unsicher“ mit Hinweis.
Nichts wird „passend gemacht“: Großgeschrieben werden nur a–z und ä, ö, ü; Ziffern aus anderen
Schriften, „ß“ oder Ligaturen machen eine Angabe unplausibel, statt umgedeutet zu werden.

### 5.3 Claude-Aufrufe (`Leser`, `Schema`, `Prompt`)

- Über `Claude::rufeMitInhalt()` (offizielles PHP-SDK, `outputConfig.format` = JSON-Schema).
  Ein Bildblock (JPEG, Base64) oder ein PDF-Dokumentblock plus eine feste Textzeile. Keine
  Werkzeuge, kein Verlauf, keine Auftragsdaten.
- **Vorfilter:** Claude Haiku 5.5, Kleinbild 256 px, Antwort `ausweis | kein_ausweis |
  nicht_erkennbar`, höchstens 100 Ausgabe-Tokens. Fällt er aus, geht das Bild nicht weiter.
  PDFs haben keinen Vorfilter (sie lassen sich auf dem Webspace nicht rendern). Ob PDFs überhaupt
  an die KI gehen, ist deshalb eine eigene Einstellung (`sb_pdf_ki`, **ausgeliefert: aus**): aus =
  jede PDF geht in die Prüfung von Hand (`pdf_aus`); an = die PDF geht ganz an die KI, und enthält
  sie einen Ausweis, meldet die Auswertung nur die Art.
- **PDF-Seitenzahl** (`Leser::pdfSeiten`): gezählt werden die Seitenobjekte im Klartext und in
  komprimierten Objektströmen; sonst gilt `/Count`. Lässt sich die Zahl nicht bestimmen, geht die
  Datei nicht an die KI (`pdf_unklar`) – es wird nie „eine Seite“ angenommen. Über 12 Seiten oder
  8 MB: `pdf_zu_lang`.
- **Auswertung:** Standard Claude Haiku 5.5, niedriger Aufwand, ohne „Nachdenken“; höchstens 4000
  Ausgabe-Tokens. Antwortform: `dokumente[]` mit `art`, `seiten`, `erkennung`, `bildqualitaet`,
  `vollstaendig`, `felder[]` (`name`, `wert`, `lesbarkeit`, `fundstelle`), `auffaelligkeiten[]`,
  dazu `anweisungsversuch`. Dokumentart, Feldnamen, Lesbarkeit und Auffälligkeiten sind feste
  Auswahllisten; freier Text ist nur der Feldwert. Die Fundstelle darf nur aus Ortswörtern, den
  Namen der Angaben und kurzen Feldkennungen bestehen (`Schema::fundstelle`).
- **Nachlesen:** Meldet die Auswertung eine Kernangabe als unsicher oder die Dokumentart als
  unsicher (und ist das Bild nicht ohnehin unleserlich), liest Claude Sonnet 5.5 die Datei einmal
  neu; sein Ergebnis ersetzt das erste. Abschaltbar (`sb_nachlesen`). Hat eines der beiden Modelle
  Text bemerkt, der sich an die KI richtet, bleibt der Vermerk stehen.
- **Serverseitige Prüfung** (`Schema::pruefeAuswertung`): unbekannte Art → `unklar`; Feld, das der
  Katalog bei dieser Art nicht vorsieht → verworfen; Angaben zu Ausweisen → verworfen; Format nicht
  plausibel → „unsicher“; dieselbe Angabe zweimal verschieden → „unsicher“.
- **Kein Nebenweg für Sicherheitscodes:** Von einer Ja/Nein-Angabe bleibt nur ja, nein oder unklar –
  auch als „Wert der KI“. Eine Fundstelle mit irgendeinem unbekannten Wort oder Kürzel wird ganz
  verworfen (angezeigt wird dann die übliche Stelle aus dem Katalog).
- **Wiederholte Versuche:** Sendet die Bibliothek einen Aufruf mehrfach und bleibt ein Versuch ohne
  Antwort, wird er mit dem Höchstpreis geschätzt gebucht – auch wenn ein späterer Versuch klappt.
- **Schutz vor Anweisungen im Dokument:** Der Prompt erklärt allen Dokumentinhalt zu Daten; das
  Schema lässt keinen freien Text zu; das Modell hat keine Werkzeuge; der Server verwirft, was nicht
  im Katalog steht; die Bewertung macht nicht das Modell. Meldet das Modell einen solchen Text,
  steht die Datei unter „bitte klären“, und die Vorprüfung lässt sich erst abschließen, wenn jedes
  Dokument dieser Datei von Hand bestätigt ist.

Gemessen am 02.12.2026 mit zwölf künstlichen Dokumenten (`modell-test.php`, Claude Haiku 5.5):
12 von 12 Fällen bestanden, 0,0139 USD für 24 Aufrufe (rund 0,12 Cent je Dokument, 3–6 Sekunden).
Anweisungstext und Schema machen rund 5.700 Eingabe-Tokens aus, ein Bild 2.200 bis 3.900. Werden in
einem Lauf mehrere Dateien ausgewertet, wird der Anweisungstext fünf Minuten zwischengespeichert
(`Leser::$cache`); der zweite Aufruf zahlt dafür nur noch ein Zehntel – gemessen sinken die Kosten
je weiterer Datei damit auf rund die Hälfte.

### 5.4 Warteschlange und Zustände (`Lauf`, `Ablage`)

Jede Datei (`sb_datei.status`) ist ein Verarbeitungsauftrag:

| Stand | Bedeutung |
|---|---|
| `wartet` | noch zu verarbeiten; `status_grund` nennt ggf. warum nicht (`pausiert`, `limit_tag`, `limit_monat`, `sperre`, `kein_schluessel`, `bibliotheken`, `erneut`) |
| `fertig` | ausgewertet (`duplikat_von` > 0: Ergebnis einer identischen Datei übernommen) |
| `manuell` | geht nicht (mehr) an die KI: `ausweis`, `heic`, `nicht_lesbar`, `zu_gross`, `pdf_aus`, `pdf_unklar`, `pdf_zu_lang`, `pdf_geschuetzt`, `ki_abgelehnt`, `von_hand` |
| `fehler` | dreimal gescheitert, dreimal mittendrin abgebrochen (`abgebrochen`) oder Datei fehlt (`datei_fehlt`) |

**Wer den Lauf anstößt:** (1) der Zeitauftrag (`sachbearbeiter/lauf.php`, über GitHub Actions –
geplant alle fünf Minuten, tatsächlich startet GitHub ihn nur einige Male am Tag); (2) die
Admin-Seite selbst, sobald jemand sie öffnet oder offen hat und etwas bereitliegt (Aktion `abholen`:
neuer Eingang, Datei ohne Arbeitsbild oder – bei laufender KI – wartende Datei; höchstens alle
30 Sekunden, ohne Namen der Person, weil dabei keine Akte von Hand geändert wird); (3) der Knopf
„Jetzt prüfen“. Löschfristen laufen bei jedem Lauf und bei jedem Öffnen der Seite mit.

Keine doppelten Aufrufe: ein Lauf zur Zeit (Dateisperre `sachbearbeiter-lauf.lock`); jede Datei wird
vor der Arbeit belegt (bedingtes UPDATE, 240 Sekunden); Wiederholung höchstens dreimal mit
Wartezeit (5 und 30 Minuten); gleiche Datei (SHA-256, gleicher Schema- und Prompt-Stand) wird nicht
noch einmal gelesen. Vorlage dafür ist das unveränderte Ergebnis der KI (`sb_datei.ergebnis_ki`) –
nie die Zeilen der anderen Akte: Bestätigungen, Korrekturen, geänderte Dokumentarten oder entfernte
Angaben von dort wandern nicht mit.

**Abstürze:** Der Anlauf wird beim Belegen gezählt (`versuche + 1`), also bevor etwas passiert; wer
die Datei geordnet zurückgibt (KI aus, Limit, Zeit um), nimmt ihn zurück. Reißt eine Datei den
Prozess dreimal mit (Speicher, Zeitlimit des Servers), steht sie auf `fehler: abgebrochen` und die
übrigen kommen an die Reihe. Bilder, für die der Arbeitsspeicher nicht reicht, werden gar nicht erst
entpackt (`zu_gross`). Jeder Lauf steht vom Start an in `sb_lauf` (`ende = 0`, bis er fertig ist) –
der Selbsttest meldet Läufe, die nie zu Ende kamen. Löschfristen laufen vor den Dateien; jeder
Auftrag wird gleich nach seiner Datei neu bewertet.

**Löschen während der Auswertung:** Das Ergebnis wird nur gespeichert, wenn es die Datei noch gibt
und sie noch wartet (Prüfung in derselben Transaktion wie das Speichern und der Statuswechsel). Der
stündliche Löschlauf entfernt zusätzlich Zeilen und Aktenordner, die zu keinem Auftrag mehr gehören.

**Warteschlange ohne Lücken:** Älteste Datei zuerst, höchstens 40 je Lauf. Ist die KI gerade für
niemanden verfügbar, kommen nur Dateien an die Reihe, die noch kein Arbeitsbild haben – so bekommt
jede eine Ansicht, statt dass immer dieselben ältesten angefasst werden. Nicht lesbare Eingänge
zählen nicht zur Höchstzahl je Lauf und verschwinden nach 14 Tagen.

Ist die KI aus oder ein Limit erreicht, werden Dateien trotzdem vorbereitet (Arbeitsbild), damit
Mitarbeiter sie ansehen können; der Auftrag erscheint als „noch nicht analysiert“. Bearbeitet ein
Mitarbeiter eine wartende oder gescheiterte Datei von Hand (Dokument anlegen, Angabe eintragen oder
bestätigen), gilt sie ab dann als `manuell: von_hand` und geht nicht mehr an die KI – sonst würde
eine spätere Auswertung seine Einträge ersetzen. Läuft die Auswertung gerade, wird die Handarbeit
abgelehnt.

### 5.5 Anforderungsmatrix (`Matrix`, `anforderungen.json`)

Sechs Vorgänge: Neuzulassung, Wiederzulassung, Ummeldung, Halterwechsel, Adressänderung,
Abmeldung. Je Unterlage: `pflicht` (`erforderlich` | `bedingt` mit `bedingung: gewerbe` |
`fallabhaengig` | `nicht_erforderlich`), `arten`, `hinweis`, `quelle`. Ergebnis je Unterlage:
`vorhanden`, `fehlend`, `unleserlich`, `widerspruechlich`, `nicht_erforderlich`, `manuell`.

- `fallabhaengig` (Behörde oder Einzelfall entscheidet) wird nie „fehlend“, sondern „manuell zu
  prüfen“.
- Eine Unterlage, die der Vorgang nicht verlangt, wird nie als fehlend gezeigt.
- Ein vorhandener Ausweis ist „manuell zu prüfen“ (liegt vor, wird nicht gelesen), bis ein
  Mitarbeiter ihn am Original geprüft hat – erst dann gilt er als vorhanden.
- „Vorhanden“ heißt zunächst nur „von der KI erkannt“; ob ein Mensch das Dokument bestätigt hat,
  steht daneben (`gesehen`, Anzeige „Erkannt – noch nicht bestätigt“).
- Nennt eine Unterlage mehrere Dokumentarten (Teil II oder CoC), ist sie nur „unleserlich“, wenn
  keine davon lesbar vorliegt.
- Mitarbeiter können eine Unterlage mit Begründung von Hand erledigen („liegt per WhatsApp vor“,
  „hier nicht nötig“).
- Für andere Leistungen (Kurzzeitkennzeichen, Ersatzdokumente …) gibt es keine Regeln; die Akte
  sagt das ausdrücklich.

`Matrix::fehler()` prüft die Datei (bekannte Arten, Einstufungen, Quelle an jeder Regel) – im Test
und beim Laden.

### 5.6 Bewertung (`Akte`)

Abgleich über Dokumente hinweg: `fin`, `evb_nummer`, `iban`, `zb2_nummer` (Feld 16 der Teil I gegen
die Nummer der Teil II) zwischen allen Dokumenten; `kennzeichen` zwischen Teil I, Teil II,
HU-Bericht, Kennzeichenfoto, Verwertungsnachweis; `erstzulassung`, `hsn`, `tsn` zwischen Teil I und
Teil II. Abweichungen auf Vollmacht, SEPA-Mandat oder Kaufvertrag sind nur ein Hinweis (dort kann
schon das Wunschkennzeichen stehen). Unterscheiden sich zwei Werte nur in leicht verwechselbaren
Zeichen, steht „vermutlich Lesefehler“ dabei. In der Unterlagenliste gilt als widersprüchlich, was
von der Mehrheit abweicht.

Weitere Regeln: Halter in Teil I/II gegen den Auftraggeber (nur bei Vorgängen, in denen der Halter
der Kunde ist); Vollmachtgeber und Käufer gegen den Auftraggeber (Hinweis); fehlende Unterschrift
auf Vollmacht, SEPA-Mandat, Kaufvertrag; abgelaufene HU; bei der Abmeldung fehlender freigelegter
Sicherheitscode, sonst ein freigelegter Code als Hinweis (das Dokument gilt damit als entwertet);
Vermerk der Außerbetriebsetzung bei unpassendem Vorgang.

Lage eines Auftrags: `nicht_analysiert` → `widerspruch` → `unvollstaendig` → `mitarbeiter` →
`vorgeprueft`; dazu der Stand `abgeschlossen`.

**Abschluss.** Abschließen kann nur ein Mitarbeiter und nur, wenn `Akte::hindernisse()` leer ist.
Die Vollständigkeit darf dabei nie allein auf dem beruhen, was die KI erkannt hat:

| Hindernis | Erledigt durch |
|---|---|
| eine Datei wartet oder ist an der Auswertung gescheitert | auswerten lassen oder „von Hand geprüft“ |
| ein Dokument ohne Dokumentart (`unklar`) | Dokumentart wählen oder Eintrag entfernen |
| offener Widerspruch | Angabe berichtigen oder mit Notiz klären |
| Pflichtunterlage fehlt oder ist unleserlich | nachfordern oder an der Unterlage „Erledigt …“ |
| Pflichtunterlage nur von der KI erkannt | „Dokumentart stimmt“ oder eine Angabe daraus bestätigen |
| Ausweis (wird nie ausgelesen) nicht am Original geprüft | „Am Original geprüft“ oder „Erledigt …“ |
| Datei mit Text, der sich an die KI richtet | jedes Dokument der Datei von Hand bestätigen |
| Kernangabe nicht bestätigt – auch eine, die die KI nicht lesen konnte | „Stimmt“, Wert eintragen oder „Steht nicht drauf“ |
| Angabe, die der Vorgang braucht, nirgends bestätigt | am Dokument bestätigen oder im Überblick „Erledigt …“ |
| Vorgang nicht festgelegt | Vorgang wählen |

Die Klärung eines Widerspruchs gilt für genau die Lage, die geklärt wurde: Ändert sich ein Wert
oder kommt ein Dokument hinzu, ist der Widerspruch wieder offen.

### 5.7 Kosten (`Kosten`)

Eigene Tabelle `sb_verbrauch`, eigener Schalter `sb_ki_aktiv` (Standard `0`), eigene Limits
`sb_limit_monat_usd` (5) und `sb_limit_tag_usd` (1), höchstens einstellbar bis 50 USD. Gemeinsam mit
dem E-Mail-Assistenten gelten nur die Not-Aus-Datei `STOP` und die Sperre nach harten Fehlern des
Anbieters (derselbe Schlüssel). Vor jedem Aufruf wird der Höchstpreis gebucht und danach durch die
echten Zahlen ersetzt; bleibt die Antwort aus, bleibt die Schätzung stehen. Auch jeder von der
Bibliothek wiederholte Versuch ohne Antwort wird geschätzt gebucht.

### 5.8 Ablage und Löschen (`Tresor`, `Ablage`)

AES-256-GCM je Datei. Schlüssel aus `intern/zugang-daten.php` (`akten_schluessel`, GitHub-Secret
`AKTEN_SCHLUESSEL`), sonst ein beim ersten Gebrauch erzeugter Schlüssel im Datenordner. Jede Datei
merkt sich ihre Schlüsselquelle.

Löschfrist je Auftrag (`loeschen_ab`): Eingang + `sb_aufbewahrung_tage` (30, höchstens 90); nach dem
Abschluss spätestens `sb_nach_abschluss_tage` (7) später. Gelöscht werden Dateien, Dokumente,
Angaben, Lieferungen und Klärungen; Protokoll- und Kostenzeilen bleiben ohne Inhalt und ohne Bezug.
Wird eine Prüfung wieder geöffnet – von Hand oder durch nachgereichte Unterlagen –, gilt wieder die
Frist ab Eingang, mindestens aber noch eine Woche, und nie länger als 90 Tage nach dem Eingang
(`Ablage::fristNachOeffnen`).

ImageMagick (nur für HEIC und als Rückfall) darf nichts auf die Festplatte auslagern – sonst lägen
Teile eines Dokuments unverschlüsselt im Temp-Ordner des Servers.

### 5.9 Admin-Bereich (`Verwaltung`, Endpunkte)

Login, CSRF-Token (`X-KZP-CSRF`), Herkunftsprüfung und JSON-Ausgabe kommen aus `Admin.php`. Listen:
Alle offenen · Neu · Noch nicht analysiert · Vorgeprüft · Unvollständig · Mit Widerspruch ·
Mitarbeiter prüft · Abgeschlossen. Die Akte zeigt das Dokument (Bild mit Vergrößern und Drehen, PDF
eingebettet) neben den gelesenen Angaben.

Aktionen (`aktion.php`, alle mit Namen der Person): `feld_speichern`, `feld_bestaetigen`,
`dokumentart`, `dokument_bestaetigen`, `dokument_anlegen`, `dokument_entfernen`, `datei_von_hand`,
`neu_auswerten`, `widerspruch_klaeren`, `unterlage_liegt_vor`, `angabe_erledigt`,
`klaerung_zurueck`, `vorgang`, `abschliessen`, `wieder_oeffnen`, `jetzt_pruefen`,
`auftrag_loeschen`, `ki_schalter`, `annahme_schalter`, `einstellung`, `testauftrag` – und ohne
Namen `abholen` (siehe 5.4).

Jede Änderung an einem Auftrag läuft in einer Schreib-Transaktion, in der zuerst geprüft wird, ob
der Auftrag noch offen ist (`Verwaltung::inTransaktion`) – niemand ändert eine Akte, die ein anderer
im selben Augenblick abgeschlossen oder gelöscht hat; der Abschluss selbst bewertet in derselben
Transaktion. Protokollzeilen gehören zur Transaktion: ohne Protokoll keine Änderung. Bestätigungen
schicken mit, was die Person gesehen hat (Wert bzw. Dokumentart); steht inzwischen etwas anderes da,
wird nichts bestätigt.

Im Protokoll steht: jede Korrektur mit altem und neuem Wert; jede Angabe, die durch einen Wechsel
der Dokumentart oder das Entfernen eines Dokuments entfällt, mit ihrem Wert (und dem der KI, wenn er
anders war); ein geänderter Vorgang mit altem und neuem Wert; bei Klärungen, worum es ging.
Geänderte Einstellungen und Schalter stehen mit altem und neuem Wert im Ereignisprotokoll. Eine von
der KI gelesene Angabe wird nie gelöscht, sondern geleert („steht nicht auf dem Dokument“) – ihr
KI-Wert bleibt.

`dokument.php` liefert Bilder immer als neu erzeugtes JPEG; Originale nur als Download, außer PDFs
(eingebettet, nur von der eigenen Seite: `frame-ancestors 'self'`).

## 6. Tabellen (alle mit Vorsatz `sb_`, Schemastand in der Einstellung `sb_schema`)

`sb_auftrag` (Referenz, Vorgang, Angaben aus dem Formular, Lage und Merker, Löschfrist) ·
`sb_eingang` (eine Lieferung; `spool` eindeutig) · `sb_datei` (Warteschlange; SHA-256,
Arbeitsbild, Stand, Versuche; seit Schemastand 2 `ergebnis_ki` = unverändertes Ergebnis der KI) ·
`sb_dokument` (erkanntes Dokument; `art`, `art_ki`, `art_quelle`) ·
`sb_feld` (`wert`, `wert_ki`, `lesbarkeit_ki`, `fundstelle`, `status`, `geprueft_von`) ·
`sb_klaerung` (von Hand geklärte Widersprüche, erledigte Unterlagen und Angaben) · `sb_protokoll` (Zugriffe
und Änderungen mit `alt`/`neu`) · `sb_verbrauch` · `sb_lauf`.

## 7. Tests

- `php tests/sachbearbeiter/regeln-test.php` – rund 550 Prüfungen ohne Netz und ohne KI (läuft im
  Deploy): Formatregeln, Schema-Prüfung, Matrix, Verschlüsselung, Annahme, Anbindung des
  Bestellformulars (die Funktion aus `auftrag.php` wird herausgelöst geprüft), Einsortieren, Lauf mit
  Claude-Ersatz (Vorfilter, Duplikate, Limits, Fehler, Nachlesen, Anweisungsversuch, PDF, Abbruch
  mitten in der Arbeit, Löschen während der Auswertung, Warteschlange mit mehr als 40 Dateien,
  Sicherheitscode in Ja/Nein-Angabe und Fundstelle), Admin-Aktionen, Abschlussregeln, Löschfristen.
- `php tests/sachbearbeiter/modell-test.php` – echte Aufrufe mit zwölf künstlichen Dokumenten, von
  Hand. Harte Kriterien stehen im Kopf der Datei.
- `KZP_ASSISTENT_DIR=… php tests/sachbearbeiter/vorschau-fuellen.php` – füllt eine lokale Vorschau
  mit einem Testauftrag, ohne Kosten.

## 8. Bewusst nicht in Version 1

- **Rückfrage-Entwürfe an Kunden** (fehlende Unterlagen): Die Akte nennt, was anzufordern ist;
  der Entwurf einer Nachricht und ein Upload-Link für Nachreichungen folgen als nächster Schritt.
  Automatischer Versand ist nicht vorgesehen, bevor einzelne Standardfälle ausdrücklich freigegeben
  sind.
- **Unterlagen, die per WhatsApp oder E-Mail kommen:** Geprüft wird nur, was über das Formular
  hochgeladen wurde. Alles andere erledigt ein Mitarbeiter von Hand an der Unterlage („Erledigt …“).
- **HEIC ohne Umwandlung auf dem Server:** Solche Dateien gehen in die Prüfung von Hand, falls der
  Webspace sie nicht umwandeln kann (der Selbsttest zeigt es).
- **Vorfilter für PDFs** (deshalb der Schalter `sb_pdf_ki`, ausgeliefert aus), Schwärzen einzelner
  Bildbereiche, Auslesen von Sicherheitscodes.
- **Abgleich mit Behörden oder Versicherern** (eVB-Gültigkeit, Verfügbarkeit von Kennzeichen): gibt
  es nur über dafür zugelassene Wege.
- **Regeln je Zulassungsbehörde:** Die Matrix kennt den rechtlichen Mindeststand und markiert, was
  örtlich abweicht; eine Tabelle je Behörde gibt es noch nicht.
