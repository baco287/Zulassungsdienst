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
 * Fehlt der Schlüssel, obwohl die Website Online-Zahlung anbietet (ZAHLUNG_ERFORDERLICH=1), bricht
 * der Deploy ab und die bisherige Fassung bleibt live.
 * Ohne ZAHLUNG_ERFORDERLICH wird nur keine Datei geschrieben, und der Deploy läuft weiter.
 * Architektur und Inbetriebnahme: docs/STRIPE-ZAHLUNG.md
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const { STRIPE_SECRET_KEY = "", STRIPE_WEBHOOK_SECRET = "", ZAHLUNG_ERFORDERLICH = "" } = process.env;
const erforderlich = ZAHLUNG_ERFORDERLICH === "1";
/** Abbruch, wenn die Website Online-Zahlung anbietet; sonst nur ein Hinweis. */
const mangel = (text) => {
  if (erforderlich) {
    console.error(`::error::${text} Die Website bietet Online-Zahlung an, deshalb wird nichts hochgeladen. Die bisherige Fassung bleibt live.`);
    process.exit(1);
  }
  console.log(`::warning::${text}`);
};
const ziel = process.argv[2] ?? "out/api/stripe-zugang.php";
const ordner = ziel.replace(/\/[^/]+$/, "");
if (!existsSync(ordner)) mkdirSync(ordner, { recursive: true });

// Preisliste immer ablegen: die einzige Quelle für den Betrag, den api/zahlung-lib.php bei Stripe
// anlegt. Die Datei ist per Adresse abrufbar, deshalb kommen nur die Preise hinein und keine
// internen Vermerke (Freigaben, Preisverlauf, Rechtshinweise).
const preise = JSON.parse(readFileSync("config/preise.json", "utf8"));
writeFileSync(
  `${ordner}/preise.json`,
  JSON.stringify({ stand: preise.stand, leistungen: preise.leistungen, zusatzleistungen: preise.zusatzleistungen }, null, 2) + "\n",
);

const secret = STRIPE_SECRET_KEY.trim();
const webhook = STRIPE_WEBHOOK_SECRET.trim();

if (!secret) {
  mangel("Kein Stripe-Schlüssel hinterlegt (GitHub-Secret STRIPE_SECRET_KEY).");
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
  mangel("STRIPE_WEBHOOK_SECRET fehlt: Zahlungen würden angelegt, aber Zahlungseingänge nicht gemeldet.");
}
if (!secret.includes("_live_")) {
  mangel("STRIPE_SECRET_KEY ist ein Testschlüssel: Kunden könnten „bezahlen“, ohne dass Geld ankommt.");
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
