#!/usr/bin/env node
/**
 * Schreibt die Stripe-Schlüssel für die Online-Zahlung nach out/api/stripe-zugang.php
 * und legt die Preisliste für die Betragsberechnung daneben (out/api/preise.json).
 *
 * Läuft nur im Produktiv-Deploy (.github/workflows/deploy.yml, Job deploy-allinkl) –
 * nie im GitHub-Pages-Job, damit die Schlüssel nicht öffentlich werden.
 * Quelle sind die GitHub-Secrets:
 *   STRIPE_SECRET_KEY      geheimer Schlüssel, sk_test_… (Sandbox) oder sk_live_… (echt)
 *   STRIPE_WEBHOOK_SECRET  Signatur-Geheimnis des Webhooks, whsec_…
 *
 * Die Datei ist PHP und gibt beim direkten Aufruf nichts aus; zusätzlich sperrt
 * public/.htaccess den Zugriff. Sie steht in .gitignore und gehört nie ins Repository.
 *
 * Fehlt der Schlüssel, wird keine Datei geschrieben: Die Online-Zahlung ist dann aus,
 * das Formular funktioniert wie bisher als Anfrage. Der Deploy läuft trotzdem.
 * Architektur und Inbetriebnahme: docs/STRIPE-ZAHLUNG.md
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";

const { STRIPE_SECRET_KEY = "", STRIPE_WEBHOOK_SECRET = "" } = process.env;
const ziel = process.argv[2] ?? "out/api/stripe-zugang.php";
const ordner = ziel.replace(/\/[^/]+$/, "");
if (!existsSync(ordner)) mkdirSync(ordner, { recursive: true });

// Preisliste immer ablegen – sie ist ohnehin öffentlich (Preisseite) und die einzige Quelle
// für den Betrag, den api/zahlung-lib.php bei Stripe anlegt.
copyFileSync("config/preise.json", `${ordner}/preise.json`);

const secret = STRIPE_SECRET_KEY.trim();
const webhook = STRIPE_WEBHOOK_SECRET.trim();

if (!secret) {
  console.log("::notice::Kein Stripe-Schlüssel hinterlegt (GitHub-Secret STRIPE_SECRET_KEY). Online-Zahlung bleibt aus.");
  process.exit(0);
}
if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(secret)) {
  // Häufigster Fehler: der öffentliche Schlüssel (pk_…) statt des geheimen.
  console.error("STRIPE_SECRET_KEY ist kein geheimer Stripe-Schlüssel (erwartet sk_test_… oder sk_live_…).");
  process.exit(1);
}
if (webhook && !/^whsec_[A-Za-z0-9]+$/.test(webhook)) {
  console.error("STRIPE_WEBHOOK_SECRET hat nicht die Form whsec_….");
  process.exit(1);
}
if (!webhook) {
  console.log("::warning::STRIPE_WEBHOOK_SECRET fehlt: Zahlungen werden angelegt, aber Zahlungseingänge nicht gemeldet.");
}

const php = (s) => "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";

writeFileSync(
  ziel,
  `<?php
// Automatisch beim Deploy erzeugt (scripts/stripe-zugang.mjs). Nicht bearbeiten, nicht einchecken.
return [
    'secret'  => ${php(secret)},
    'webhook' => ${php(webhook)},
];
`,
  { mode: 0o600 },
);
const modus = secret.includes("_live_") ? "LIVE – echte Zahlungen" : "TEST – Sandbox, kein echtes Geld";
console.log(`Stripe-Zugang geschrieben (${ziel}, Modus ${modus}, Webhook ${webhook ? "ja" : "nein"}).`);
