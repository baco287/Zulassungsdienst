# Online-Zahlung mit Stripe – Aufbau und Inbetriebnahme

Stand: 30.11.2026 · Branch `stripe-zahlung` · **Status: gebaut, noch nicht eingeschaltet**

Ersetzt den Mollie-Plan aus `docs/CHECKOUT-MOLLIE.md`. Entscheidung (Mariam, 30.11.2026):
Privatkunden bezahlen **direkt bei der Bestellung**, nicht erst nach der Festpreis-Bestätigung –
sonst gehen Kunden in der Wartezeit verloren. Alle Preise sind Festpreise inkl. amtlicher Gebühren
(`config/preise.json`), der Betrag steht also beim Bestellen fest.

## 1. Ablauf

```
Browser                         all-inkl (PHP)                          Stripe
───────                         ──────────────                          ──────
„Zahlungspflichtig bestellen“ ─► auftrag.php  stellt die Anfrage per
                                              E-Mail zu (wie bisher),
                                              berechnet den Betrag aus
                                              api/preise.json,
                                              legt Checkout-Sitzung an ──► POST /v1/checkout/sessions
                              ◄─ checkoutUrl                           ◄── url
Weiterleitung, Kunde zahlt (Karte, PayPal, Apple Pay, Google Pay, Klarna …)
                                stripe-webhook.php prüft die Signatur, ◄── checkout.session.completed
                                mailt „Bezahlt: KZP-… (89,00 €)“ an info@
Rückkehr auf /auftrag/bezahlt/?ref=KZP-…  (Dank-Seite, kein Zahlungsbeweis)
```

- Die Anfrage geht **vor** der Zahlung raus. Bricht der Kunde ab, hat das Team trotzdem alle
  Angaben und kann nachfassen.
- **Erst die Mail „Bezahlt: …“ bedeutet bezahlt.** Die Auftragsmail heißt bei Online-Zahlung
  „Neuer Auftrag (Online-Zahlung): …“ und sagt ausdrücklich: erst nach der Bezahlt-Mail bearbeiten.
- Online bezahlen nur **Privatkunden**. Autohäuser/Gewerbe bleiben bei Anfrage + Rechnung.
- Welche Zahlungsarten erscheinen, steuert allein das Stripe-Dashboard
  (Einstellungen → Zahlungen → Zahlungsmethoden, Abschnitt „For your platform account“).

## 2. Dateien

| Datei | Aufgabe |
|---|---|
| `public/api/auftrag.php` | nimmt `zahlung=online` an, prüft `sofortbeginn`, legt nach der Zustellung die Zahlung an |
| `public/api/zahlung-lib.php` | Betrag aus `preise.json`, Stripe-Aufruf (ohne SDK, curl), Signaturprüfung |
| `public/api/stripe-webhook.php` | Zahlungseingang von Stripe → Mail an das Team, Protokoll ohne Personendaten |
| `public/api/mail-lib.php` | Mailversand (aus `auftrag.php` ausgelagert, damit der Webhook ihn mitnutzt) |
| `scripts/stripe-zugang.mjs` | Deploy: schreibt `api/stripe-zugang.php` aus den Secrets, kopiert `config/preise.json` nach `api/preise.json` |
| `lib/payment.ts` | Schalter `NEXT_PUBLIC_STRIPE`, Testmodus `?zahlungstest=1` |
| `components/AuftragForm.tsx` | Knopf „Zahlungspflichtig bestellen“, Häkchen Sofortbeginn (§ 356 Abs. 4 BGB), Weiterleitung |
| `app/auftrag/bezahlt/` + `components/checkout/ZahlungStatus.tsx` | Rückkehrseite (bezahlt / abgebrochen) |

Regeln: Der Betrag kommt nie aus dem Browser. Schlüssel nie ins Repository (es ist öffentlich),
nie in den Chat. `stripe-zugang.php`, `zahlung-lib.php`, `mail-lib.php` sind per `.htaccess` gesperrt.

## 3. Einrichtung – Testphase (Sandbox, kein echtes Geld)

Alles im Stripe-Dashboard in der **Sandbox** („Volt Gas UG Sandbox“, dunkler Balken oben).

1. **Webhook anlegen:** Entwickler → Webhooks → Endpunkt hinzufügen
   - URL: `https://kfz-zulassungsprofis.de/api/stripe-webhook.php`
   - Ereignisse: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
     `checkout.session.async_payment_failed`
   - Danach „Signatur-Geheimnis“ anzeigen (`whsec_…`).
2. **GitHub-Secrets** (Repository → Settings → Secrets and variables → Actions → New repository secret):
   - `STRIPE_SECRET_KEY` = geheimer Schlüssel der Sandbox (Entwickler → API-Schlüssel, `sk_test_…`)
   - `STRIPE_WEBHOOK_SECRET` = `whsec_…` aus Schritt 1
3. Branch nach Freigabe in `main` übernehmen → Deploy läuft.
4. **Testen:** `https://kfz-zulassungsprofis.de/auftrag/?zahlungstest=1` – nur dieser Browser-Tab
   sieht die Online-Zahlung. Testkarte `4242 4242 4242 4242`, beliebiges künftiges Datum, beliebige
   Prüfziffer. Erwartet: Auftragsmail, Weiterleitung, Dank-Seite, Mail „[TEST] Bezahlt: …“.
   Auch prüfen: Abbrechen auf der Stripe-Seite → „Zahlung nicht abgeschlossen“.
5. `?zahlungstest=0` schaltet den Test im Tab wieder aus.

Normale Besucher sehen in dieser Phase **nichts** davon: ohne `STRIPE_AKTIV` bleibt das Formular
die kostenlose Anfrage wie bisher.

## 4. Echte Zahlungen (Live)

1. Stripe-Konto aktivieren: Aufgabe „Verify your business ownership“ (Inhaber mit ≥ 25 %) –
   erledigt der Geschäftsführer bzw. Yilmaz, nicht das Marketing.
2. Im **echten** Konto dieselben Zahlungsmethoden einschalten wie in der Sandbox; PayPal braucht
   dort die Verknüpfung mit einem PayPal-Geschäftskonto.
3. Öffentlicher Name und Abrechnungstext (Einstellungen → Business → Public details):
   „KFZ-Zulassungsprofis“ bzw. `KFZ-ZULASSUNGSPROFIS`, sonst erkennen Kunden die Abbuchung nicht.
4. Webhook im echten Konto anlegen (wie oben), dann die beiden Secrets durch `sk_live_…` und das
   neue `whsec_…` ersetzen.
5. Abschnitt 5 erledigt → GitHub-Variable `STRIPE_AKTIV` = `1`
   (Settings → Secrets and variables → Actions → **Variables**) → neu deployen.

## 5. Vor dem Einschalten für alle: Rechtliches (Freigabe durch Yilmaz/Geschäftsführung)

Mit der Online-Zahlung entsteht der Vertrag sofort beim Klick, nicht erst mit der
Festpreis-Bestätigung. Bereits im Code:

- Knopf „Zahlungspflichtig bestellen“ (§ 312j Abs. 3 BGB)
- Pflicht-Häkchen: ausdrücklicher Wunsch nach Beginn vor Ablauf der Widerrufsfrist und Kenntnis
  vom Erlöschen des Widerrufsrechts bei vollständiger Ausführung (§ 356 Abs. 4 BGB)

**Offen, muss entschieden und auf den Seiten nachgezogen werden:**

1. **Servicebedingungen** (`/servicebedingungen/`): Vertragsschluss bei Online-Zahlung; was gilt,
   wenn Unterlagen fehlen oder die Behörde ablehnt (volle Erstattung? Abzug für erbrachte Arbeit?).
   Stripe behält seine Gebühr auch bei Erstattung.
2. **Widerrufsbelehrung** (`/widerruf/`): Wertersatz bei Widerruf nach begonnener Leistung erwähnen.
3. **Datenschutzerklärung** (`/datenschutz/`): Abschnitt Stripe ergänzen – Vorschlag:

   > **Online-Zahlung über Stripe.** Wenn Sie online bezahlen, leiten wir Sie zur Zahlungsseite der
   > Stripe Payments Europe, Ltd., 1 Grand Canal Street Lower, Dublin 2, Irland, weiter. Stripe
   > verarbeitet Ihre Zahlungsdaten (z. B. Karten- oder PayPal-Daten), Ihre E-Mail-Adresse sowie den
   > Betrag und unsere Auftragsreferenz, um die Zahlung abzuwickeln und Betrug zu verhindern. Wir
   > erhalten keine vollständigen Karten- oder Kontodaten, nur die Bestätigung der Zahlung.
   > Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung) sowie lit. c (gesetzliche
   > Aufbewahrungspflichten). Stripe kann Daten in die USA übermitteln; Stripe ist unter dem
   > EU-US Data Privacy Framework zertifiziert. Weitere Informationen:
   > https://stripe.com/de/privacy

4. Seitentexte, die „unverbindlich“ / „bezahlt wird erst nach der Festpreis-Bestätigung“ sagen
   (Startseite, Ablauf, FAQ, Preise), auf den neuen Ablauf prüfen. Die Auftragsseite selbst stellt
   mit `STRIPE_AKTIV` schon um.

## 6. Betrieb

- Zahlung zu einem Auftrag finden: Stripe-Dashboard → Suche nach `KZP-…`.
- Erstatten: Zahlung öffnen → „Erstatten“. Stripe-Gebühr wird nicht zurückerstattet.
- Protokoll ohne Personendaten: `formular-protokoll/zahlung-JJJJ-MM.log` (Kontowurzel, außerhalb des Webroots).
- Kommt keine „Bezahlt“-Mail, obwohl Stripe die Zahlung zeigt: Entwickler → Webhooks → Endpunkt →
  fehlgeschlagene Zustellungen; Stripe wiederholt bis zu drei Tage lang.
