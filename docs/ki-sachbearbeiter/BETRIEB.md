# KI-Sachbearbeiter: Betrieb in einfachen Worten

Stand 02.12.2026. Aufbau und Festlegungen: `BAUPLAN.md`.

## Was er tut – und was nicht

Der KI-Sachbearbeiter sieht sich die Unterlagen an, die Kunden im Bestellformular hochladen, und
legt für jeden Auftrag eine Akte an:

- welche Dokumente da sind (Fahrzeugschein, Fahrzeugbrief, eVB, SEPA-Mandat, Vollmacht …),
- was darin steht (FIN, Kennzeichen, Halter, eVB-Nummer, IBAN …) – mit Fundstelle,
- was für den Vorgang noch fehlt, was unleserlich ist und was sich widerspricht,
- was als Nächstes zu tun ist.

Er entscheidet nichts. Er bestätigt keine Zulassung, erklärt kein Dokument für gültig, sendet keine
Nachricht an Kunden und löst keine Zahlung aus. Jede Pflichtunterlage und jede wichtige Angabe
bestätigt ein Mitarbeiter am Original; erst dann lässt sich die Vorprüfung abschließen. Was die KI
erkannt hat, gilt bis dahin nur als „erkannt“.

**Ausweise liest er nie aus.** Er erkennt nur, dass einer dabei ist. **Sicherheitscodes schreibt er
nie ab** – er meldet nur, ob einer freigelegt ist.

## Wo er zu finden ist

`https://kfz-zulassungsprofis.de/assistent/sachbearbeiter/` – derselbe Login wie der E-Mail-Assistent
(`/assistent/`) und das Analytics-Dashboard. Beim ersten Öffnen fragt die Seite nach Ihrem Namen:
Er steht im Protokoll jeder Akte, die Sie öffnen oder bearbeiten.

## Die zwei Schalter (beide ausgeliefert: aus)

| Schalter | Aus | An |
|---|---|---|
| **Annahme** | Alles wie bisher: Aufträge kommen nur als E-Mail, auf dem Webspace wird nichts gespeichert. | Von jedem Auftrag aus dem Formular wird zusätzlich eine verschlüsselte Kopie für die Vorprüfung abgelegt. |
| **KI-Auswertung** | Akten entstehen (wenn die Annahme an ist), werden aber nicht ausgelesen – Bearbeitung von Hand. | Unterlagen (außer Ausweisen) gehen zum Ablesen an Claude. |

Beide lassen sich jederzeit wieder ausschalten. Not-Aus für alles: die Datei `STOP` im Datenordner
(gilt auch für den E-Mail-Assistenten).

**PDF-Dateien** haben einen eigenen Schalter unter Einstellungen → Datenschutz, ausgeliefert: aus.
Fotos gehen zuerst als winziges Kleinbild durch den Ausweis-Vorfilter; für PDFs gibt es das nicht –
eine PDF geht ganz an die KI oder gar nicht. Ausgeschaltet erscheinen PDFs unter „Mitarbeiter prüft“
und werden von Hand bearbeitet (ansehen lassen sie sich immer). Eingeschaltet werden auch PDFs
ausgelesen; steckt in einer PDF ein eingescannter Ausweis, bekommt die KI ihn dann zu sehen
(ausgelesen und gespeichert wird er auch dann nicht).

## Ausprobieren ohne Kundendaten

Unter **Einstellungen → Ausprobieren ohne Kundendaten**:

1. **Selbsttest starten** – prüft Ablage, Verschlüsselung, Bildaufbereitung, Regeln, Verbindung zu
   Claude und den Zeitauftrag. Kostet nichts.
2. **KI-Auswertung** oben einschalten (die Annahme bleibt aus).
3. **Testauftrag anlegen** – sieben gezeichnete Musterdokumente („Muster – kein echtes Dokument“)
   mit einem eingebauten Widerspruch (eine FIN weicht in einem Zeichen ab) und einer fehlenden
   Vollmacht. Kostet rund einen Cent.
4. Unter **Aufträge** die Akte öffnen und durchspielen: Widerspruch ansehen, Angabe berichtigen,
   Kernangaben mit „Stimmt“ bestätigen, bei jedem Dokument „Dokumentart stimmt“ wählen, den Ausweis
   als „Am Original geprüft“ vermerken, die fehlende Unterlage mit „Erledigt …“ abhaken, abschließen.
5. Die Akte am Ende über „Akte und Dokumente löschen“ entfernen.

## Vor dem Echtbetrieb (bevor die Annahme eingeschaltet wird)

Mit der Annahme ändert sich, wie mit Kundenunterlagen umgegangen wird. Vorher muss stimmen:

1. **Datenschutzerklärung und Seite „Datensicherheit“** beschreiben, dass hochgeladene Unterlagen
   befristet und verschlüsselt auf dem Webspace liegen und – außer Ausweisen – von einem
   KI-Dienst ausgelesen werden (Empfänger, Übermittlung in die USA, Löschfrist, kein automatischer
   Entscheid). Heute steht dort, dass Unterlagen nicht auf dem Webserver gespeichert werden.
2. **Verträge mit Anthropic** geprüft und abgelegt: Commercial Terms und
   Auftragsverarbeitungsvertrag (mit Standardvertragsklauseln); Verarbeitung in den USA dokumentiert.
3. **Verzeichnis der Verarbeitungstätigkeiten** und Löschkonzept ergänzt; Aufbewahrungsfrist unter
   Einstellungen passend gewählt.
4. **Auftragsverarbeitung mit dem Hoster** deckt die Ablage ab.
5. **Schlüssel für die Akten** als GitHub-Secret `AKTEN_SCHLUESSEL` hinterlegt (64 Hex-Zeichen) und
   sicher verwahrt – ohne ihn sind abgelegte Dokumente nicht mehr lesbar. Ohne das Secret legt der
   Server selbst einen Schlüssel im Datenordner an; das ist schwächer.
6. **Testauftrag** sauber durchgelaufen, Selbsttest ohne rote Punkte.
7. **Limits** unter Einstellungen gesetzt; im Arbeitsbereich bei Anthropic ist ein Ausgabenlimit
   eingestellt.
8. **Entschieden, ob PDF-Dateien an die KI gehen** (Einstellungen → Datenschutz, ausgeliefert: aus)
   – und die Datenschutzerklärung passt zu dieser Entscheidung.
9. Wer mit der Oberfläche arbeitet, kennt die Regel: **gelesen ist nicht geprüft.**

Das Einschalten der Annahme verlangt deshalb eine ausdrückliche Bestätigung im Dialog.

## Tägliche Arbeit

**Aufträge** zeigt die Listen: Neu · Noch nicht analysiert · Vorgeprüft · Unvollständig · Mit
Widerspruch · Mitarbeiter prüft · Abgeschlossen. Ein Auftrag kann in mehreren Listen stehen.

In der Akte, von oben nach unten:

- **Empfohlene nächste Schritte** – die Reihenfolge, in der man die Akte abarbeitet.
- **Widersprüche** – zwei Dokumente nennen etwas Verschiedenes (z. B. die FIN). Meist ist ein
  Zeichen falsch gelesen: unten beim Dokument berichtigen, dann verschwindet der Widerspruch. Ist die
  Abweichung in Ordnung, „Als geklärt markieren“ und kurz notieren, warum.
- **Unterlagen** – was der Vorgang braucht. „Fehlt“ heißt: nicht hochgeladen. „Erkannt – noch nicht
  bestätigt“ heißt: Die KI hat das Dokument erkannt, aber noch kein Mitarbeiter hat es angesehen.
  Liegt die Unterlage auf anderem Weg vor (WhatsApp, Post), ist sie am Original geprüft oder in
  diesem Fall nicht nötig: „Erledigt …“ mit kurzer Notiz. „Manuell zu prüfen“ heißt: hängt von der
  Behörde oder vom Einzelfall ab – oder es ist ein Ausweis, den niemand automatisch liest.
- **Dokumente und gelesene Angaben** – links das Dokument (vergrößern, drehen), rechts die Angaben.
  - **Dokumentart stimmt** bestätigt, dass das Dokument wirklich das ist, was die KI erkannt hat.
    Beim Ausweis heißt der Knopf **Am Original geprüft**.
  - **Stimmt** bestätigt eine Angabe unverändert.
  - Einen Wert ändern und **Speichern** berichtigt ihn; der von der KI gelesene Wert bleibt sichtbar.
  - **Steht nicht drauf** erledigt eine Angabe, die die KI nicht lesen konnte und die auf dem
    Dokument wirklich fehlt. (Steht sie drauf: einfach eintragen und speichern.)
  - Gelb hinterlegt: unsicher gelesen oder formal unplausibel – bitte besonders genau vergleichen.
  - Falsche Dokumentart: oben am Dokument umstellen. Nicht erkannt: Dokumentart festlegen und die
    Angaben von Hand eintragen. Angaben, die dabei entfallen, stehen mit ihrem Wert im Protokoll.
- **Angaben im Überblick** – braucht der Vorgang eine Angabe (z. B. die FIN) und steht sie auf
  keinem Dokument bestätigt, lässt sie sich hier mit „Erledigt …“ und einer Notiz abhaken, wenn sie
  auf anderem Weg bekannt ist.
- **Abschluss** – erst möglich, wenn nichts mehr wartet oder gescheitert ist, kein Widerspruch offen
  ist, keine Pflichtunterlage fehlt, **jede Pflichtunterlage von einem Mitarbeiter bestätigt** ist
  (der Ausweis am Original geprüft) und FIN, Kennzeichen, eVB, IBAN und Dokumentnummer bestätigt
  sind. Was noch offen ist, steht dort als Liste.
- **Protokoll** – wer wann geöffnet, bestätigt, geändert hat.

**Wann ein neuer Auftrag erscheint:** Sobald jemand diese Seite öffnet (oder offen hat), holt sie
neue Aufträge selbst ab – das dauert einige Sekunden, dann stehen sie in der Liste. Zusätzlich läuft
ein Zeitauftrag bei GitHub; der ist zwar auf „alle fünf Minuten“ gestellt, wird von GitHub aber nur
einige Male am Tag gestartet. Verlassen Sie sich also nicht darauf: Die E-Mail mit dem Auftrag kommt
sofort, die Akte erscheint, wenn jemand die Seite öffnet – spätestens beim nächsten Zeitauftrag.

Kommen zu einem Auftrag Unterlagen nach (über „Unterlagen nachreichen“ mit der Referenz), landen sie
in derselben Akte, eine abgeschlossene Prüfung öffnet sich wieder, und die Löschfrist lässt
mindestens eine Woche Zeit zum Bearbeiten.

## Wenn die KI nicht läuft

Ist die KI aus, ein Limit erreicht, der Schlüssel abgelehnt oder Anthropic nicht erreichbar,
bleiben die Dateien in der Akte liegen und der Auftrag steht unter „Noch nicht analysiert“. Die
Dokumente lassen sich trotzdem ansehen; Dokumentart und Angaben trägt man dann von Hand ein. Wer
an einer wartenden Datei etwas von Hand einträgt, übernimmt sie damit: Sie gilt als „von Hand
geprüft“ und geht nicht mehr an die KI (sonst würde die spätere Auswertung die Einträge ersetzen).
Alles andere holt die KI von selbst nach, sobald sie wieder läuft. Dem Kunden geht dabei nichts
verloren – sein Auftrag liegt wie immer im Postfach.

## Kosten

Unter **Kosten**: Verbrauch heute und im Monat, je Datei und je Auftrag, nach Zweck und Modell,
daneben der Verbrauch des E-Mail-Assistenten (dasselbe Guthaben). Richtwert aus dem Modelltest:
rund 0,12 Cent je Dokument mit Claude Haiku 5.5, ein Auftrag mit acht Unterlagen also etwa einen
Cent. Das Nachlesen mit dem genaueren Modell kostet je Datei rund einen Cent zusätzlich und greift
nur bei unsicheren Kernangaben.

Die Dokumentenprüfung hat eigene Limits (Standard 5 USD im Monat, 1 USD am Tag) und zählt nicht auf
die Limits des E-Mail-Assistenten.

## Löschen

- Jede Akte trägt ihr Löschdatum (Standard: 30 Tage nach Eingang, spätestens 7 Tage nach Abschluss).
  Dann verschwinden Dokumente, Angaben und Korrekturen vollständig; übrig bleiben Kostenzahlen und
  Protokollzeilen ohne Inhalt.
- **Akte und Dokumente löschen** in der Akte entfernt sie sofort.
- Die E-Mail mit dem Auftrag im Postfach bleibt davon unberührt.

## Technik in Kürze

| Was | Wo |
|---|---|
| Abholen beim Öffnen der Seite | Die Oberfläche stößt den Lauf selbst an, sobald etwas bereitliegt (Aktion `abholen`, höchstens alle 30 Sekunden) |
| Zeitauftrag | `.github/workflows/assistent-abruf.yml` ruft nach dem Postfach in einem eigenen Schritt `assistent/sachbearbeiter/lauf.php` – auch dann, wenn der Abruf des Postfachs gescheitert ist. Geplant alle 5 Minuten; GitHub startet ihn tatsächlich nur einige Male am Tag (Stand 02.12.2026: alle 6 bis 19 Stunden). Wer es zuverlässig alle paar Minuten braucht, richtet beim Hoster einen Cronjob auf dieselbe Adresse ein. |
| Regeln, welche Unterlagen ein Vorgang braucht | `public/assistent/intern/sachbearbeiter/anforderungen.json`, Nachweise in `ANFORDERUNGEN.md` |
| Kostenlose Tests | `php tests/sachbearbeiter/regeln-test.php` (laufen bei jeder Veröffentlichung) |
| Modelltest mit echten Aufrufen | `php tests/sachbearbeiter/modell-test.php` (von Hand, rund 2 Cent) |
| Lokale Vorschau ohne Kosten | `KZP_ASSISTENT_DIR=<Ordner> php tests/sachbearbeiter/vorschau-fuellen.php` |
| Schlüssel für die Akten | GitHub-Secret `AKTEN_SCHLUESSEL` (erzeugen: `openssl rand -hex 32`) |

## Fehlerfälle

| Anzeige | Bedeutung | Was tun |
|---|---|---|
| „Wartet – die KI-Auswertung ist ausgeschaltet“ | Schalter aus | einschalten oder von Hand bearbeiten |
| „Wartet – das Tageslimit/Monatslimit ist erreicht“ | eigenes Limit erreicht | von Hand bearbeiten oder Limit anheben |
| „Wartet – die KI ist … gesperrt“ | Schlüssel abgelehnt oder Ausgabenlimit bei Anthropic | Selbsttest; Schlüssel bzw. Limit bei Anthropic prüfen |
| „Die automatische Auswertung ist mehrfach gescheitert“ | drei Fehlversuche | „Neu auswerten“ oder von Hand prüfen |
| „Die Verarbeitung dieser Datei ist mehrfach abgebrochen“ | die Datei hat den Server dreimal überfordert (sehr groß oder beschädigt) | Original herunterladen und von Hand prüfen |
| „Das Bild ist zu groß für die automatische Auswertung“ | mehr Bildpunkte, als in den Arbeitsspeicher des Servers passen | von Hand prüfen; der Selbsttest nennt die Grenze |
| „PDF-Dateien werden nicht an die KI gegeben“ | Schalter unter Einstellungen → Datenschutz ist aus | von Hand prüfen – oder Schalter einschalten und „Neu auswerten“ |
| „Die Seitenzahl der PDF lässt sich nicht bestimmen“ | ungewöhnlich aufgebaute PDF | von Hand prüfen |
| „Das Format (HEIC) kann der Server nicht umwandeln“ | iPhone-Format ohne Umwandlung | Original herunterladen und von Hand prüfen |
| „… enthält Text, der sich an die KI richtet“ | jemand hat versucht, die Auswertung zu beeinflussen | Datei besonders genau prüfen |
| Selbsttest „Zeitauftrag“ rot | seit über einem Tag kam kein Lauf von GitHub an – oder ein Lauf ist nicht zu Ende gelaufen | Workflow „KI-Assistent – Postfach abrufen“ bei GitHub ansehen; solange er ausfällt, wird nur abgeholt und gelöscht, wenn jemand die Seite öffnet. Betroffene Dateien stehen nach drei Anläufen unter „Mitarbeiter prüft“ |
