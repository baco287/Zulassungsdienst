# Bestellung und Online-Zahlung mit Stripe

Stand: 17.12.2026. Privatkunden bezahlen direkt bei der Bestellung.
Betriebe und Anfragen ohne Festpreis laufen ohne Online-Zahlung. Schlüssel stehen nie im Repository
(es ist öffentlich) und nie im Chat.

## 1. Ablauf

1. **Formular** (`/auftrag/`, drei Schritte): Leistung, Details, Bestellen. Unterlagen kommen erst danach.
2. **`api/auftrag.php`** prüft die Angaben, berechnet den Betrag aus der Preisliste und vergleicht ihn mit dem
   angezeigten Preis. Danach geht die Bestellung per E-Mail ans Team, und **erst dann** wird die Zahlung angelegt.
   Fällt Stripe aus, ist die Bestellung trotzdem da; der Kunde bekommt einen Knopf zum erneuten Versuch.
3. **Bestellbestätigung** an den Kunden: Positionen, Gesamtpreis, Zahlungslink, Liste der Unterlagen, Widerrufsbelehrung.
4. **Stripe-Zahlungsseite.** Die Rückkehrseite `/auftrag/bezahlt/` fragt den Stand bei `api/zahlung.php` ab und zeigt
   „bezahlt“ nur, wenn Stripe das bestätigt. Offene Zahlungen lassen sich dort 14 Tage lang fortsetzen.
5. **`api/stripe-webhook.php`** meldet den Zahlungseingang an Team („Bezahlt: …“) und Kunde.

**Bearbeitet wird erst nach der Mail „Bezahlt: …“.**

## 2. Dateien

| Datei | Aufgabe |
|---|---|
| `public/api/auftrag.php` | Bestellung, Nachreichung von Unterlagen, Angebotsanfrage, Widerruf |
| `public/api/zahlung-lib.php` | Betrag, Stripe-Aufruf, signierter Zahlungslink, Signaturprüfung |
| `public/api/zahlung.php` | Zahlungsstand abfragen, Zahlung fortsetzen |
| `public/api/stripe-webhook.php` | Meldungen von Stripe, jede nur einmal |
| `public/api/zahlung-speicher.php` | Zahlungsstand je Auftragsnummer, ohne Namen und Kontaktdaten |
| `public/api/kundenmail-lib.php` | E-Mails an Kunden (`KM_AN = false` schaltet sie ab); das Logo `mail-logo.png` liegt jeder Nachricht bei |
| `public/api/waechter.php` | Prüft Stripe, Mailversand, Preise und Speicher |
| `scripts/stripe-zugang.mjs` | Deploy: Schlüssel und gekürzte Preisliste ablegen; bricht ohne Live-Schlüssel ab |
| `scripts/rechtstexte-mail.mjs` | Deploy: Widerrufsbelehrung für die Bestellbestätigung aus der Seite übernehmen |
| `components/AuftragForm.tsx`, `components/auftrag/` | Formular |
| `components/checkout/ZahlungStatus.tsx` | Rückkehrseite |

## 3. Einrichtung

- **GitHub-Secrets:** `STRIPE_SECRET_KEY` (`sk_live_…`), `STRIPE_WEBHOOK_SECRET` (`whsec_…`).
- **Ein und aus:** `NEXT_PUBLIC_STRIPE: '1'` in `.github/workflows/deploy.yml`, fest eingeschaltet seit 08.12.2026.
  Ausschalten nur per Commit an dieser Zeile und mit Absprache. Die Variable `STRIPE_AKTIV` wirkt nicht mehr.
  Fehlt ein Schlüssel oder ist es ein Testschlüssel, bricht der Deploy ab und die bisherige Fassung bleibt live.
- **Webhook in Stripe:** `https://kfz-zulassungsprofis.de/api/stripe-webhook.php` mit diesen Ereignissen:
  `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`,
  `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`.
  Ohne die letzten drei fehlen nur die Meldungen zu abgelaufenen Zahlungen, Erstattungen und Streitfällen.
- Dasselbe Stripe-Konto nutzt autoabmelden-online.de. Der Webhook reagiert nur auf Nummern mit `KZP-` und `DZ-`.
- Zahlungsarten schaltet allein das Stripe-Dashboard.

## 4. Testen (kein Netz, kein Geld)

```
php tests/bestellung/regeln-test.php
NEXT_PUBLIC_STRIPE=1 npm run build
PLAYWRIGHT=/pfad/zu/node_modules/playwright node tests/bestellung/browser-test.mjs [Bildordner]
```

Stripe und Postfach sind nachgestellt. Der erste Test läuft auch vor jedem Deploy und hält ihn bei Fehlern auf.

## 5. Überwachung

- `.github/workflows/bestellung-waechter.yml` ruft `api/waechter.php` auf (geplant alle 30 Minuten, GitHub startet geplante Läufe aber deutlich seltener; verlässlich ist ein Cronjob beim Hoster). Bei einer Störung wird der
  Lauf rot (GitHub schreibt dem Besitzer), und der Server warnt das Team per E-Mail, höchstens alle drei Stunden.
- Nach jedem Deploy läuft dieselbe Prüfung.

## 6. Betrieb

- Zahlung finden: im Stripe-Dashboard nach `KZP-…` suchen.
- Erstatten: Zahlung öffnen → „Erstatten“. Der Kunde bekommt dann automatisch eine E-Mail.
- Kommt keine „Bezahlt“-Mail: Entwickler → Webhooks → fehlgeschlagene Zustellungen. Stripe wiederholt bis zu drei Tage.
- Protokolle ohne Personendaten: `formular-protokoll/` und `zahlung-daten/` (Kontowurzel, außerhalb des Web-Ordners).
- **Zurückdrehen:** den Commit zurücknehmen und neu ausliefern. Der Zahlungsspeicher stört die ältere Fassung nicht.
