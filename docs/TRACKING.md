# Webanalyse und Conversion-Tracking

## 0. Eigene Webanalyse (seit 22.11.2026, aktiv)

Dasselbe System wie bei Volt-Gas (Tarifrechner: `js/tracking.js` → `/vg/track` →
`analytics.html`), nachgebaut für den PHP-Webspace bei all-inkl. Keine externen Dienste,
keine Cookies, kein Banner.

**Dashboard:** https://kfz-zulassungsprofis.de/analytics/ (Login, siehe unten)
mit Übersicht, Conversion-Funnel, Auftrags-Assistent, Besucher & Kampagnen,
Kontakte & Anfragen und Berichten (Zeitraumvergleich, Kundenwege, Seiten,
Leistungen, Skriptfehler, CSV-/JSON-Export).

| Teil | Datei |
|---|---|
| Erfassung im Browser | `lib/eigeneAnalyse.ts` (eingebunden über `components/Analytics.tsx` und `track()` in `lib/analytics.ts`) |
| Annahme auf dem Server | `public/api/track.php` (Origin-Prüfung, Bot-Filter, 120 Ereignisse/Min. je Anschluss) |
| Gemeinsame Regeln | `public/api/analytics-lib.php` (Ereignisliste, Funnel-Stufen, Speicher, Login) |
| Server-Bestätigung | `public/api/auftrag.php` → `order_confirmed_server` / `order_failed_server` nach Antwort des Mailservers |
| Dashboard | `public/analytics/index.php` + `dashboard.html`, Daten aus `public/analytics/daten.php` |
| Login beim Deploy | `scripts/analytics-zugang.mjs` (GitHub-Secrets `ANALYTICS_USER`, `ANALYTICS_PASSWORD`) |

**Einrichtung (einmalig):** In GitHub → Settings → Secrets and variables → Actions die
Secrets `ANALYTICS_USER` und `ANALYTICS_PASSWORD` (mind. 10 Zeichen) anlegen. Beim
nächsten Deploy schreibt der Workflow daraus `api/analytics-zugang.php`. Ohne Secrets
werden Besuche trotzdem erfasst, das Dashboard meldet nur „Zugang nicht eingerichtet“.
Prüfen, ob der Server speichern kann: `https://kfz-zulassungsprofis.de/api/track.php?check`
→ `{"sqlite":true,"speicher":true}`.

**Speicher:** SQLite-Datei `analytics-daten/analytics.sqlite` in der Kontowurzel des
Webspace, also neben dem Domain-Ordner wie `formular-protokoll/`. Der Deploy
(`lftp mirror --delete`) fasst sie nicht an; per URL ist sie nicht erreichbar. Keine
MySQL-Datenbank im KAS nötig. Ereignisse älter als 760 Tage werden automatisch gelöscht.

**Funnel-Stufen** (eine Session zählt mit ihrer höchsten Stufe):
1 Website besucht · 2 Preise angesehen (`price_box_view`) · 3 Interesse (`cta_click`,
`service_selected`, `tool_used`) · 4 Auftragsseite geöffnet · 5 Assistent begonnen ·
6 letzter Schritt · 7 Absenden geklickt · 8 Auftrag gesendet. Maßgeblich für
„Aufträge zugestellt“ ist die Server-Bestätigung, nicht das Browser-Ereignis.
WhatsApp-, Telefon- und Mail-Klicks zählt das Dashboard getrennt als Kontakte. Ein Klick ist keine Anfrage:
Ob daraus eine Nachricht oder ein Anruf wurde, sieht die Auswertung nicht.

**Testaufträge:** In Name oder Nachricht das Wort „Testauftrag“ (oder „Testbestellung“) schreiben. Der Server
kennzeichnet die Zustellung, und das Dashboard blendet den ganzen Besuch aus (`kzp_db_ohne_tests()` in
`public/api/analytics-lib.php`). Gelöscht wird nichts. Die E-Mail kommt trotzdem an.

**Unterschiede zu Volt-Gas (bewusst):**
- Sitzungskennung nur im Arbeitsspeicher des Tabs, nicht im `sessionStorage`, und kein
  90-Tage-Herkunftscookie (`vg_attr`). Damit wird nichts auf dem Gerät gespeichert.
  Folge: Ein Neuladen der Seite beginnt eine neue Sitzung, und die Herkunft gilt nur für
  den jeweiligen Besuch (kein „First Touch“ über mehrere Tage).
- Keine IP-Adressen in der Datenbank (Volt-Gas: gesalzener Hash); für die Drosselung nur
  ein HMAC je Minute, der nach zwei Minuten gelöscht wird.
- Keine Referenznummern in der Analyse (Volt-Gas speichert die Auftragsnummer).
- Speicher SQLite statt MariaDB, weil die Website statisch auf all-inkl läuft.

**Schalter:** im Produktions-Build an, in der GitHub-Pages-Vorschau und bei `npm run dev`
aus. `NEXT_PUBLIC_EIGENE_ANALYSE=0` schaltet ab, `=1` erzwingt (lokale Tests).

**Lokal testen:** `NEXT_PUBLIC_EIGENE_ANALYSE=1 npm run build`, dann
`KZP_ANALYTICS_DIR=/tmp/kzp-analyse php -S localhost:8080 -t out` und eine Datei
`out/api/analytics-zugang.php` mit `<?php return ['user' => '…', 'pass' => '…'];` anlegen.

Die Datenschutzerklärung (Abschnitt 2a) beschreibt die Messung automatisch, solange sie
aktiv ist. Vor dem Livegang trotzdem rechtlich prüfen lassen.

---

Stand der folgenden Abschnitte: 03.11.2026. Plausible, Matomo und Google Ads sind
weiterhin **aus** und werden per Umgebungsvariablen beim Build eingeschaltet
(GitHub → Settings → Secrets and variables → Actions → Variables, dann im Workflow an den
Build-Schritt durchreichen).

## 1. Cookielose Reichweitenmessung (optional, zusätzlich)

| Variante | Variablen | Einwilligung nötig? |
|---|---|---|
| Plausible (Cloud, EU) | `NEXT_PUBLIC_ANALYTICS_PROVIDER=plausible`, `NEXT_PUBLIC_PLAUSIBLE_DOMAIN=kfz-zulassungsprofis.de` | nein (keine Cookies) |
| Matomo selbst gehostet auf all-inkl | `NEXT_PUBLIC_ANALYTICS_PROVIDER=matomo`, `NEXT_PUBLIC_MATOMO_URL=https://kfz-zulassungsprofis.de/matomo/`, `NEXT_PUBLIC_MATOMO_SITE_ID=1` | nein (Modus `disableCookies`) |

Die Datenschutzerklärung zeigt den passenden Abschnitt automatisch an
(`app/datenschutz/page.tsx`, Abschnitt 2a). Vor dem Einschalten trotzdem
rechtlich prüfen lassen.

**CSP anpassen** (`public/.htaccess`): bei Plausible-Cloud `https://plausible.io`
in `script-src` und `connect-src` ergänzen. Bei Matomo auf der eigenen Domain
ist keine Änderung nötig.

## 2. Google Ads Conversion-Tracking (aktiv seit 21.12.2026)

Konto 863-777-3425 (Login info@kfz-zulassungsprofis.de). Conversion „Auftrag gesendet“, Kategorie Kauf,
fester Wert 89 € (die Website schickt keinen Betrag mit), Zählung „Jede“.
Im Live-Build gesetzt (`.github/workflows/deploy.yml`): `NEXT_PUBLIC_GADS_ID=AW-18648490191`,
`NEXT_PUBLIC_GADS_LABEL_ORDER=_FXiCPeoz9EdEM_BpbxF`. In der GitHub-Pages-Vorschau bewusst nicht gesetzt.
Den allgemeinen Google-Tag (GTM-M8NM9M8K) aus dem Ads-Konto **nicht** einbauen: er lädt ohne Einwilligung.

- Lädt **nur nach Einwilligung** im Banner (`components/Analytics.tsx`).
- Ablehnen ist gleichwertig zum Zustimmen gestaltet.
- Widerruf über den Button in der Datenschutzerklärung.
- CSP in `public/.htaccess` ist ergänzt (script-src, img-src, connect-src, frame-src für td.doubleclick.net).
- **Keine Kampagne wird dadurch gestartet.** Kampagnen und Budgets nur nach
  ausdrücklicher Freigabe der Geschäftsführung.

## 2a. Google Ads: Einwilligungssignale, „Auftrag bezahlt“ und Klick-Kennung (vorbereitet)

Code: `lib/googleAds.ts`. Alles lädt und meldet nur nach „Einverstanden“ im Hinweisfenster.

| Baustein | Stand | Schalter beim Build |
|---|---|---|
| Einwilligungsmodus Version 2, einfache Variante: Das Tag setzt zuerst alle Signale auf „denied“ und gibt nach der Zustimmung `ad_storage` und `ad_user_data` frei. `ad_personalization` bleibt „denied“, weil das Fenster nur nach der Messung fragt. | immer, sobald `NEXT_PUBLIC_GADS_ID` gesetzt ist | – |
| Meldung „Auftrag bezahlt“ auf `/auftrag/bezahlt/`: erst wenn der eigene Server die Zahlung bei Stripe bestätigt hat (Stand „bezahlt“, nicht „wartet“). An Google gehen Betrag, Währung und die Auftragsnummer als `transaction_id`, sonst nichts. Je Auftrag nur einmal (Merker im Gerätespeicher, zusätzlich verwirft Google doppelte `transaction_id`). | aus | `NEXT_PUBLIC_GADS_LABEL_PAID` = Conversion-Label |
| Klick-Kennung (`gclid`, `gbraid`, `wbraid`): Die Seite liest sie aus der Adresse und schreibt sie erst nach der Zustimmung für 90 Tage in den Gerätespeicher; bei „Ablehnen“ wird sie verworfen. Mit einer Online-Bestellung geht sie an `api/auftrag.php` und liegt dort zur Auftragsnummer (`zahlung-speicher.php`, Tabelle `klick`, höchstens 100 Tage). Sie geht weder an Stripe noch in eine E-Mail. | aus | `NEXT_PUBLIC_GADS_KLICK=1` |
| Protokoll `zahlung-daten/ads-bezahlt.csv` außerhalb des Web-Ordners: Der Stripe-Rückruf schreibt bei „Bezahlt“ und bei voller Erstattung eine Zeile, aber nur, wenn zur Auftragsnummer eine Klick-Kennung liegt. Spalten: Zeit, Stand, Auftragsnummer, Betrag, Leistung, Art und Wert der Kennung, Zeit des Klicks, Kampagne, Anzeigengruppe, Keyword. Zeilen älter als 400 Tage fallen weg. Keine Namen, Kontakt- oder Fahrzeugdaten. | schreibt nur, wenn der Browser eine Kennung mitschickt | folgt aus `NEXT_PUBLIC_GADS_KLICK` |
| Schmale Einwilligungsleiste für Besucher, die mit diesem Seitenaufruf über eine Google-Anzeige kommen: Das große Fenster verdeckt am Handy Preis und Bestellknopf. Die feste Handy-Leiste rückt über die Einwilligungsleiste. | immer | – |

**Vor dem Einschalten:** Conversion-Aktion „Auftrag bezahlt“ im Ads-Konto anlegen (Kategorie Kauf, Zählung „Eine“,
unterschiedliche Werte) und das Label eintragen; die bisherige Aktion „Auftrag gesendet“ auf sekundär stellen. Die
Datenschutzerklärung zeigt die zugehörigen Absätze von selbst, sobald ein Schalter an ist; ihr Wortlaut ist vorher
rechtlich zu prüfen. Tests: `php tests/bestellung/regeln-test.php` (Abschnitt „Google-Anzeige“).

## 3. Erfasste Ereignisse

| Ereignis | Auslöser | Eigenschaften |
|---|---|---|
| `cta_click` | Klick auf „Jetzt Fahrzeug zulassen“ u. ä. | `position`, `page`, `service` |
| `whatsapp_click` | Klick auf einen WhatsApp-Button | `position`, `page` |
| `phone_click`, `email_click` | Klick auf Telefon/E-Mail | `position` |
| `order_start` | erste Interaktion im Anfrage-Assistenten | `service` |
| `service_selected` | Leistung gewählt (Formular, Deeplink, Preisrechner, Kennzeichen-Auswahl der Startseite `hero_schild`) | `service`, `position` |
| `order_step` | nächster Schritt im Assistenten | `step`, `service` |
| `order_abandon` | Seite verlassen, nachdem der Assistent begonnen wurde | `step` |
| `order_submitted` | Anfrage erfolgreich übermittelt | `service`, `method` |
| `documents_uploaded` | Unterlagen nachgereicht | `method` |
| `payment_redirect` | Weiterleitung zur Zahlungsseite | `service`, `position` |
| `payment_returned`, `payment_cancelled` | Rückkehr von der Zahlungsseite, mit oder ohne Abschluss | `reason` |
| `b2b_inquiry` | Angebotsanfrage eines Betriebs | `method`, `position` |

Nur der Server schreibt: `order_confirmed_server`, `documents_confirmed_server`, `b2b_confirmed_server` (E-Mail zugestellt),
`order_failed_server` und `payment_confirmed_server` (Stripe hat den Zahlungseingang bestätigt, mit Betrag).

**Schritte des Formulars seit Dezember 2026:** 1 Leistung, 2 Details, 4 Kontakt und Bestellung. Die 3 war der frühere
Unterlagen-Schritt. Die 4 bleibt der letzte Schritt, damit alte und neue Zahlen vergleichbar sind.

**Datenschutz:** `lib/analytics.ts` lässt nur die Schlüssel `position`,
`service`, `step`, `value`, `method`, `page` durch und verwirft Werte, die wie
E-Mail-Adressen, lange Ziffernfolgen (Telefon, IBAN) oder eine FIN aussehen.
Namen, Kontakt-, Fahrzeug- und Ausweisdaten gelangen nie in die Analyse.
