# Anforderungsmatrix: Nachweise

Stand 02.12.2026. Diese Datei belegt die Regeln in
`public/assistent/intern/sachbearbeiter/anforderungen.json` – also welche Unterlagen der
KI-Sachbearbeiter für welchen Vorgang als erforderlich, fallabhängig oder nicht erforderlich
einstuft – und die Formatregeln in `Pruefung.php`.

**So ist die Matrix daraus entstanden**

- „ERFORDERLICH“ in den Tabellen unten → `pflicht: erforderlich`.
- „BEDINGT“ mit einer Bedingung, die das System kennt (Kunde hat „Autohaus / Gewerbe“ gewählt)
  → `pflicht: bedingt`, `bedingung: gewerbe`.
- „BEDINGT“ mit einer Bedingung, die das System nicht kennt (Kennzeichen bleibt oder wechselt,
  HU war fällig, Reisepass statt Personalausweis, Verwertung …) und alles „BEHÖRDENABHÄNGIG“
  → `pflicht: fallabhaengig`. In der Akte steht dann „manuell zu prüfen“ mit dem Hinweis, worauf es
  ankommt – nie „fehlt“.
- „NICHT ERFORDERLICH“ → `pflicht: nicht_erforderlich` (wird nie als fehlend gezeigt).
- Die **Vollmacht** ist bei allen Zulassungsvorgängen als erforderlich eingestuft, weil der
  Zulassungsdienst immer als Vertreter handelt (§ 14 Abs. 1 VwVfG, § 13 Abs. 2 KraftStG) – außer
  bei der Abmeldung (§ 16 Abs. 1 Satz 2 FZV).
- Kennzeichenschilder, Minderjährigen-Erklärungen und Importfälle sind nicht Teil der Matrix; sie
  bleiben beim Mitarbeiter.

**Pflege:** Ändert sich eine Regel, `anforderungen.json` anpassen (`version` und `stand`
hochzählen, `quelle` an der Regel nennen), hier nachtragen und `php tests/sachbearbeiter/regeln-test.php`
laufen lassen (prüft die Datei auf Stimmigkeit). Eine erneute Durchsicht der Behördenseiten lohnt
mindestens einmal im Jahr und nach jeder Änderung der FZV.

**Abweichung zur Website:** Die Unterlagenlisten für Kunden (`lib/services.ts`) bitten an einigen
Stellen um mehr als den rechtlichen Mindeststand (Teil II und SEPA-Mandat bei der Ummeldung,
Kaufvertrag beim Halterwechsel) und nennen die Vollmacht nicht bei jedem Vorgang. Die Matrix folgt
den amtlichen Quellen; die Website bleibt unverändert.

---

# Recherche: Unterlagen-Anforderungen je Zulassungsvorgang (Stand 02.12.2026)

**Abrufdatum aller genannten URLs: 02.12.2026.** Es wurden nur Quellen aufgenommen, die an diesem Tag tatsächlich abgerufen wurden.

**Lesehinweise**

- Text in „Anführungszeichen“ ist **wörtlich aus Rechtsnormen** (FZV, KraftStG, StVZO, VwVfG) zitiert. Angaben aus Behörden-, BMV- und KBA-Seiten sind **sinngemäß** wiedergegeben (kein Wortlautzitat).
- Einstufungen: **ERFORDERLICH** · **BEDINGT** (mit Bedingung) · **BEHÖRDENABHÄNGIG** (lokal unterschiedlich, Mitarbeiter prüft) · **NICHT ERFORDERLICH**.
- „Rechtlich“ = ergibt sich aus der Norm. „Praxis“ = ergibt sich nur aus den Behördenseiten.

## Quellen-Kürzel

**Recht (gesetze-im-internet.de)**

| Kürzel | URL |
|---|---|
| FZV (Kopf/Stand) | https://www.gesetze-im-internet.de/fzv_2023/BJNR0C70B0023.html |
| FZV § n | https://www.gesetze-im-internet.de/fzv_2023/__n.html (abgerufen: n = 3, 6, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 27, 29, 30, 33, 34, 37, 42, 49, 75) |
| FZV Anl. n | https://www.gesetze-im-internet.de/fzv_2023/anlage_n.html (abgerufen: n = 1, 4, 5, 6, 8, 11) |
| KraftStG § 13 | https://www.gesetze-im-internet.de/kraftstg/__13.html |
| StVZO § 29 / § 59 | https://www.gesetze-im-internet.de/stvzo_2012/__29.html · https://www.gesetze-im-internet.de/stvzo_2012/__59.html |
| VwVfG § 12 / § 14 | https://www.gesetze-im-internet.de/vwvfg/__12.html · https://www.gesetze-im-internet.de/vwvfg/__14.html |
| buzer (nichtamtlich, nur Änderungshistorie) | https://www.buzer.de/gesetz/15953/l.htm · https://www.buzer.de/gesetz/17347/index.htm |

**Bund**

| Kürzel | Quelle | URL |
|---|---|---|
| BMV | BMV, „Internetbasierte Fahrzeugzulassung: So funktioniert i-Kfz“, Seitenstand 19.12.2025 | https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html |
| KBA-LF | KBA, Leitfaden zur Ausfüllung der Zulassungsbescheinigung Teil I und Teil II, Stand Juli 2026 (PDF, 44 S.) | https://www.kba.de/DE/Themen/ZentraleRegister/ZFZR/Info_behoerden/Regelungen_ZulBescheinigungen/leitfaden_Ausfuellung_Zulassungsbescheinigung_Teil_I_und_II.pdf?__blob=publicationFile&v=4 |
| BP-BY | Bundesportal, Leistung „Kraftfahrzeug; Beantragung der Umschreibung oder Wiederzulassung“, Herausgeber Bayern, Stand 14.09.2026 | https://verwaltung.bund.de/leistungsverzeichnis/DE/leistung/99036047001000/herausgeber/BY-175/region/090000000000 |
| BP-ST | Bundesportal, „Kraftfahrzeug Wiederzulassung beantragen“, Herausgeber Sachsen-Anhalt, Stand 26.04.2021 (alt) | https://verwaltung.bund.de/leistungsverzeichnis/DE/leistung/99036047001000/herausgeber/ST-379054252/region/150000000000 |
| eVB-Flyer | Gemeinsamer Flyer KBA / GDV DL zum eVB-Verfahren (2008), veröffentlicht von der Stadt Wolfsburg | https://www.wolfsburg.de/-/media/wolfsburg/statistik_daten_fakten/buergerdienste/kfz-zulassung/informationsfaltblatt_elektronische_versicherungsbestaetigung.pdf |
| VO 19/2011 | Verordnung (EU) Nr. 19/2011, Anhang I Teil B (englische Fassung auf legislation.gov.uk; in der EU inzwischen durch VO (EU) 2021/535 abgelöst) | https://www.legislation.gov.uk/eur/2011/19/annex/I/part/B/adopted |

**Zulassungsbehörden (5 Länder)**

| Kürzel | Vorgang | URL |
|---|---|---|
| BE-Neu | Berlin (LABO), Erstzulassung | https://service.berlin.de/dienstleistung/120882/ |
| BE-Wieder | Berlin, Wiederzulassung ohne Halterwechsel | https://service.berlin.de/dienstleistung/120905/ |
| BE-WiederNeu | Berlin, abgemeldetes Fahrzeug auf anderen Halter | https://service.berlin.de/dienstleistung/324169/ |
| BE-Umzug | Berlin, Ummelden nach Umzug nach Berlin | https://service.berlin.de/dienstleistung/120918/ |
| BE-Halter | Berlin, Umschreibung Berliner Kennzeichen auf anderen Halter | https://service.berlin.de/dienstleistung/120906/ |
| BE-HalterAusw | Berlin, auswärtiges Kennzeichen mit Halterwechsel | https://service.berlin.de/dienstleistung/120914/ |
| BE-Adresse | Berlin, Adressänderung in der ZB I | https://service.berlin.de/dienstleistung/120658/ |
| BE-Ab | Berlin, Außerbetriebsetzung mit vollständigen Unterlagen | https://service.berlin.de/dienstleistung/120877/ |
| BE-AbVerw | Berlin, Außerbetriebsetzung mit Verwertungsnachweis | https://service.berlin.de/dienstleistung/351552/ |
| BE-AbUnv | Berlin, Außerbetriebsetzung mit unvollständigen Unterlagen | https://service.berlin.de/dienstleistung/325881/ |
| BE-EU | Berlin, EU-Neufahrzeug mit ZB II / EU-Gebrauchtfahrzeug / Kurzzeitkennzeichen | https://service.berlin.de/dienstleistung/324199/ · https://service.berlin.de/dienstleistung/120884/ · https://service.berlin.de/dienstleistung/121479/ |
| HH-Neu | Hamburg (LBV), Erstzulassung (Seitenstand 01.12.2026) | https://www.hamburg.de/service/info/11433089/n0/ |
| HH-Halter | Hamburg, Ummeldung bei Halterwechsel | https://www.hamburg.de/service/info/11433097/n0/ |
| HH-Wieder | Hamburg, Wiederzulassung | https://www.hamburg.de/service/info/11391280/n0/ |
| HH-Umzug | Hamburg, Ummeldung ohne Halterwechsel (Zuzug und Umzug innerhalb) | https://hamburg.de/service/info/fahrzeugzulassung-und-fahrerlaubnis-mitte-fahrzeugzulassung/111104376 |
| HH-Ab | Hamburg, Abmeldung | https://www.hamburg.de/service/info/111104342/ |
| HH-FAQ | Hamburg, FAQ Online-Dienst i-Kfz | https://www.hamburg.de/verkehr/lbv/faq/fahrzeugzulassung-online |
| M-Neu | München, fabrikneues Fahrzeug | https://stadt.muenchen.de/service/info/anmeldung-fabrikneues-fahrzeug-oder-tageszulassung/1063425/n0/ |
| M-Innen | München, Umschreibung innerhalb Münchens | https://stadt.muenchen.de/service/info/kfz-zulassungsstelle/1064079/ |
| M-Aussen | München, Umschreibung von außerhalb | https://stadt.muenchen.de/service/info/umschreibung-fahrzeug-von-ausserhalb-nach-munchen/1064314/n0/ |
| M-Wieder | München, erneute Anmeldung | https://stadt.muenchen.de/service/info/erneute-anmeldung-eines-fahrzeugs/1064308/n0/ |
| M-Ab | München, Fahrzeug abmelden | https://stadt.muenchen.de/service/info/fahrzeug-abmelden/1064305/n0/ |
| K-Neu | Köln, Neufahrzeug | https://www.stadt-koeln.de/service/produkte/00729/index.html |
| K-Um | Köln, Umschreibung (Zuzug und/oder Halterwechsel) | https://www.stadt-koeln.de/service/produkte/00737/index.html |
| K-Wieder | Köln, Wiederzulassung auf dieselbe Person | https://www.stadt-koeln.de/service/produkte/00740/index.html |
| K-Ab | Köln, Abmelden eines Kölner Fahrzeuges | https://www.stadt-koeln.de/service/produkte/00733/index.html |
| K-Unterl | Köln, verschiedene Unterlagen im Überblick | https://www.stadt-koeln.de/service/produkte/00744/index.html |
| K-Kurz | Köln, Kurzzeitkennzeichen | https://www.stadt-koeln.de/service/produkte/00728/index.html |
| S-Neu | Stuttgart, erstmalig zulassen | https://www.stuttgart.de/organigramm/leistungen/kraftfahrzeug-zulassen-erstmalig-neuwagen- |
| S-Halter | Stuttgart, ummelden bei Halterwechsel | https://www.stuttgart.de/organigramm/leistungen/kraftfahrzeug-ummelden-bei-halterwechsel |
| S-Umzug | Stuttgart, ummelden bei Umzug | https://www.stuttgart.de/organigramm/leistungen/kraftfahrzeug-ummelden-bei-umzug-oder-betriebsverlegung |
| S-Adresse | Stuttgart, Adressänderung | https://www.stuttgart.de/organigramm/leistungen/kraftfahrzeug-adressaenderung-melden-zulassungsbescheinigung-teil-i-und-teil-ii- |
| S-Wieder | Stuttgart, wieder zulassen | https://www.stuttgart.de/organigramm/leistungen/kraftfahrzeug-wieder-zulassen |
| S-Ab | Stuttgart, abmelden (Schalter / online) | https://www.stuttgart.de/organigramm/leistungen/kraftfahrzeug-abmelden-ausserbetriebsetzung- · https://www.stuttgart.de/organigramm/leistungen/ikfz-kraftfahrzeug-online-abmelden-ausserbetriebsetzung- |

Region Hannover wurde ebenfalls abgerufen (https://www.hannover.de/Leben-in-der-Region-Hannover/B%C3%BCrger-Service/Service-Center-der-Region-Hannover/Zulassen-von-Kraftfahrzeugen). Die Seite nennt nur SEPA-Mandat, Vollmacht-Formular und Versicherung an Eides statt, aber keine Unterlagenlisten je Vorgang. Sie ist deshalb im Abgleich nicht verwertet.

---

## 1. Rechtsgrundlagen

**Fahrzeug-Zulassungsverordnung (FZV)** vom 20.07.2023 (BGBl. 2023 I Nr. 199), in Kraft seit 01.09.2023. Stand laut gesetze-im-internet.de am 02.12.2026: „Zuletzt geändert durch Art. 5 G v. 12.5.2026 I Nr. 142“.

| Thema | Paragraph | Kerninhalt |
|---|---|---|
| Zulassungsvoraussetzungen | FZV § 3 Abs. 1 | Zulassung, wenn Fahrzeug genehmigtem Typ entspricht oder Einzelgenehmigung hat „und … eine Kraftfahrzeug-Haftpflichtversicherung … besteht“ |
| Antrag, Halterdaten, Identität | FZV § 6 Abs. 1 | Halterdaten sind „anzugeben und auf Verlangen nachzuweisen“. Ein bestimmtes Ausweisdokument nennt die FZV nicht |
| Beruf/Gewerbe | FZV § 6 Abs. 1 Satz 3 | Bei beruflich selbstständigen Haltern Daten über Beruf oder Gewerbe „anzugeben und auf Verlangen nachzuweisen“ |
| ZB Teil II | FZV § 6 Abs. 3, § 14 | „Mit dem Antrag ist die Zulassungsbescheinigung Teil II vorzulegen. Wenn diese noch nicht vorhanden ist, ist ihre Ausfertigung nach § 14 zu beantragen.“ § 14 Abs. 1: Verfügungsberechtigung nachweisen. § 14 Abs. 7: „Die Zulassungsbehörde entscheidet keine privatrechtlichen Sachverhalte.“ |
| CoC / Datenbestätigung / Einzelgenehmigung | FZV § 6 Abs. 4 | Bei Erstzulassung Nachweis „durch Vorlage der Übereinstimmungsbescheinigung“ (EU-Typ), Datenbestätigung (nationaler Typ) oder Einzelgenehmigungs-Bescheinigung. Der CoC-Nachweis „gilt als geführt“, wenn die Behörde die Daten aus der Zentralen CoC-Datenbank des KBA abgerufen hat |
| Versicherung (eVB) | FZV § 49, § 6 Abs. 5 Nr. 3 | Nachweis „durch eine Versicherungsbestätigung“, die „elektronisch an die Zulassungsbehörde zu übermitteln oder zum Abruf … bereitzuhalten“ ist. Auch bei Wiederzulassung (§ 49 Abs. 1 Satz 2) |
| Hauptuntersuchung | FZV § 16 Abs. 2 Satz 4, § 8 Abs. 2, § 22; StVZO § 29 Abs. 10 | HU vor Wiederzulassung, wenn „zwischenzeitlich eine Untersuchung hätte stattfinden müssen“. HU-Bericht muss bei der Zulassung nicht vorgelegt werden, „wenn die Fälligkeit der nächsten Hauptuntersuchung für die Zulassungsbehörde aus einem anderen amtlichen Dokument ersichtlich ist“ |
| Kfz-Steuer / SEPA | KraftStG § 13 Abs. 1 und 2 | Zulassung abhängig von „schriftliche[r] Ermächtigung zum Einzug der Kraftfahrzeugsteuer von einem Konto des Fahrzeughalters oder eines Dritten“. Keine Zulassung bei Steuerrückständen ab 5 Euro. Bei Beauftragung eines Dritten schriftliche Einverständniserklärung zur Bekanntgabe der Steuerverhältnisse; die Zulassung ist „von der Vorlage der Einverständniserklärung abhängig“ |
| EU-/Auslandsfahrzeuge | FZV § 8, § 6 Abs. 6 und 7 | Ausländische Zulassungsbescheinigung wird eingezogen; HU-Regeln; bei Drittstaat „Verzollungsnachweis“ |
| Adressänderung, Umzug, Halterwechsel | FZV § 15 Abs. 1, 2, 4, 5 | siehe Tabellen c bis e |
| Außerbetriebsetzung, Wiederzulassung | FZV § 16 | siehe Tabellen b und f |
| Verwertungsnachweis | FZV § 17 | Fahrzeugklassen M1, N1, L5e |
| Kurzzeitkennzeichen | FZV § 42 | Voraussetzungen: Typ-/Einzelgenehmigung, gültige HU/SP, Haftpflicht; Erkennungsnummer nur Ziffern, beginnend mit „03“ oder „04“; Ablaufdatum bis zum fünften Tag nach Zuteilung |
| Internetbasierte Zulassung | FZV §§ 18–32 | § 20 Identifizierung des Halters; § 21 Sicherheitscodes; § 22 HU-Nachweis; §§ 24–25 Außerbetriebsetzung; § 26 gemeinsame Regeln (eVB-Nummer, SEPA, HU); § 27 Erstzulassung; § 29 Wiederzulassung; § 30 Halter-/Wohnsitzwechsel |
| Großkundenschnittstelle (für Zulassungsdienste relevant) | FZV §§ 33, 34, 37 | Registrierung für juristische Personen des Privatrechts mit „jährlich regelmäßig mehr als 500 Anträge[n]“. Antrag „für einen Dritten als Halter“ möglich; dann ist, „außer im Fall der Außerbetriebsetzung, eine Vollmacht nach den Vorgaben der Anlage 12“ zu übermitteln |
| Zuständigkeit | FZV § 75 Abs. 2 | Wohnort / Hauptwohnung; bei Firmen Sitz oder beteiligte Niederlassung |
| Vollmacht allgemein | VwVfG § 14 Abs. 1 (Bund) | „Der Bevollmächtigte hat auf Verlangen seine Vollmacht schriftlich nachzuweisen.“ |

**Änderungen seit 01.09.2023** (Liste aus buzer.de, nichtamtlich; mit dem amtlichen Stand-Vermerk abgeglichen):

| Wirksam | Änderungsvorschrift | Betroffene FZV-Teile |
|---|---|---|
| 01.01.2024 | 5. VwVfÄndG, BGBl. 2023 I Nr. 344 | § 25 |
| 20.06.2024 | 56. VO zur Änderung straßenverkehrsrechtlicher Vorschriften, BGBl. 2024 I Nr. 191 | §§ 2, 3, 6, 12, 20, 39, 41, 79; Anl. 13 |
| 24.07.2024 | OZG-Änderungsgesetz, BGBl. 2024 I Nr. 245 | §§ 20, 34, 37 |
| 01.01.2025 / 01.06.2025 | Bürokratieentlastungsverordnung, BGBl. 2024 I Nr. 411 | §§ 52, 77 / § 66 |
| 31.12.2025 | VO zur Änderung der FZV und weiterer Vorschriften vom 19.12.2025, BGBl. 2025 I Nr. 382 | §§ 2, 4, 6, 8, 9, 10, 12, 19, 23, 25, 30, 31, 32, 34, 36, 41, 46, 51, 52, 53a (neu), 56, 57, 66, 75, 78; Anl. 2, 4, 12, 17, 17a (neu), 18 |
| 12.03.2026 | BGBl. 2026 I Nr. 63 | § 46 |
| 01.11.2026 | 5. StVG-Änderungsgesetz vom 12.05.2026, BGBl. 2026 I Nr. 142 | § 66 |

Für die Unterlagenregeln folgt daraus: §§ 13, 14, 15, 16, 17, 21, 24, 26, 27, 29, 42, 49 und die Anlagen 5, 6, 8, 11 sind laut dieser Liste seit dem Neuerlass unverändert. Geändert wurden u. a. § 6 (2025: Abs. 1 Nr. 3 Vereinigungen), § 20 (2024), § 25 (2025: Abs. 3 gestrichen), § 30 (2025: Verweis in Abs. 5, Abs. 6 gestrichen). Alle Zitate in diesem Bericht stammen aus dem am 02.12.2026 abgerufenen aktuellen Wortlaut.

---

## 2. Unterlagen je Vorgang

### a) Neuzulassung (fabrikneu / erstmalige Zulassung)

| Dokument | Einstufung | Beleg aus der Norm | Behördenabgleich (sinngemäß) |
|---|---|---|---|
| ZB Teil I | NICHT ERFORDERLICH | Wird erst ausgefertigt (FZV § 3 Abs. 1 Satz 3). Online: Besitznachweis der ZB I „nicht erforderlich“ (FZV § 27 Abs. 2 Nr. 1) | In keiner Liste (BE-Neu, HH-Neu, M-Neu, K-Neu, S-Neu) |
| ZB Teil II | ERFORDERLICH, wenn vom Hersteller ausgegeben; sonst Antrag auf Ausfertigung | FZV § 6 Abs. 3 (Zitat oben) | HH-Neu: sofern vom Hersteller ausgefüllt. K-Neu: sonst Händlerbestätigung, dass noch nie zugelassen. S-Neu: ZB II oder Datenbestätigung; ohne Hersteller-ZB II Fahrzeug vorführen. BE-Neu, M-Neu: ZB II |
| CoC / EG-Übereinstimmungsbescheinigung | BEDINGT: erforderlich bei EU-Typgenehmigung; entbehrlich, wenn die Behörde die CoC-Daten elektronisch abruft. Alternativ Datenbestätigung oder Einzelgenehmigung | FZV § 6 Abs. 4 Satz 1 Nr. 1 und Satz 3 | Alle fünf Behörden führen das CoC als mitzubringende Unterlage. Ob der Datenabruf allein genügt, ist lokal zu klären |
| eVB-Nummer | ERFORDERLICH | FZV § 3 Abs. 1 Satz 2 Nr. 2, § 49 Abs. 1; online § 26 Abs. 2 Nr. 2 | Alle fünf Behörden |
| SEPA-Lastschriftmandat Kfz-Steuer | ERFORDERLICH bei Steuerpflicht; Ausnahmen: Härtefallbescheinigung, Steuerbefreiung | KraftStG § 13 Abs. 1 Satz 2 Nr. 1 und 2 | Alle fünf. Abweichend M-Neu: bei rein elektrischen Fahrzeugen erst ab 10 Jahren. K-Unterl: zwei Unterschriften (Kontoinhaber und Halter). HH-Neu: im Original; bei Zahlung durch Dritte dessen Ausweiskopie |
| Personalausweis oder Reisepass mit Meldebescheinigung | ERFORDERLICH (Form BEHÖRDENABHÄNGIG) | FZV § 6 Abs. 1: Halterdaten „auf Verlangen nachzuweisen“ | BE-Neu, HH-Neu: Ausweis oder Pass mit Meldebescheinigung/Meldebestätigung. M-Neu, S-Neu, K-Neu: Ausweis oder Pass; Meldebescheinigung nicht genannt (M, S: Wohnsitz muss aber gemeldet sein) |
| Vollmacht | BEDINGT: nur bei Vertretung | siehe Tabelle h | siehe Tabelle h |
| HU-Nachweis | NICHT ERFORDERLICH | Online ausdrücklich nicht erforderlich (FZV § 27 Abs. 2 Nr. 3) | In keiner Liste für Neufahrzeuge |
| Kaufvertrag | NICHT ERFORDERLICH im Regelfall; BEHÖRDENABHÄNGIG in Sonderfällen | FZV verlangt keinen Kaufvertrag. Nur bei Antrag auf Ausfertigung einer ZB II ist „die Verfügungsberechtigung über das Fahrzeug nachzuweisen“ (FZV § 14 Abs. 1) | HH-Neu: Kaufvertrag oder Rechnung im Original nur bei Wohnmobilen. Übrige: nicht genannt |
| Bisherige Kennzeichenschilder | NICHT ERFORDERLICH | – | BE-Neu: Fahrzeug hat noch keine Kennzeichen |
| Gewerbeanmeldung / Handelsregisterauszug | BEDINGT: Halter ist Firma oder Gewerbetreibender | siehe Tabelle g | siehe Tabelle g |
| Verwertungsnachweis | NICHT ERFORDERLICH | – | – |
| Einverständniserklärung bei Minderjährigen | BEDINGT: Halter minderjährig | Nicht in der FZV geregelt | BE-Neu, M-Neu, K-Neu, S-Halter: Zustimmung und Ausweise der Sorgeberechtigten. K-Neu: Zulassung auf Minderjährige nur in engen Fällen |

**EU-Import (kurz):** Zusätzlich ausländische Zulassungsbescheinigung (wird eingezogen, FZV § 8 Abs. 4; ihre Nummer ist nachzuweisen, § 8 Abs. 1 Satz 3). War das Fahrzeug schon in Betrieb: HU, wenn nach deutschen Fristen fällig gewesen, außer eine EU-Untersuchung wird nachgewiesen (§ 8 Abs. 2). Drittstaat: HU immer (§ 8 Abs. 3) und „Verzollungsnachweis“ (§ 6 Abs. 7). Berlin verlangt beim EU-Gebrauchtfahrzeug zusätzlich Kaufvertrag oder Rechnung und CoC oder Datenbestätigung, beim EU-Neufahrzeug CoC mit deutschem Emissionsschlüssel (BE-EU). Diese Vorgänge sollten vollständig „manuell prüfen“ sein.

**Online (i-Kfz):** ZB II mit Sicherheitscode und ZB-II-Nummer, eVB-Nummer, SEPA-Daten, Identifizierung des Halters (FZV §§ 20, 26, 27).

### b) Wiederzulassung (nach Außerbetriebsetzung)

| Dokument | Einstufung | Beleg aus der Norm | Behördenabgleich (sinngemäß) |
|---|---|---|---|
| ZB Teil I | ERFORDERLICH | „so ist die Zulassungsbescheinigung Teil I und Teil II vorzulegen“ (FZV § 16 Abs. 2 Satz 1) | Alle fünf; HH-Wieder: mit Vermerk der Außerbetriebsetzung; K-Wieder: oder Abmeldebestätigung |
| ZB Teil II | BEDINGT: erforderlich; entbehrlich bei demselben Halter und beibehaltenem Kennzeichen | Vorlage der ZB II „bei einer Wiederzulassung auf denselben Halter nicht erforderlich, sofern das bisherige Kennzeichen beibehalten wird“ (FZV § 16 Abs. 2 Satz 3) | K-Wieder setzt die Ausnahme um. BE-Wieder, HH-Wieder, M-Wieder, S-Wieder listen die ZB II ohne Einschränkung. Praxis also BEHÖRDENABHÄNGIG |
| CoC | NICHT ERFORDERLICH; BEDINGT, wenn Registerdaten gelöscht sind | FZV § 16 Abs. 2 Satz 6: dann CoC, Datenbestätigung oder Einzelgenehmigung, sonst Gutachten nach § 21 StVZO | HH-Wieder: nach 7 Jahren ggf. Gutachten. BE: eigene Dienstleistung für mehr als 7 Jahre abgemeldete Fahrzeuge |
| eVB-Nummer | ERFORDERLICH | FZV § 49 Abs. 1 Satz 2 | Alle fünf |
| SEPA-Lastschriftmandat | ERFORDERLICH bei Steuerpflicht | KraftStG § 13 Abs. 1 | Alle fünf |
| Personalausweis oder Reisepass mit Meldebescheinigung | ERFORDERLICH (Form BEHÖRDENABHÄNGIG) | FZV § 16 Abs. 2 Satz 2 i. V. m. § 6 Abs. 1 | wie a) |
| Vollmacht | BEDINGT: nur bei Vertretung | siehe h | siehe h |
| HU-Nachweis | BEDINGT: wenn HU während der Stilllegung fällig geworden wäre bzw. fällig ist. Form des Nachweises BEHÖRDENABHÄNGIG | FZV § 16 Abs. 2 Satz 4; StVZO § 29 Abs. 10 Satz 4 | BE-WiederNeu: Prüfbericht nur, wenn Fälligkeit nicht aus ZB I ersichtlich. K-Wieder, M-Wieder: Prüfbericht oder ZB I. HH-Wieder: Prüfbescheinigung, sofern HU schon einmal fällig war. S-Wieder: gültiger HU-Bericht ohne Einschränkung |
| Kaufvertrag | NICHT ERFORDERLICH; BEHÖRDENABHÄNGIG bei fehlenden Papieren | – | BE-WiederNeu (neuer Halter): nicht genannt. BP-BY: Kaufvertrag oder anderer Nachweis der Verfügungsberechtigung, falls diese nachzuweisen ist. BP-ST (alt): Kaufvertrag, wenn keine ZB II ausgegeben wurde |
| Bisherige Kennzeichenschilder | BEDINGT: wenn das bisherige bzw. reservierte Kennzeichen wiederverwendet wird | – | BE-Wieder: soweit reserviert. M-Wieder: falls wiederverwendet. K-Wieder: noch vorhandene. S-Wieder: ohne Einschränkung gelistet |
| Gewerbeanmeldung / Handelsregisterauszug | BEDINGT | siehe g | siehe g |
| Verwertungsnachweis | NICHT ERFORDERLICH. Ausschlussgrund: Fahrzeug wurde verwertet | Behörde lehnt ab, wenn das Fahrzeug zur Verwertung überlassen wurde (FZV § 17 Abs. 6). Online ist anzugeben, „dass für das Fahrzeug kein Verwertungsnachweis ausgestellt worden ist“ (§ 29 Abs. 5) | – |
| Einverständniserklärung bei Minderjährigen | BEDINGT | – | M-Wieder, K-Wieder; BE-WiederNeu (Formular) |

**Online:** nur, wenn nicht länger als sieben Jahre außer Betrieb (FZV § 29 Abs. 2). Sicherheitscode der zur Abmeldung verwendeten ZB I, ggf. Sicherheitscode ZB II, eVB, SEPA, HU-Frist.

### c) Umzug in einen anderen Zulassungsbezirk (Halter bleibt)

Rechtliche Varianten (FZV § 15 Abs. 4 Satz 1): Nr. 1 neues Kennzeichen, neue ZB I und Änderung der ZB II beantragen, oder Nr. 2 mitteilen, „dass das bisherige Kennzeichen weitergeführt werden soll, und die Zulassungsbescheinigung Teil I zur Änderung vorzulegen“.

| Dokument | Kennzeichenmitnahme | Neues Kennzeichen | Beleg / Behördenabgleich (sinngemäß) |
|---|---|---|---|
| ZB Teil I | ERFORDERLICH | ERFORDERLICH | FZV § 15 Abs. 4 Satz 1 Nr. 1 und 2. Alle fünf Behörden |
| ZB Teil II | BEHÖRDENABHÄNGIG (rechtlich nicht verlangt) | ERFORDERLICH | Rechtlich: Nr. 2 nennt nur die ZB I; online entfällt der ZB-II-Nachweis bei Weiterführung (FZV § 30 Abs. 3 Satz 2). BE-Umzug, HH-Umzug, K-Um, S-Umzug: ZB II nur bei Kennzeichenwechsel. M-Aussen: ZB II ohne Einschränkung gelistet. BP-BY: ZB II bei Kennzeichenwechsel |
| CoC | NICHT ERFORDERLICH | NICHT ERFORDERLICH | – |
| eVB-Nummer | BEHÖRDENABHÄNGIG | BEHÖRDENABHÄNGIG | Rechtlich: § 15 Abs. 4 verlangt keinen Versicherungsnachweis; online sind bei Wohnsitzwechsel „die Angaben nach § 26 Absatz 2 Nummer 2 bis 3 nicht erforderlich“ (FZV § 30 Abs. 3 Satz 1; das sind eVB und SEPA). BE-Umzug: nicht gelistet. M-Aussen: nur bei Halterwechsel. HH-Umzug: nur bei Kennzeichenwechsel. K-Um und S-Umzug: eVB ohne Einschränkung gelistet. BMV (online, Umschreibung ohne Halterwechsel): eVB aufgeführt |
| SEPA-Lastschriftmandat | BEHÖRDENABHÄNGIG | BEHÖRDENABHÄNGIG | Online nicht erforderlich (FZV § 30 Abs. 3 Satz 1). BE-Umzug: entfällt bei beibehaltenem Kennzeichen. HH-Umzug, M-Aussen, K-Um, S-Umzug: gelistet. BP-BY: bei Halter- oder Bezirkswechsel |
| Personalausweis oder Reisepass mit Meldebescheinigung | ERFORDERLICH | ERFORDERLICH | Neuer Wohnsitz muss gemeldet sein (BE-Umzug, HH-Umzug, M-Aussen, S-Umzug) |
| Vollmacht | BEDINGT | BEDINGT | siehe h |
| HU-Nachweis | BEHÖRDENABHÄNGIG | BEDINGT bis BEHÖRDENABHÄNGIG | BE-Umzug: falls fällig, durch ZB I oder Prüfbericht. HH-Umzug: Prüfbescheinigung, sofern HU schon einmal fällig war. M-Aussen, K-Um: Prüfbericht oder Eintrag in ZB I. S-Umzug: HU-Bericht nur bei neuem Kennzeichen und nur, wenn Fahrzeug älter als drei Jahre, vorher Mietwagen/Taxi oder HU nicht aus ZB I ersichtlich. Online: HU-Frist immer anzugeben (FZV § 26 Abs. 2 Nr. 4) |
| Kaufvertrag | NICHT ERFORDERLICH | NICHT ERFORDERLICH | In keiner Liste |
| Bisherige Kennzeichenschilder | NICHT ERFORDERLICH | ERFORDERLICH (zur Entstempelung) | „nach Vorlage der Zulassungsbescheinigung und der bisherigen Kennzeichenschilder zur Entstempelung“ (FZV § 15 Abs. 4 Satz 4). S-Umzug: Schilder auch bei alten Plaketten oder schlechter Lesbarkeit |
| Gewerbeanmeldung / Handelsregisterauszug | BEDINGT | BEDINGT | HH-Umzug: zusätzlich Nachweis der neuen Anschrift (z. B. neue Gewerbeanmeldung). Siehe g |
| Verwertungsnachweis | NICHT ERFORDERLICH | NICHT ERFORDERLICH | – |
| Einverständniserklärung bei Minderjährigen | BEDINGT | BEDINGT | BE-Umzug, S-Umzug, K-Um |

### d) Halterwechsel / Umschreibung (innerhalb und außerhalb des Bezirks)

Der Unterlagenkatalog ist für beide Fälle gleich. Der Unterschied liegt nur beim Kennzeichen: Bei bisherigem Kennzeichen einer anderen Behörde ist „die Zuteilung eines neuen Kennzeichens zu beantragen oder mitzuteilen, dass das bisherige Kennzeichen weitergeführt werden soll“ (FZV § 15 Abs. 5 Satz 4 Nr. 4).

| Dokument | Einstufung | Beleg aus der Norm | Behördenabgleich (sinngemäß) |
|---|---|---|---|
| ZB Teil I | ERFORDERLICH | FZV § 15 Abs. 1 Satz 1 (Vorlage der ZB I bei Änderung der Halterangaben); neue ZB I ist zu beantragen (§ 15 Abs. 5 Satz 4 Nr. 2) | Alle fünf |
| ZB Teil II | ERFORDERLICH | „die Zulassungsbescheinigung Teil II zur Änderung vorzulegen (Umschreibung)“ (FZV § 15 Abs. 5 Satz 4 Nr. 3) | Alle fünf. S-Halter: bei Finanzierung/Leasing sendet die Bank die ZB II direkt an die Behörde |
| CoC | NICHT ERFORDERLICH | – | – |
| eVB-Nummer | ERFORDERLICH | „unter Vorlage des Versicherungsnachweises nach § 49“ (FZV § 15 Abs. 5 Satz 4 Nr. 2) | Alle fünf |
| SEPA-Lastschriftmandat | ERFORDERLICH bei Steuerpflicht | KraftStG § 13 Abs. 1 | Alle fünf |
| Personalausweis oder Reisepass mit Meldebescheinigung | ERFORDERLICH (Form BEHÖRDENABHÄNGIG) | Neue Halterdaten „mitzuteilen und auf Verlangen nachzuweisen“ (FZV § 15 Abs. 5 Satz 4 Nr. 1) | wie a) |
| Vollmacht | BEDINGT | siehe h | siehe h |
| HU-Nachweis | BEDINGT; Form BEHÖRDENABHÄNGIG | StVZO § 29 Abs. 10 Satz 4; online FZV § 26 Abs. 2 Nr. 4 | BE-Halter, BE-HalterAusw: Prüfbericht nur, wenn Fälligkeit nicht aus ZB I ersichtlich. M-Innen, K-Um: Prüfbericht oder Eintrag in ZB I. HH-Halter: gültige Prüfbescheinigung, sofern HU schon einmal fällig war. S-Halter: HU-Bericht bei neuem Kennzeichen unter Bedingungen; zugleich Hinweis, dass HU-Nachweis immer nötig ist, wenn eine neue ZB I ausgestellt wird |
| Kaufvertrag | BEHÖRDENABHÄNGIG (Regelfall: nicht verlangt) | FZV verlangt keinen Kaufvertrag; § 14 Abs. 7 Satz 1 (Zitat oben) | BE-Halter, BE-HalterAusw, M-Innen, M-Aussen, K-Um, S-Halter: nicht gelistet. HH-Halter: Verfügungsnachweis (z. B. Kaufvertrag, Erbschein) nur, wenn bisheriger Halter verstorben ist und Papiere fehlen. BP-BY: Kaufvertrag oder anderer Nachweis, falls Verfügungsberechtigung nachzuweisen ist |
| Bisherige Kennzeichenschilder | BEDINGT: bei Kennzeichenwechsel | § 15 Abs. 5 Satz 4 Nr. 4 | BE, HH, K, S: nur bei Umkennzeichnung. M-Innen: grundsätzlich mitbringen, außer Fahrzeug ist stillgelegt oder Kennzeichen wird behalten |
| Gewerbeanmeldung / Handelsregisterauszug | BEDINGT | siehe g | siehe g |
| Verwertungsnachweis | NICHT ERFORDERLICH | – | – |
| Einverständniserklärung bei Minderjährigen | BEDINGT | – | HH-Halter, M-Innen, K-Um, S-Halter |

**Online:** Sicherheitscodes ZB I und ZB II, eVB, SEPA, HU-Frist, Identifizierung des neuen Halters (FZV §§ 20, 26, 30 Abs. 2). BMV: nur bei Papieren, die nach dem 01.01.2018 ausgestellt wurden.

### e) Adressänderung innerhalb des Zulassungsbezirks

| Dokument | Einstufung | Beleg aus der Norm | Behördenabgleich (sinngemäß) |
|---|---|---|---|
| ZB Teil I | ERFORDERLICH | Änderungen „unter Vorlage der Zulassungsbescheinigung Teil I“ mitzuteilen (FZV § 15 Abs. 1 Satz 1 Nr. 1) | BE-Adresse, HH-Umzug, S-Adresse; M-Aussen (Hinweis) |
| ZB Teil II | NICHT ERFORDERLICH; BEDINGT bei Altpapieren | „Im Fall des Satzes 1 Nummer 1 ist bei alleiniger Änderung der Anschrift die Zulassungsbescheinigung Teil II nicht vorzulegen.“ (FZV § 15 Abs. 1 Satz 7) | BE-Adresse, HH-Umzug: Fahrzeugbrief nur, wenn noch alte Papiere (Fahrzeugschein/-brief) vorliegen bzw. neue Papiere ausgestellt werden müssen |
| CoC, Kaufvertrag, Kennzeichenschilder, Verwertungsnachweis | NICHT ERFORDERLICH | – | In keiner Liste |
| eVB-Nummer | NICHT ERFORDERLICH | Online ausdrücklich nicht erforderlich (FZV § 30 Abs. 3 Satz 1) | In keiner Liste |
| SEPA-Lastschriftmandat | NICHT ERFORDERLICH | wie eVB | In keiner Liste |
| Personalausweis oder Reisepass mit Meldebescheinigung | ERFORDERLICH | FZV § 6 Abs. 1 (Nachweis auf Verlangen) | BE-Adresse: Ummeldung beim Bürgeramt muss vorher erfolgt sein. HH-Umzug, S-Adresse: Ausweis des Halters |
| Vollmacht | BEDINGT | siehe h | BE-Adresse, HH-Umzug, S-Adresse |
| HU-Nachweis | BEHÖRDENABHÄNGIG | Online ist die HU-Frist anzugeben (FZV § 26 Abs. 2 Nr. 4; § 30 Abs. 3 nimmt nur eVB und SEPA aus) | HH-Umzug und HH-FAQ: gültige HU-Bescheinigung verlangt. BE-Adresse, S-Adresse: nicht gelistet |
| Gewerbeanmeldung / Handelsregisterauszug | BEDINGT: Firma; dient als Nachweis der neuen Anschrift | – | BE-Adresse: Registerauszug bzw. Gewerbeummeldung, ggf. Vollmacht auf Firmenbogen. HH-Umzug: Firmennachweis (nicht älter als 3 Monate) und Nachweis der neuen Anschrift. S-Adresse: Kopien genügen; nur in der Zulassungsstelle |
| Einverständniserklärung bei Minderjährigen | nicht belegt | – | In keiner Liste |

Alternativweg: Der Mitteilungspflicht wird auch genügt, wenn die Änderung „über eine Meldebehörde“ mitgeteilt wird, „sofern bei der Meldebehörde ein solches Verfahren eröffnet ist“ (FZV § 15 Abs. 2). Berlin, Hamburg, München und Stuttgart lassen die Adressänderung auch im Bürgeramt bzw. Bürgerbüro zu. Hamburg schließt die Online-Adressänderung für juristische Personen aus (HH-FAQ).

### f) Abmeldung / Außerbetriebsetzung

| Dokument | Schalter | Online (i-Kfz) | Beleg / Behördenabgleich (sinngemäß) |
|---|---|---|---|
| ZB Teil I | ERFORDERLICH | ERFORDERLICH als Sicherheitscode der ZB I | Antrag „unter Vorlage der Zulassungsbescheinigung Teil I und, soweit vorhanden, das Anhängerverzeichnis“ (FZV § 16 Abs. 1 Satz 1 Nr. 1). Online ersetzt durch Kennzeichen, Sicherheitscodes der Stempelplaketten und der ZB I (§ 24 Abs. 2). Alle fünf Behörden |
| Kennzeichenschilder | ERFORDERLICH (zur Entstempelung) | ERFORDERLICH als Sicherheitscodes der Stempelplaketten | „die abgestempelten Kennzeichenschilder zur Entstempelung vorzulegen“ (FZV § 16 Abs. 1 Satz 1). Bei Wechselkennzeichen Sonderregel (Satz 3; HH-Ab) |
| ZB Teil II | NICHT ERFORDERLICH; BEDINGT bei Verwertung oder Altpapieren | BEDINGT: bei Verwertung Sicherheitscode ZB II und anschließende Übersendung | Bei Verwertung sind ZB I und II „zu übergeben“ (FZV § 17 Abs. 1 Satz 3; online § 24 Abs. 3). BE-Ab, S-Ab: bei alten Papieren Fahrzeugschein und Fahrzeugbrief. M-Ab: ZB II bei Verlust der ZB I |
| Verwertungsnachweis | BEDINGT: Fahrzeug der Klasse M1, N1 oder L5e wurde einem anerkannten Verwerter überlassen | BEDINGT: Ausstellungsdatum und Betriebsnummer des Demontagebetriebs | FZV § 17 Abs. 1, § 24 Abs. 3. Außerdem ist bei jedem Antrag zu „erklären, ob das Fahrzeug als Abfall zu entsorgen ist“ (§ 17 Abs. 5). BE-AbVerw, M-Ab, K-Ab, S-Ab |
| Vollmacht | NICHT ERFORDERLICH, wenn alle Unterlagen vorgelegt werden | NICHT ERFORDERLICH | „Legt ein Dritter alle nach Satz 1 erforderlichen Unterlagen vor, gilt er als von dem Halter bevollmächtigt“ (FZV § 16 Abs. 1 Satz 2). So auch BE-Ab, HH-Ab, K-Ab, S-Ab. M-Ab: keine Aussage |
| Personalausweis / Reisepass | NICHT ERFORDERLICH im Regelfall; BEDINGT bei unvollständigen Unterlagen | NICHT ERFORDERLICH | Online ist „auf die Identifizierung des Antragstellers zu verzichten“, wenn die Sicherheitscodes erfasst werden (FZV § 24 Abs. 4). BE-AbUnv: Ausweis und eidesstattliche Versicherung bei fehlenden Papieren oder Schildern. HH-Ab: Ausweis bei eidesstattlicher Versicherung |
| eVB, SEPA, CoC, HU-Nachweis, Kaufvertrag, Gewerbenachweis, Minderjährigen-Erklärung | NICHT ERFORDERLICH | NICHT ERFORDERLICH | In keiner Liste. BMV und S-Ab nennen online eine IBAN nur zur Gebührenzahlung |

**Online-Voraussetzungen:** ZB I und Stempelplaketten mit verdecktem Sicherheitscode (Ausstellung ab 01.01.2015 laut BMV, HH-FAQ, S-Ab). BE-Ab: Fahrzeug muss in Berlin zugelassen sein. Das Freilegen entwertet ZB I und Plaketten; die entwertete ZB I wird für die Wiederzulassung gebraucht (BMV).

**Örtliche Zuständigkeit:** HH-Ab und M-Ab melden auch Fahrzeuge mit auswärtigem Kennzeichen ab; Köln hat dafür eine eigene Leistung. Kennzeichenreservierung nur für eigene Kennzeichen.

### g) Zulassung auf Firmen / Gewerbe (Zusatznachweise)

Rechtlich: Bei juristischen Personen sind „Name oder Bezeichnung und Anschrift“ anzugeben (FZV § 6 Abs. 1 Satz 2 Nr. 2), bei Selbstständigen zusätzlich Beruf oder Gewerbe, jeweils „auf Verlangen nachzuweisen“. Zuständig ist die Behörde „des Sitzes oder des Ortes der beteiligten Niederlassung“ (§ 75 Abs. 2 Nr. 4). Welche Urkunden verlangt werden, regelt die FZV nicht.

| Dokument | Einstufung | Behördenabgleich (sinngemäß) |
|---|---|---|
| Handelsregisterauszug | BEDINGT (eingetragene Firma); Details BEHÖRDENABHÄNGIG | BE: Auszug **und** Gewerbeanmeldung, Original oder beglaubigte Kopie; bei GmbH & Co. KG auch Auszug der GmbH. HH: Firmennachweis mit Hamburger Anschrift, **nicht älter als 3 Monate** (HH-Halter). M: Auszug **und** Gewerbeanmeldung, **nicht älter als 3 Jahre**. K: Auszug **oder** Gewerbeanmeldung; Fotokopie genügt (K-Unterl). S: Gewerbeanmeldung **oder** Auszug bei Sitz in Stuttgart, **beides** bei Hauptniederlassung außerhalb; Kopie genügt |
| Gewerbeanmeldung | BEDINGT (Gewerbetreibende); und/oder BEHÖRDENABHÄNGIG | wie vor. S: Freiberufler weisen sich z. B. per Briefkopf oder Visitenkarte aus |
| Vereinsregisterauszug | BEDINGT (Verein) | BE, HH, M, S |
| Ausweis der Vertretungsberechtigten (Geschäftsführung) | BEHÖRDENABHÄNGIG | BE: Ausweise der Geschäftsführung (je nach Seite Original oder Kopie) und des Vertretungsberechtigten. S: auf Vertretungsregelung achten. HH, M, K: nicht ausdrücklich genannt |
| Vollmacht der Firma | BEDINGT: Handelnder ist nicht selbst vertretungsberechtigt | BE: nötig, wenn sich die Vertretungsberechtigung nicht aus Gewerbeanmeldung oder Registerauszug ergibt; bei Adressänderung Vollmacht auf Firmenbogen mit rechtsverbindlicher Unterschrift |
| Online | – | Identifizierung über Organisationskonto (FZV § 20 Abs. 3); BMV: Unternehmenskonto mit ELSTER-Zertifikat |

### h) Vertretung durch Dritte / Zulassungsdienst

| Dokument | Einstufung | Beleg aus der Norm | Behördenabgleich (sinngemäß) |
|---|---|---|---|
| Vollmacht des Halters | ERFORDERLICH bei jeder Vertretung, außer Außerbetriebsetzung mit vollständigen Unterlagen | VwVfG § 14 Abs. 1 (Zitat oben); Ausnahme FZV § 16 Abs. 1 Satz 2 | Alle fünf. HH, M, K, S: im Original bzw. handschriftlich unterschrieben. BE: formlos, schriftlich. K-Unterl: muss Personalien beider Seiten, Angelegenheit und Datum enthalten; auch unter Eheleuten nötig |
| Ausweis des Vollmachtgebers | ERFORDERLICH; Original oder Kopie BEHÖRDENABHÄNGIG | Nicht in der FZV geregelt | HH-Neu, M, S: Kopie genügt (HH-Halter: lesbare Farbkopie). BE: Personaldokument des Vollmachtgebers, entbehrlich bei notarieller oder beglaubigter Vollmacht. K-Um: gültiges Ausweisdokument des Vollmachtgebers; K-Unterl verlangt Ausweise grundsätzlich im Original |
| Ausweis des Bevollmächtigten | ERFORDERLICH | – | Alle fünf; HH, M: im Original |
| Einverständniserklärung zur Bekanntgabe der Kfz-Steuerverhältnisse | ERFORDERLICH (rechtlich) bei Zulassungsvorgängen durch Dritte | KraftStG § 13 Abs. 2 Satz 7 und 8 (Zitat in Abschnitt 1) | M-Neu, M-Innen, M-Aussen, M-Wieder: ausdrücklich verlangt. BE, HH, K: auf den Seiten nicht eigens genannt (vermutlich im Vollmachtformular; nicht belegt) |
| Einverständnis zur Auskunft über Gebührenrückstände | BEHÖRDENABHÄNGIG (Landesrecht) | – | S-Neu, S-Halter, S-Umzug: Vollmacht muss dieses Einverständnis enthalten (Baden-Württemberg) |
| SEPA-Mandat des Halters | ERFORDERLICH, soweit der Vorgang ein Mandat verlangt | KraftStG § 13 Abs. 1 | K, S: Bevollmächtigter bringt das ausgefüllte Mandat mit. K-Unterl: Unterschriften von Kontoinhaber und Halter |
| Online über das Bürgerportal | BEHÖRDENABHÄNGIG, für Zulassungsdienste in der Regel nicht nutzbar | „Ein elektronischer Antrag erfordert eine sichere Identifizierung des Halters.“ (FZV § 20 Abs. 1) | HH-FAQ: Vorgänge per Vollmacht sind im Portal ausgeschlossen |
| Online über die Großkundenschnittstelle des KBA | BEDINGT: registrierter Großkunde | FZV §§ 33, 34, 37 (siehe Abschnitt 1) | BMV nennt Zulassungsdienstleister ausdrücklich als Zielgruppe |

---

## 3. Abweichungen zwischen Behörden (Kandidaten für „behördenabhängig / manuell prüfen“)

| Nr. | Punkt | Befund |
|---|---|---|
| 1 | **eVB bei Umzug ohne Halterwechsel** | Berlin: nicht gelistet. München: nur bei Halterwechsel. Hamburg: nur bei Kennzeichenwechsel. Köln, Stuttgart: immer gelistet. FZV § 30 Abs. 3 Satz 1 (online): nicht erforderlich. BMV-Seite führt die eVB für die Umschreibung ohne Halterwechsel dennoch auf |
| 2 | **SEPA-Mandat bei Umzug** | Berlin: entfällt bei beibehaltenem Kennzeichen. Hamburg, München, Köln, Stuttgart: gelistet. Bundesportal Bayern: bei Halter- oder Bezirkswechsel. FZV § 30 Abs. 3 Satz 1 (online): nicht erforderlich |
| 3 | **ZB II bei Umzug mit Kennzeichenmitnahme** | Berlin, Hamburg, Köln, Stuttgart: nicht nötig. München: ZB II ohne Einschränkung gelistet |
| 4 | **ZB II bei Wiederzulassung auf denselben Halter mit altem Kennzeichen** | FZV § 16 Abs. 2 Satz 3 und Köln: nicht nötig. Berlin, Hamburg, München, Stuttgart: ZB II gelistet |
| 5 | **HU-Nachweis: Prüfbericht oder Eintrag in ZB I** | Berlin, München, Köln: Bericht nur, wenn Fälligkeit nicht aus der ZB I hervorgeht (entspricht StVZO § 29 Abs. 10 Satz 4). Hamburg: Prüfbescheinigung, sobald eine HU schon einmal fällig war. Stuttgart: je nach Vorgang Bericht ohne Einschränkung (Wiederzulassung) oder nur bei neuem Kennzeichen unter Bedingungen |
| 6 | **HU-Nachweis bei reiner Adressänderung** | Hamburg verlangt ihn (Schalter und online). Berlin, Stuttgart: nicht gelistet |
| 7 | **Kaufvertrag** | Bei Halterwechsel von keiner der fünf Stadtbehörden im Regelfall verlangt. Hamburg: nur bei Wohnmobil-Neuzulassung sowie als Verfügungsnachweis bei verstorbenem Halter ohne Papiere. Bundesportal Bayern: Kaufvertrag oder anderer Verfügungsnachweis, falls nachzuweisen. Berlin: beim EU-Gebrauchtimport. Köln: beim Kurzzeitkennzeichen als möglicher Standortnachweis |
| 8 | **Meldebescheinigung** | Berlin, Hamburg: beim Reisepass ausdrücklich verlangt. München, Stuttgart, Köln (Umschreibung): nicht genannt; Wohnsitz muss aber gemeldet sein |
| 9 | **Ausweis des Vollmachtgebers** | Kopie genügt in Hamburg, München, Stuttgart. Berlin: entbehrlich bei notarieller oder beglaubigter Vollmacht. Köln: Ausweisdokument des Vollmachtgebers, Ausweise laut Übersichtsseite grundsätzlich im Original |
| 10 | **Firmennachweise** | Und/oder-Regel und Höchstalter verschieden: Hamburg 3 Monate, München 3 Jahre, Köln und Stuttgart ohne Altersangabe und mit Kopie, Berlin Original oder beglaubigte Kopie |
| 11 | **Einverständniserklärungen in der Vollmacht** | München: Kfz-Steuer-Auskunft. Stuttgart: Gebührenrückstände (Landesrecht). Übrige: nicht genannt |
| 12 | **SEPA-Formalien** | Köln: zwei Unterschriften. Hamburg: Original, bei Drittzahler dessen Ausweiskopie. München: bei reinen E-Fahrzeugen erst ab 10 Jahren |
| 13 | **Kennzeichenschilder mitbringen** | München: grundsätzlich immer, mit zwei Ausnahmen. Stuttgart: auch bei alten Plaketten oder schlechter Lesbarkeit. Übrige: nur bei Kennzeichenwechsel |
| 14 | **Minderjährige** | Köln lässt die Zulassung nur in engen Fällen zu und verlangt Erklärung beider Eltern oder des Vormunds. München verlangt bei Alleinsorge einen Sorgerechtsnachweis. Berlin: in Einzelfällen möglich |
| 15 | **CoC trotz Datenbankabruf** | FZV § 6 Abs. 4 Satz 3 lässt den elektronischen Abruf genügen; alle fünf Behörden listen das CoC-Papier trotzdem |
| 16 | **Online per Vollmacht** | Hamburg schließt es aus. Für die übrigen Portale nicht belegt |
| 17 | **Abmeldung auswärtiger Fahrzeuge** | Hamburg und München: möglich. Berlin online: nur Berliner Zulassungen |

Zwei Empfehlungen für die Regeltabelle, die sich daraus ergeben:

- Für die Punkte 1 bis 6 sollte die Regel getrennt nach „Kennzeichen bleibt“ und „neues Kennzeichen“ geführt werden, weil fast alle Abweichungen an dieser Bedingung hängen.
- Der rechtliche Mindeststand (Spalte „Beleg aus der Norm“) und die örtliche Praxis sollten als zwei Felder gespeichert werden. Sonst lässt sich später nicht erkennen, ob eine Behörde mehr verlangt als die FZV.

---

## 4. Formale Merkmale für Plausibilitätsprüfungen

### eVB-Nummer

| Merkmal | Befund | Quelle |
|---|---|---|
| Länge | 7 Stellen | BE-Neu u. a. (siebenstellige eVB-Nummer); eVB-Flyer |
| Zeichen | alphanumerisch | eVB-Flyer (KBA / GDV DL, 2008): 7-stelliger alphanumerischer Code |
| Genauer Zeichenvorrat, Bedeutung der ersten Stellen | **nicht belegt** | Das Datenformat legt das KBA fest (FZV § 49 Abs. 2 Satz 2); ein öffentliches Formatdokument wurde nicht gefunden |

Prüfvorschlag (abgeleitet): genau 7 Zeichen aus A–Z und 0–9, Eingabe ohne Beachtung der Groß-/Kleinschreibung. Die Gültigkeit selbst kann nur die Behörde über die Datenbank der Versicherer prüfen (FZV Anl. 11 Nr. 3).

### Fahrzeug-Identifizierungsnummer (FIN)

| Merkmal | Befund | Quelle |
|---|---|---|
| Länge | Die FIN nach DIN ISO 3779 „muss 17 Stellen haben; andere Fahrzeug-Identifizierungsnummern dürfen nicht mehr als 14 Stellen haben“ | StVZO § 59 Abs. 2 |
| Feld | E in ZB I und ZB II, maximal 17 Druckzeichen; Trenn- und Sonderzeichen vom Fabrikschild werden nicht übernommen | KBA-LF S. 8, 19 |
| Aufbau | WMI 3 Zeichen, VDS 6 Zeichen, VIS 8 Zeichen, davon die letzten 4 nur Ziffern; Großbuchstaben und arabische Ziffern | VO 19/2011 Anh. I Teil B Nr. 2.1–2.4 |
| Verbotene Buchstaben | I, O und Q | VO 19/2011 Anh. I Teil B Nr. 2.7 |
| Prüfziffer | Nationale Prüfziffer in Feld (3), Modulo-11-Verfahren. Entfällt, wenn die FIN selbst eine Prüfziffer an der 9. Stelle nach VO (EU) 2021/535 trägt; Feld (3) darf leer sein | KBA-LF S. 19, 32 |

Prüfvorschlag (abgeleitet): 17 Zeichen aus `[A-HJ-NPR-Z0-9]`, Stellen 14–17 Ziffern. Abweichungen nur als Warnung, weil ältere Fahrzeuge kürzere Nummern haben dürfen.

### Nummer der Zulassungsbescheinigung Teil II

| Merkmal | Befund | Quelle |
|---|---|---|
| Format | 8-stellige alphanumerische Nummer, von der Bundesdruckerei auf den Vordruck aufgebracht | KBA-LF S. 15 |
| Fundstellen | Auf der ZB II; zusätzlich in Feld (16) der ZB I (maximal 8 Druckzeichen) | KBA-LF S. 12, 37 |
| Sonderfall | Fahrzeuge ohne ZB II: in Feld (16) steht der 8-stellige Vermerk „ohne-ZF-“ | KBA-LF S. 37 |
| Verteilung Buchstaben/Ziffern | **nicht belegt** | – |

Nutzen: Feld (16) der ZB I muss mit der Nummer der vorgelegten ZB II übereinstimmen.

### Nummer der Zulassungsbescheinigung Teil I

| Merkmal | Befund | Quelle |
|---|---|---|
| Länge / Zeichen | 18 bis 20 Stellen aus Buchstaben, Ziffern und Sonderzeichen; maximal 20 Druckzeichen | KBA-LF S. 7, 13 |
| Aufbau | Unterscheidungszeichen – Merkmal (S Stadt, K Kreis, A andere) – Stelle (0–9 oder A–Z) – Ausstellungstag als Tag des Jahres / zweistelliges Jahr – laufende Nummer, täglich ab 00001. Beispiel aus dem Leitfaden: N-S-0-244/23-00001 | KBA-LF S. 14 |
| Weitere Nummern | Vordrucknummer und Druckstücknummer der Sicherheitsmarkierung sind eigene Nummern; die Druckstücknummer ist je ZB I einmalig | FZV § 13 Abs. 1, Anl. 6 Nr. 2 und 5. Format der Vordrucknummer **nicht belegt** |

Prüfvorschlag (abgeleitet): `^[A-ZÄÖÜ]{1,3}-[A-Z]-[0-9A-Z]-\d{3}/\d{2}-\d{5}$`. Der Tag des Jahres erlaubt den Abgleich mit dem Ausstellungsdatum; Feld I kann laut Leitfaden bei i-Kfz davon abweichen.

### Kennzeichen

| Merkmal | Befund | Quelle |
|---|---|---|
| Unterscheidungszeichen | „mit ein bis drei Buchstaben“; Umlaute kommen vor (Beispiel PLÖ) | FZV § 9 Abs. 1 Satz 2 Nr. 1; KBA-LF S. 14 |
| Erkennungsnummer | Ein oder zwei Buchstaben ohne Ä, Ö, Ü, dazu 1 bis 4 Ziffern (Gruppen A 1 bis ZZ 9999) | FZV Anl. 1 Nr. 1 und 2 |
| Gesamtlänge | „Mehr als acht Stellen … sind unzulässig.“ | FZV Anl. 4 Abschn. 1 Nr. 4 |
| Oldtimer „H“ | Kennbuchstabe H hinter der Erkennungsnummer, ohne Leerzeichen; einzeilig höchstens 7 Stellen ohne das H | FZV § 10 Abs. 1; Anl. 4 Abschn. 4 Nr. 4 |
| Elektro „E“ | Kennbuchstabe E hinter der Erkennungsnummer; Ausführung wie Oldtimerkennzeichen | FZV § 11 Abs. 2; Anl. 4 Abschn. 5a Nr. 1 und 6 |
| Saison | Betriebszeitraum in vollen Monaten, „mindestens zwei Monate und … höchstens elf Monate“; einzeilig höchstens 7 Stellen; E mit Saison höchstens 6 Stellen ohne das E. In den Papieren als (MM - MM) hinter dem Kennzeichen | FZV § 10 Abs. 3; Anl. 4 Abschn. 5 Nr. 4, Abschn. 5a Nr. 6; KBA-LF S. 15 |
| Kurzzeit | Erkennungsnummer nur Ziffern, beginnend mit „03“ oder „04“ | FZV § 42 Abs. 4 |
| Behördenfahrzeuge | Erkennungsnummer nur Zahlen, höchstens sechsstellig | FZV § 9 Abs. 1 Satz 7 |
| Feld | A, maximal 11 Druckzeichen; Bindestrich nur bei alten DIN-Kennzeichen | KBA-LF S. 7, 15 |

Prüfvorschlag (abgeleitet): `^[A-ZÄÖÜ]{1,3}[ -]?[A-Z]{1,2} ?[1-9]\d{0,3}[EH]?$`, dazu Summe der Buchstaben und Ziffern ohne E/H höchstens 8, mit E oder H höchstens 7. Dass die Zahl nicht mit 0 beginnt, ist aus den Gruppen der Anlage 1 abgeleitet, nicht ausdrücklich geregelt.

### HSN und TSN

| Merkmal | Befund | Quelle |
|---|---|---|
| HSN | Feld (2.1), Code zur Hersteller-Kurzbezeichnung, maximal 4 Druckzeichen. Ersatzwerte ohne KBA-Schlüssel: 0900/0901 (Kfz), 0800/0801 (Anhänger) | KBA-LF S. 10, 31 |
| TSN | Feld (2.2), „Code zu D.2 mit Prüfziffer“, maximal 9 Druckzeichen: Typ 3 Stellen, Variante/Version 5 Stellen, Prüfziffer 1 Stelle (Modulo 11). Unbekannt: 000 bzw. 00000, statt Prüfziffer ein Strich | KBA-LF S. 10, 31–32 |
| TSN alphanumerisch | **nicht belegt** (Beispiele im Leitfaden sind numerisch) | – |

Die im Versicherungsalltag genannte „TSN“ sind die ersten drei Stellen von Feld (2.2).

### Sicherheitscodes (i-Kfz)

| Träger | Format | Lage | Verwendung |
|---|---|---|---|
| ZB Teil I | „sieben Zeichen“; Groß- und Kleinbuchstaben ohne I, i, l, O, o, dazu Ziffern 0–9 | Rückseite, linkes Drittel, untere Hälfte rechts, oberhalb von Behördenbezeichnung und Unterschrift (FZV Anl. 6 Nr. 4 a, Nr. 6) | Besitznachweis der ZB I bei Abmeldung, Wiederzulassung, Halter- und Wohnsitzwechsel (FZV § 21 Abs. 2 Nr. 2, § 24 Abs. 2, § 29 Abs. 3, § 30 Abs. 2) |
| ZB Teil II | „zwölf alphanumerische[n] Zeichen“; Groß- und Kleinbuchstaben A–Z, Ziffern; 1. Zeichen kennzeichnet die Funktion, 12. Zeichen ist Prüfziffer nach Modulus 11 | Im freien Feld unter dem Feld „Datum (I)“ (FZV Anl. 8 Nr. 3 a, Nr. 4) | Besitznachweis der ZB II bei Erstzulassung, Halterwechsel, Wiederzulassung mit neuem Kennzeichen oder neuem Halter (FZV § 21 Abs. 2 Nr. 3, § 27 Abs. 4, § 29, § 30) |
| Stempelplakette | Sicherheitscode „drei Zeichen“, Zeichenvorrat wie ZB I; Druckstücknummer „acht Zeichen“, 1. Zeichen Großbuchstabe (Hersteller), 8. Zeichen Prüfziffer | Unter dem Wappen, verdeckt (FZV Anl. 5 Abschn. B Nr. 1) | Nachweis der Entstempelung bei Abmeldung und Kennzeichenwechsel (FZV § 21 Abs. 2 Nr. 1, § 24 Abs. 2) |

Wichtig für die Prüfung von Dokumentfotos: Unter der Abdeckung steht „Dokument nicht mehr gültig“ (FZV § 13 Abs. 1, § 14 Abs. 2). Ein freigelegter Code bedeutet ein entwertetes Dokument; ein Kennzeichen mit sichtbarem Plakettencode „gilt als ungestempeltes Kennzeichen“ (§ 21 Abs. 3). Codes gibt es auf der ZB I und den Plaketten seit 01.01.2015, auf der ZB II seit 01.01.2018 (BMV).

### Felder der Zulassungsbescheinigung Teil I (Auswahl, KBA-LF S. 7–13)

| Feld | Inhalt | max. Zeichen |
|---|---|---|
| ohne Nr. | Nummer der ZB I | 20 |
| A | amtliches Kennzeichen | 11 |
| B | Datum der Erstzulassung, TT.MM.JJJJ | 10 |
| C.1.1 / C.1.2 / C.1.3 | Name oder Firmenname / Vorname(n) / Anschrift des Halters | – |
| C.4c | Hinweis, dass der Inhaber nicht als Eigentümer ausgewiesen wird | – |
| D.1 / D.2 / D.3 | Marke / Typ, Variante, Version / Handelsbezeichnung | 25 / 25–35 / 25 |
| E | Fahrzeug-Identifizierungsnummer | 17 |
| F.1 / F.2 / G | technisch zulässige Gesamtmasse / im Mitgliedstaat zulässige Gesamtmasse / Leermasse | 6 / 6 / 11 |
| H | Gültigkeitsdauer; der Leitfaden beschreibt hier den Vermerk der Außerbetriebsetzung mit Datum | 10 |
| I | Datum dieser Zulassung | 10 |
| J | Fahrzeugklasse | 10 |
| K | Nummer der EG-Typgenehmigung oder ABE | 25 |
| P.1 / P.2 / P.3 | Hubraum / Nennleistung kW / Kraftstoffart | 5 / 10 / 30 |
| R / S.1 / T | Farbe / Sitzplätze / Höchstgeschwindigkeit | 15 / 3 / 3 |
| V.7 / V.9 | CO2 / Schadstoffklasse | 3 / 25 |
| (2) / (2.1) / (2.2) | Hersteller-Kurzbezeichnung / HSN / TSN mit Variante, Version, Prüfziffer | 25 / 4 / 9 |
| (3) | Prüfziffer zur FIN | 1 |
| (4) / (5) | Art des Aufbaus / Bezeichnung von Fahrzeugklasse und Aufbau | 10 / 60 |
| (14) / (14.1) | nationale Emissionsklasse / Code dazu | 30 / 6 |
| (16) | Nummer der ZB II | 8 |
| (21) / (22) | sonstige Vermerke / Bemerkungen und Ausnahmen | 25 / 378 |

Nur in der ZB II: C.3.x und C.6.x (Halter), Feld (1) Anzahl der Vorhalter (bei Neuzulassung 0, je Halterwechsel plus 1).

---

## 5. Unsicher / nicht belegt

1. **eVB-Nummer:** Zeichenvorrat, Aufbau (Versichererkennung) und Gültigkeitsdauer sind amtlich nicht belegt. Der einzige Beleg für „alphanumerisch“ ist ein Flyer von 2008. Die Kölner Seite zur Versicherungsbestätigung (https://www.stadt-koeln.de/service/produkte/00743/index.html) ist erkennbar veraltet und wurde nicht verwertet.
2. **FIN nach aktuellem EU-Recht:** Der Text der VO (EU) 2021/535 war bei EUR-Lex nicht abrufbar. Die Zeichenregeln (17 Stellen, kein I/O/Q) sind nur über die abgelöste VO (EU) Nr. 19/2011 in englischer Fassung und über StVZO § 59 belegt. Das Rechenverfahren der Prüfziffern (Anlagen 2 und 5 des KBA-Leitfadens) wurde nicht abgerufen.
3. **Nummer der ZB II:** nur „8-stellig alphanumerisch“ belegt, kein Muster.
4. **TSN:** ob Buchstaben zulässig sind, ist nicht belegt.
5. **Feldbilder der ZB I und ZB II:** Die Muster in FZV Anlage 6 und 8 sind Grafiken und wurden nicht ausgewertet. Die Feldliste stammt aus dem KBA-Leitfaden. In welchem Feld der ZB I der nächste HU-Termin steht, ist nicht belegt; die Behörden sprechen nur vom Eintrag im Fahrzeugschein.
6. **Identitätsnachweis:** Dass Personalausweis oder Reisepass mit Meldebescheinigung vorzulegen ist, steht nicht in der FZV, sondern nur auf den Behördenseiten.
7. **Minderjährige:** keine Rechtsnorm zur Einverständniserklärung gefunden; nur Behördenpraxis.
8. **Vollmacht am Schalter:** belegt über das VwVfG des Bundes. Die für kommunale Behörden geltenden Landesgesetze wurden nicht einzeln geprüft. FZV Anlage 12 (Vollmacht für die Großkundenschnittstelle) und § 12 FZV wurden nicht im Wortlaut abgerufen.
9. **Einverständniserklärung nach KraftStG § 13 Abs. 2:** Rechtlich Pflicht, aber nur München nennt sie ausdrücklich. Ob Berlin, Hamburg, Köln sie über ihr Vollmachtformular abdecken, ist nicht belegt (Formulare nicht geöffnet).
10. **Kaufvertrag bei Halterwechsel:** Keine der fünf Stadtbehörden verlangt ihn im Regelfall. Das schließt nicht aus, dass andere Behörden ihn verlangen; das Bundesportal (Bayern) nennt ihn bedingt.
11. **Änderungshistorie der FZV:** Die Paragraphenliste je Änderung stammt von buzer.de (nichtamtlich). Amtlich bestätigt ist nur der letzte Änderungsstand. Was die Änderungen von 2024 an § 6 und § 20 und von 2025 an §§ 8, 9, 10 und Anlage 4 inhaltlich bewirkten, wurde nicht einzeln geprüft.
12. **Auffälligkeit im Normtext:** FZV § 16 Abs. 1 Satz 6 und § 30 Abs. 4 Nr. 2 verweisen auf „§ 15 Absatz 5 Satz 3 Nummer 4“. Die Nummer 4 steht nach meiner Zählung in Satz 4. Das ist vermutlich ein Redaktionsversehen und ändert an den Unterlagen nichts.
13. **Widerspruch Bund:** Die BMV-Seite verlangt für die Online-Umschreibung ohne Halterwechsel eVB und SEPA sowie ZB I und ZB II mit Sicherheitscode. FZV § 30 Abs. 3 sagt für den Wohnsitzwechsel das Gegenteil. Welche Fassung die Portale umsetzen, ist nicht belegt.
14. **Region Hannover:** keine Unterlagenlisten auf der abgerufenen Seite. Niedersachsen ist damit nicht abgedeckt. Die Bundesportal-Seite für Sachsen-Anhalt ist von 2021 und nur als Nebenbeleg genannt.
15. **Stuttgart, Halterwechsel:** Die Seite enthält zwei unterschiedliche Aussagen zum HU-Nachweis (nur bei neuem Kennzeichen unter Bedingungen; zugleich immer bei Neuausstellung der ZB I). Bei Halterwechsel wird immer eine neue ZB I ausgestellt, also ist der Nachweis dort praktisch immer nötig.
16. **Nicht recherchiert:** Tageszulassung, Ausfuhr-, rote, grüne und Wechselkennzeichen, Oldtimer-Erstzuteilung, Leichtkrafträder und zulassungsfreie Fahrzeuge, Gebühren.
