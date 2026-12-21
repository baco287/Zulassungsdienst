# SEO Center für kfz-zulassungsprofis.de

Dashboard für das SEO Center der Zulassungs-Website. Gebaut nach dem Vorbild des SEO Centers von
qontex.de, angepasst an die Ratgeber-Artikel in `inhalte/ratgeber.json`. Einrichtung, Schlüssel,
Zeitplan und Kosten stehen in `../docs/SEO-CENTER-NEU.md`.

Das bisherige Center unter https://kfz-zulassungsprofis.de/seo/ (Preise, Impressum, Behördendaten)
bleibt, ebenso der Autopilot in `seo-autopilot/`. Beide werden hier nicht verändert.

## Starten am Mac

Doppelklick auf `SEO-Center-starten.command`. Der Browser öffnet http://127.0.0.1:3720.
Zum Beenden das Terminal-Fenster schließen. Am Mac ist man ohne Anmeldung mit allen Rechten
dabei, weil die Seite nur auf diesem Rechner erreichbar ist.

Beim ersten Start fehlt noch der Stand der Website. Im Reiter „Technik“ auf „Jetzt prüfen“
klicken (oder `node seo-intelligence/lauf.mjs pruefen`): Die Prüfung liest robots.txt, die
Sitemap und jede Seite darin, mit höchstens zwei Abrufen gleichzeitig und einer kurzen Pause
danach. Sie dauert deshalb einige Minuten. `/api/`, `/analytics/`, `/seo/` und `/_next/` werden
nie abgerufen.

## Was es zeigt

| Reiter | Inhalt |
|---|---|
| Übersicht | was auf eine Entscheidung wartet, Google-Zahlen (Deutschland, alle Länder), Empfehlungen, Verbindungen, Anfragen eintragen |
| Inhalte | jeder Ratgeber-Artikel mit Status, Briefing, Fassungen, Prüfbericht und Freigabe, Vorschau wie bei Google |
| Suchbegriffe | Bewertung mit Punkten und Begründung. Fehlende Werte heißen „unbekannt“ |
| KI-Suche | Klicks aus Googles KI-Antworten, Prüfung je Seite auf kurze Antwort, Fragen und Quellen. Abrufe durch ChatGPT, Claude und Perplexity: „nicht verfügbar“ (All-Inkl hat kein eigenes Protokoll) |
| Berichte | Wochen- und Monatsberichte |
| Technik | Befunde der eigenen Prüfung der Live-Seite, Knopf „Jetzt prüfen“, Hinweis auf das bisherige Center |
| Website | die Artikel aus `inhalte/ratgeber.json` und die festen Ratgeber der Website |
| Agent | Läufe, Protokoll, Kosten, Zeitplan, Start von Hand |

## Wer was darf

| Rolle | Rechte |
|---|---|
| Ansicht | alles lesen |
| Redaktion | Ideen anlegen, Briefings und Texte anstoßen, bearbeiten |
| Freigabe | zusätzlich freigeben, planen und veröffentlichen |

Online kommt der Name aus der Anmeldung von nginx, die Rolle aus `SEO_ROLLEN`
(Beispiel `chef=freigabe,team=redaktion,gast=ansicht`). Wer dort nicht steht, darf nur lesen.

## Online (vorbereitet, noch nicht eingerichtet)

Vorgesehen ist **https://seo.kfz-zulassungsprofis.de/** auf dem QonteX-Server, geschützt mit
Benutzername und Passwort. Die Zugangsdaten gehören nur auf den Mac in `seo-center/.zugang`
(nicht in Git).

Dienst `seo-center-kfz` (Benutzer `seo-kfz`, Klon unter `/opt/seo-center-kfz/repo`, Port 3720 nur
lokal). Ohne weitere Einrichtung ist es eine reine Ansicht (`SEO_NUR_LESEN=1`). Freigaben und
Zeitplan schaltet erst `seo-intelligence/server/einrichten.sh` mit `AKTIVIEREN=freigabe` oder
`AKTIVIEREN=1` ein. Die Reihenfolge der Einrichtung steht in `../docs/SEO-CENTER-NEU.md`.

Neuen Code holt der Dienst bei jedem Start; Neustart jede Nacht um 4:35 Uhr UTC
(`seo-center-kfz-neustart.timer`). Neues Passwort: am Mac mit `openssl passwd -apr1` einen Hash
bilden und `seo-center/server/einrichten.sh` mit `SEO_HTPASSWD='<name>:<hash>'` erneut aufrufen,
danach `seo-center/.zugang` anpassen.

## Wie es arbeitet

- Inhalte, Suchbegriffe, Läufe und Berichte liegen in der Datenbank des Agenten
  (`seo-intelligence/daten/seo.db`, nicht in Git). Server und Mac haben getrennte Daten.
- Der Stand der Website (Leistungen, feste Ratgeber) kommt aus der Sitemap der Live-Seite und
  liegt in `seo-intelligence/daten/website-stand.json`. Ohne diesen Stand geht kein Entwurf
  durch, damit kein fester Artikel überschrieben wird.
- Jeder Entwurf wird mit `inhalte/ratgeber-regeln.mjs` der Website geprüft, vor der Freigabe und
  noch einmal vor dem Veröffentlichen.
- Veröffentlichen trägt den Artikel in `inhalte/ratgeber.json` auf `main` ein (anhängen oder den
  Eintrag mit derselben Adresse ersetzen). Den Rest erledigt der Ablauf der Website.
- Jede schreibende Anfrage braucht die passende Rolle und muss von der eigenen Seite kommen.
