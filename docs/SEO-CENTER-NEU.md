# Neues SEO Center für kfz-zulassungsprofis.de

Stand: 21.12.2026

## 1. Worum es geht

Ein zweites SEO Center neben dem bisherigen. Es arbeitet wie das SEO Center von qontex.de
(Vorbild), angepasst an diese Website:

- Es sucht Suchbegriffe, bewertet sie, plant Ratgeber-Artikel, lässt Claude Entwürfe schreiben,
  prüft sie und legt sie zur Freigabe vor.
- Online geht nur, was ein Mensch freigibt und mit „Jetzt veröffentlichen“ anklickt
  (`AUTO_PUBLISH=false`).
- Es schreibt nur Ratgeber-Artikel, keine Landingpages, und zwar nur in
  `inhalte/ratgeber.json`.
- Es wertet Google-Zahlen aus (Search Console), sobald der Zugang eingerichtet ist.

Das **bisherige Center** unter https://kfz-zulassungsprofis.de/seo/ und der Autopilot in
`seo-autopilot/` bleiben unverändert. Sie prüfen weiterhin Preise, Impressum, Servicezeiten und
Behördendaten. Das neue Center verweist im Bereich „Technik“ darauf.

| Ordner | Inhalt |
|---|---|
| `seo-center/` | Oberfläche und Webserver (Port 3720), Anmeldung, Einrichtung auf dem Server Teil 1 |
| `seo-intelligence/` | Agent: Module, Prüfregeln, Datenbank, Zeitplan, Einrichtung auf dem Server Teil 2 |
| `seo-intelligence/daten/` | Datenbank, Stand der Website, letzte Prüfung (nicht im Git) |

Nur Node-Bordmittel, keine Pakete, kein TypeScript-Lader. Läuft mit Node 22 und neuer.

## 2. Am Mac starten

Doppelklick auf `seo-center/SEO-Center-starten.command`, danach öffnet sich
http://127.0.0.1:3720. Zum Beenden das Terminal-Fenster schließen.

Beim ersten Mal im Reiter „Technik“ auf „Jetzt prüfen“ klicken. Die Prüfung liest robots.txt,
die Sitemap und jede Seite darin (etwa 800 Adressen), höchstens zwei gleichzeitig mit einer Pause
danach, und endet spätestens nach 25 Minuten. Sie ruft nur GET und HEAD ab und nie `/api/`,
`/analytics/`, `/seo/` oder `/_next/`. Ohne diese Prüfung kennt das Center die festen Ratgeber
nicht und lässt keinen Entwurf durch.

Befehle im Ordner der Website:

```
node seo-intelligence/lauf.mjs stand         Verbindungen, Kosten, Inhalte
node seo-intelligence/lauf.mjs pruefen       Live-Seite prüfen (ohne Claude, ohne Google)
node seo-intelligence/lauf.mjs taeglich      Tageslauf von Hand
node seo-intelligence/lauf.mjs woechentlich  Wochenlauf (schreibt bis zu zwei Entwürfe)
node seo-intelligence/lauf.mjs monatlich     Monatslauf
node --test "seo-intelligence/tests/*.test.mjs"   Tests (mit Suchmuster, Node 22 auf qx kennt keine Ordner)
```

Schlüssel am Mac gehören in `seo-intelligence/.env` (nicht im Git, siehe Abschnitt 5).

## 3. Wie ein Artikel entsteht

Suchbegriff → Idee → Briefing → Text → Prüfung → Korrektur → Bereit zur Freigabe → Freigegeben
→ Veröffentlicht. Abgelehnte Ideen bleiben mit Grund stehen.

- **Fakten** für Claude stehen in `seo-intelligence/prompts/kfz.mjs`. Servicezeiten liest das
  Center beim Lauf aus `config/betrieb.json`. Preise bekommt Claude nicht, Angaben mit dem
  Vermerk „offen“ auch nicht.
- **Schreibregeln**: Leser mit „Sie“, die Firma als „wir“; keine Preise, Beträge, Prozente;
  nie wie eine Behörde auftreten; keine erfundenen Kunden, Zahlen, Bewertungen, Studien; keine
  Garantien, Superlative, Zeitversprechen; nie den alten Namen; amtliche Regeln nur mit
  amtlicher Quelle; Beispiele als Beispiel kennzeichnen.
- **Prüfung**: Jeder Entwurf läuft durch `inhalte/ratgeber-regeln.mjs` der Website
  (`pruefeRatgeber`), dazu durch die Prüfungen des Centers (erfundene Aussagen, amtliche Regel
  ohne Quelle, Anweisungen an eine KI, unsichtbare Zeichen, Überschneidung mit vorhandenen Seiten,
  gestopfte Suchbegriffe) und einen Faktencheck durch Claude. Vor dem Veröffentlichen prüft das
  Center noch einmal gegen den aktuellen Stand der Website.
- **Freigabe** gilt nur für genau die Fassung, die zu sehen war. Jede Änderung danach braucht eine
  neue Freigabe.
- **Vorschau** wie bei Google: Titel mit „ | KFZ-Zulassungsprofis“, wenn er zusammen höchstens
  63 Zeichen hat (gleiche Rechnung wie `lib/seo.ts`).

## 4. Veröffentlichen

„Jetzt veröffentlichen“ trägt den Artikel in `inhalte/ratgeber.json` auf `main` ein: neu
anhängen oder den Eintrag mit derselben Adresse ersetzen, mit zwei Leerzeichen Einzug und
Zeilenende am Schluss. Commit „SEO Center: <Titel>“, Autor „SEO Center“ mit der neutralen Adresse
`seo-center@kfz-zulassungsprofis.de`. Danach baut der Ablauf der Website
(`.github/workflows/deploy.yml`) und lädt zu All-Inkl hoch. Die Seite ist in etwa 20 Minuten
online.

Dafür braucht der Server einen eigenen Deploy Key nur für `baco287/Zulassungsdienst` mit
Schreibrecht (Abschnitt 6). Am Mac ist Veröffentlichen aus (`SEO_VEROEFFENTLICHUNG=aus`).

## 5. Einstellungen

Umgebungsvariablen haben Vorrang vor `seo-intelligence/einstellungen.json`. Auf dem Server stehen
sie in `/etc/seo-kfz/env`, am Mac in `seo-intelligence/.env`. Nie ins Git.

| Variable | Bedeutung |
|---|---|
| `ANTHROPIC_API_KEY` | Claude-Schlüssel nur für dieses Center. Fehlt noch. Ohne ihn schreibt das Center nichts und sagt das |
| `SEO_GOOGLE_DIENSTKONTO` | Pfad zur Schlüsseldatei des Google-Dienstkontos. Fehlt er, steht „nicht verbunden“ |
| `PAGESPEED_SCHLUESSEL` | Ladezeiten über PageSpeed Insights (freiwillig) |
| `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORT` | Suchvolumen (freiwillig, kostet) |
| `SEO_KI_PROTOKOLL` | Pfad zu einem Zugriffsprotokoll für KI-Dienste. Bei All-Inkl gibt es keins, deshalb leer |
| `AUTO_PUBLISH` | nur genau `true` veröffentlicht Geplantes von selbst, Standard `false` |
| `SEO_VEROEFFENTLICHUNG` | `aus` (Standard), `github` (Server), `ordner` (nur Tests, mit `SEO_ZIELORDNER`) |
| `SEO_GIT_SCHLUESSEL` | Pfad zum Deploy Key. `SEO_GIT_ADRESSE` nur für Tests |
| `SEO_DATEN` | Ordner für Datenbank und Stand (Server `/var/lib/seo-kfz`) |
| `SEO_MODUS`, `SEO_NUR_LESEN`, `SEO_ROLLEN`, `SEO_PROXY_SCHLUESSEL` | Anmeldung und Rollen online (setzt das Einrichtungsskript) |
| `SEO_ZEITPLAN` | `1` zeigt den Zeitplan als eingeschaltet (setzt das Einrichtungsskript) |

**Zeitplan** (Europe/Berlin): täglich 6:15 Uhr Zahlen und Prüfung, montags 6:40 Uhr bis zu zwei
Entwürfe, am 2. des Monats 7:10 Uhr Monatsbericht.

**Kostenlimit** für Claude: 2 $ je Lauf, 4 $ am Tag, 30 $ im Monat. Wird es knapp, fragt das
Center gar nicht erst. Ein Artikel kostet beim Vorbild etwa 0,65 $.

## 6. Auf dem Server einrichten

**Stand 23.12.2026: eingerichtet.** Online unter https://seo.kfz-zulassungsprofis.de/ (A-Eintrag
`seo` → 178.104.204.155 im KAS w0216162, Zertifikat von Let's Encrypt erneuert sich selbst).
Benutzer `kfz` mit Rolle `freigabe`, Zugangsdaten nur am Mac in `seo-center/.zugang`.
Seit 23.12.2026 mit `AKTIVIEREN=1` ganz eingeschaltet: täglich 6:15 Uhr Zahlen und Prüfung,
montags 6:40 Uhr bis zu zwei Entwürfe, am 2. des Monats 7:10 Uhr (dieselben Zeiten wie bei
qontex.de auf demselben Server; die Läufe von qontex.de dauern Sekunden bzw. knapp 10 Minuten,
der Speicher reicht für beide). Online geht weiterhin nur, was freigegeben und angeklickt wird.
Das Ausgabenlimit der Claude-Organisation wurde dafür am 23.12.2026 von 50 $ auf 100 $ im Monat
erhöht; es gilt für alle Schlüssel der Organisation zusammen. Claude-Schlüssel
`kfz-seo-agent` (gültig bis 23.12.2027) in `/etc/seo-kfz/env`, Deploy Key „SEO Center auf qx
(seo.kfz-zulassungsprofis.de)“ mit Schreibrecht, Google-Schlüssel in
`/etc/seo-kfz/google-dienstkonto.json`. Sicherung von nginx vor der Einrichtung unter
`/root/nginx-sicherungen/` auf dem Server.

Die Skripte fassen nur eigene Dinge an: Benutzer `seo-kfz`, Ordner `/opt/seo-center-kfz/`,
`/var/lib/seo-kfz/`, `/etc/seo-kfz/`, `/var/backups/seo-kfz/`, die Dienste `seo-center-kfz`,
`seo-kfz@…`, die Zeitgeber `seo-kfz-taeglich`, `seo-kfz-woechentlich`, `seo-kfz-monatlich`,
`seo-kfz-sicherung`, `seo-center-kfz-neustart` und den eigenen nginx-Eintrag
`seo.kfz-zulassungsprofis.de`. Die Einträge der anderen Dienste auf dem Server bleiben unberührt.

Reihenfolge:

1. Diesen Stand auf `main` bringen (der Server holt den Code von dort, als Teilklon nur mit
   `seo-center/`, `seo-intelligence/`, `inhalte/` und `config/`).
2. Bei All-Inkl für die Domain einen A-Eintrag `seo` auf die Adresse des Servers anlegen.
3. Passwort-Hash am Mac bilden (`openssl passwd -apr1`) und Teil 1 ausführen:
   `ssh qx "SEO_HTPASSWD='<name>:<hash>' bash -s" < seo-center/server/einrichten.sh`.
   Das Skript prüft, ob der Name schon auf den Server zeigt, holt das Zertifikat mit certbot und
   startet das Center als reine Ansicht. Zugangsdaten nur in `seo-center/.zugang` am Mac.
4. Teil 2 ohne Schalter ausführen: `ssh qx 'bash -s' < seo-intelligence/server/einrichten.sh`.
   Es legt Einstellungen, Dienste und einen neuen Deploy Key an und zeigt dessen öffentlichen
   Teil. Diesen bei GitHub unter `baco287/Zulassungsdienst` → Settings → Deploy keys mit
   Schreibrecht eintragen. Der geheime Teil bleibt in `/etc/seo-kfz/github-schluessel`.
5. Schlüssel in `/etc/seo-kfz/env` eintragen (Claude, Google), `SEO_VEROEFFENTLICHUNG=github`
   setzen, Rollen in `SEO_ROLLEN`.
6. Teil 2 noch einmal mit `AKTIVIEREN=freigabe` (Freigeben und Schreiben online, kein Zeitplan)
   oder `AKTIVIEREN=1` (dazu der Zeitplan). Zurück auf nur Freigabe: wieder `AKTIVIEREN=freigabe`.

Sicherung der Datenbank jede Nacht um 3:50 Uhr nach `/var/backups/seo-kfz/` (je Wochentag eine
Datei).

## 7. Google Search Console

Property `https://kfz-zulassungsprofis.de/`. Seit 21.12.2026 hat das QonteX-Dienstkonto
`claude-seo@qontex-seo.iam.gserviceaccount.com` sich über die Site Verification API mit der Datei
`public/google653664523a9ca1a6.html` als Inhaber bestätigt (Weg wie bei qontex.de). Inhaber sind
damit das bisherige Konto info.deutschezulassung@gmail.com (Datei
`public/google6005d05511276b1a.html`), Sezers Google-Konto, qontexit@gmail.com und das
Dienstkonto. Beide Dateien nie löschen, sonst verliert das jeweilige Konto den Zugriff.

Die Schlüsseldatei des Dienstkontos kommt auf dem Server nach `/etc/seo-kfz/`, nur für das
Center lesbar, und `SEO_GOOGLE_DIENSTKONTO` zeigt darauf. Wird der Schlüssel je gesperrt oder
getauscht, auch dort ändern (er gilt ebenso für qontex.de und die Kardiologie-Seite). Bis dahin
zeigt das Center „nicht verbunden“ und erfindet keine Zahlen.

## 8. KI-Suche

- **Googles KI-Antworten**: Klicks und Impressionen aus der Search Console, sobald verbunden.
- **Aufbau je Seite**: kurze Antwort (bei Ratgebern der Kasten „Kurz gesagt“), Fragen, Quellen.
  Die festen Ratgeber der Website haben diesen Kasten bisher nicht und erscheinen deshalb mit
  „kurze Antwort fehlt“.
- **robots.txt**: Warnung, wenn ChatGPT, Claude oder Perplexity gesperrt sind.
- **Abrufe durch ChatGPT, Claude und Perplexity**: nicht verfügbar. Die Website liegt bei
  All-Inkl, dort gibt es kein eigenes Zugriffsprotokoll. Deshalb gibt es dazu keine Zahlen und
  keine Warnungen.

Ohne Claude-Aufrufe und ohne Kosten.

## 9. Offen

- Der Aufruf von Claude ist ohne Paket mit `fetch` gebaut und bisher nur gegen nachgestellte
  Antworten getestet. Beim ersten echten Entwurf das Protokoll ansehen.
- Wettbewerber: keine vorgegebene Liste. Das Center nimmt nur, was es selbst findet.
- Nur Deutschland. Andere Länder zählen nur in „alle Länder“.
- Die 19 festen Ratgeber haben keinen Kasten „Kurz gesagt“ und erscheinen in der KI-Suche mit
  „kurze Antwort fehlt“.
