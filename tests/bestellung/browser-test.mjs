/**
 * Bestellstrecke im echten Browser: Handy, Tablet, Desktop. Nichts geht nach draußen – E-Mails landen
 * als Dateien, Stripe ist nachgestellt, checkout.stripe.com wird abgefangen.
 *
 *   NEXT_PUBLIC_STRIPE=1 npm run build
 *   PLAYWRIGHT=/pfad/zu/node_modules/playwright node tests/bestellung/browser-test.mjs [Bildordner]
 *
 * Playwright ist bewusst keine Abhängigkeit des Projekts.
 */
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url));
/* Erwartete Beträge aus derselben Preisliste wie die Website, damit der Test eine Preisänderung übersteht */
const preise = JSON.parse(readFileSync(join(hier, "../../config/preise.json"), "utf8"));
const ZULASSUNG = preise.leistungen.neuzulassung.preis;
const MIT_SCHILDERN = ZULASSUNG + preise.zusatzleistungen.kennzeichenschilder.preis;
const MIT_ALLEM = MIT_SCHILDERN + preise.zusatzleistungen.wunschkennzeichen.preis;
const betrag = (n) => n.toFixed(2).replace(".", ",");
const pw = process.env.PLAYWRIGHT ?? "playwright";
const { chromium, devices } = await import(pw.startsWith("/") ? pathToFileURL(join(pw, "index.mjs")).href : pw);
const bilder = process.argv[2] ?? null;
if (bilder) mkdirSync(bilder, { recursive: true });

const server = spawn("php", [join(hier, "browser-server.php")], { stdio: ["pipe", "pipe", "inherit"] });
const zeilen = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
const start = await zeilen.next();
if (start.done) process.exit(1);
const ADRESSE = JSON.parse(start.value).adresse;
const steuer = async (befehl) => {
  server.stdin.write(JSON.stringify(befehl) + "\n");
  return JSON.parse((await zeilen.next()).value);
};

let ok = 0;
const schlecht = [];
const pruefe = (name, bedingung, zusatz = "") => {
  if (bedingung) ok++;
  else schlecht.push(`${name}${zusatz ? ` (${zusatz})` : ""}`);
  console.log(`  ${bedingung ? "✓" : "✗"} ${name}${!bedingung && zusatz ? ` – ${zusatz}` : ""}`);
};

const GERAETE = {
  "iPhone SE": { ...devices["iPhone SE (3rd gen)"], viewport: { width: 375, height: 553 } },
  "iPhone 14": devices["iPhone 14"],
  "Galaxy S9+": devices["Galaxy S9+"],
  "Pixel 7": devices["Pixel 7"],
  "iPad Mini": devices["iPad Mini"],
  Desktop: { viewport: { width: 1366, height: 768 } },
};

const browser = await chromium.launch();

async function seite(geraet) {
  const ctx = await browser.newContext({ ...GERAETE[geraet], locale: "de-DE", baseURL: ADRESSE });
  const p = await ctx.newPage();
  p.fehler = [];
  p.on("pageerror", (e) => p.fehler.push(String(e)));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && p.fehler.push(m.text()));
  await ctx.route("https://checkout.stripe.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<title>Stripe</title><h1>Zahlungsseite</h1>" }));
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|checkout\.stripe\.com)/, (r) => r.abort());
  return p;
}
const bild = (p, name) => (bilder ? p.screenshot({ path: join(bilder, `${name}.png`), fullPage: false }) : null);
const ganz = (p, name) => (bilder ? p.screenshot({ path: join(bilder, `${name}-ganz.png`), fullPage: true }) : null);

/** Element vollständig im sichtbaren Bereich und von nichts verdeckt? */
const frei = (loc) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const drin = r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
    const o = document.elementFromPoint(r.left + r.width / 2, Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1));
    return drin && (el.contains(o) || o?.contains(el) || false);
  });
const ueberlauf = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Felder und Knöpfe im Formular unter 44 px Höhe (Textlinks und ausgeblendete Radiofelder zählen nicht). */
const zuKlein = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll("form button, form input:not([type=radio]):not([type=checkbox]), form label:has(input[type=radio], input[type=checkbox]), form summary")]
      .filter((e) => e.offsetParent !== null && !e.getAttribute("aria-label")?.includes("Vorschau"))
      .map((e) => [e.textContent.trim().slice(0, 30) || e.id, Math.round(e.getBoundingClientRect().height)])
      .filter(([, h]) => h < 44)
  );

async function kontakt(p, daten = {}) {
  const d = { name: "Erika Muster", phone: "0151 23456789", email: "erika@example.test", ...daten };
  for (const [feld, wert] of Object.entries(d)) if (wert !== null) await p.fill(`#${feld}`, wert);
}
/** „Weiter“ oder im letzten Schritt der Bestellknopf: Es gibt immer genau einen Absendeknopf. */
const weiter = (p) => p.click("form button[type=submit]");
/** Kontaktschritt ausfüllen und weiter zum letzten Schritt. */
async function kontaktWeiter(p, daten) {
  await kontakt(p, daten);
  await weiter(p);
  await p.waitForSelector("#consent");
}
/** Das Formular lehnt Einsendungen in den ersten drei Sekunden ab (Bot-Schutz). */
const reifen = (p) => p.waitForTimeout(3200);
const leistung = (p, slug) => p.click(`button[data-slug="${slug}"]`);
/** Gültige Codes und Fahrgestellnummer einer Abmeldung (ohne I, i, l, O, o bzw. I, O, Q). */
const CODES = { vorne: "Ab3", hinten: "x7K", schein: "Ab3x7K9", fin: "WVWZZZ1KZ6W123456" };
async function codes(p, werte = CODES) {
  for (const [art, wert] of Object.entries(werte)) await p.fill(`#code_${art}`, wert);
}
/** Kleines PNG als „Handyfoto“. */
const FOTO = {
  name: "IMG_0815.png",
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64"),
};

try {
  console.log("\n— Erster Blick auf jedem Gerät");
  for (const g of Object.keys(GERAETE)) {
    const p = await seite(g);
    await p.goto("/auftrag/");
    await p.waitForSelector("button[data-slug=abmeldung]");
    const handy = p.viewportSize().width < 640;
    const slugs = ["neuzulassung", "ummeldung", "abmeldung", "wiederzulassung", "halterwechsel", "adressaenderung"];
    const sichtbar = [];
    for (const s of slugs) if (await frei(p.locator(`button[data-slug=${s}]`))) sichtbar.push(s);
    const mindestens = { "iPhone SE": 4, "Galaxy S9+": 5 }[g] ?? 6; // kleinstes Safari-Fenster, 320 px Breite
    if (handy) pruefe(`${g}: ${mindestens} Leistungen mit Preis ohne Scrollen`, sichtbar.length >= mindestens, `${sichtbar.length} sichtbar`);
    pruefe(`${g}: nichts ragt seitlich heraus`, (await ueberlauf(p)) <= 0);
    await bild(p, `1-${g}`);
    await leistung(p, "halterwechsel");
    await p.waitForSelector("text=Unterlagen: jetzt noch nichts nötig");
    pruefe(`${g}: Überschrift von Schritt 2 im Bild`, await frei(p.locator("form h2")));
    pruefe(`${g}: „Weiter“ erreichbar`, p.viewportSize().width >= 1024 || (await frei(p.locator("form button[type=submit]"))));
    pruefe(`${g}: nichts Kostenpflichtiges vorausgewählt`, !(await p.isChecked("#schilder")) && !(await p.isChecked("#kennzeichen-service")));
    pruefe(`${g}: Kennzeichenfrage vor der Unterlagenliste`, await p.evaluate(() => {
      const k = document.querySelector("#kennzeichen-zuteilen")?.getBoundingClientRect().top ?? Infinity;
      const u = document.querySelector("#unterlagen-titel")?.getBoundingClientRect().top ?? -Infinity;
      return k < u;
    }));
    pruefe(`${g}: Unterlagenliste zugeklappt`, (await p.locator("#unterlagen-titel button").getAttribute("aria-expanded")) === "false");
    pruefe(`${g}: genau ein Schritt offen, vier in der Liste`, (await p.locator(".wegpunkt").count()) === 4 && (await p.locator(".wegpunkt[aria-current=step]").count()) === 1);
    pruefe(`${g}: gewählte Leistung steht in der erledigten Zeile`, /Halterwechsel/.test(await p.locator(".wegpunkt[data-stand=fertig]").innerText()));
    pruefe(`${g}: Schritt 2 ohne seitlichen Überlauf`, (await ueberlauf(p)) <= 0);
    await bild(p, `2-${g}`);
    await ganz(p, `2-${g}`);
    const klein2 = await zuKlein(p);
    await p.click("form button[type=submit]");
    await p.waitForSelector("#name");
    const klein3 = await zuKlein(p);
    pruefe(`${g}: erstes Feld sofort im Bild`, await frei(p.locator("#name")));
    pruefe(`${g}: Schritt 3 ohne seitlichen Überlauf`, (await ueberlauf(p)) <= 0);
    await bild(p, `3-${g}`);
    await ganz(p, `3-${g}`);
    await kontaktWeiter(p);
    klein3.push(...(await zuKlein(p)));
    pruefe(`${g}: letzter Schritt zeigt die Kontaktdaten zum Prüfen`, /erika@example\.test/.test(await p.locator(".wegpunkt[data-stand=fertig]").last().innerText()));
    pruefe(`${g}: letzter Schritt erklärt, wie es weitergeht`, (await p.locator("text=So geht es weiter").count()) === 1);
    pruefe(`${g}: Hilfe per WhatsApp und Telefon am Bestellknopf`, (await p.locator("a[aria-label='Frage per WhatsApp']").count()) === 1 && (await p.locator("form a[aria-label=Anrufen]").count()) === 1);
    if (handy) pruefe(`${g}: Knöpfe und Felder mindestens 44 px hoch`, klein2.length + klein3.length === 0, JSON.stringify([...klein2, ...klein3]));
    pruefe(`${g}: Schritt 4 ohne seitlichen Überlauf`, (await ueberlauf(p)) <= 0);
    await bild(p, `4-${g}`);
    await ganz(p, `4-${g}`);
    pruefe(`${g}: keine Fehler in der Konsole`, p.fehler.length === 0, p.fehler.join(" | ").slice(0, 300));
    await p.context().close();
  }

  console.log("\n— Startseite am Handy");
  for (const g of ["iPhone SE", "iPhone 14", "Pixel 7"]) {
    const p = await seite(g);
    await p.goto("/");
    await p.waitForSelector(".hero-zeile");
    // Die feste Leiste „WhatsApp / Auftrag starten“ kommt erst, wenn die Bestellkarte im Kopf vorbei ist.
    const sichtbar = await p.evaluate(() => {
      const unten = Math.min(innerHeight, document.querySelector("nav[aria-label=Schnellzugriff]").getBoundingClientRect().top);
      return [...document.querySelectorAll(".hero-zeile")].filter((z) => z.getBoundingClientRect().bottom <= unten).length;
    });
    const mindestens = { "iPhone SE": 1, "iPhone 14": 4 }[g] ?? 6;
    pruefe(`${g}: ${mindestens} Leistungen mit Preis ohne Scrollen`, sichtbar >= mindestens, `${sichtbar} sichtbar`);
    const fenster = await p.locator("[aria-labelledby=consent-title]").boundingBox();
    pruefe(`${g}: Einwilligungsfenster deckt höchstens die halbe Seite ab`, !fenster || fenster.height <= p.viewportSize().height / 2, `${Math.round(fenster?.height ?? 0)} px`);
    pruefe(`${g}: Startseite ohne seitlichen Überlauf`, (await ueberlauf(p)) <= 0);
    await bild(p, `start-${g}`);
    await ganz(p, `start-${g}`);
    await p.context().close();
  }

  console.log("\n— Fehlermeldungen");
  {
    const p = await seite("iPhone 14");
    await p.goto("/auftrag/?leistung=halterwechsel");
    await p.waitForSelector("text=Unterlagen: jetzt noch nichts nötig");
    pruefe("Direktlink ?leistung= führt zu Schritt 2", true);
    await p.click("form button[type=submit]");
    await p.locator("form button[type=submit]").click();
    await p.waitForSelector("#err-name");
    await p.waitForTimeout(100);
    pruefe("erstes fehlerhaftes Feld hat den Fokus", (await p.evaluate(() => document.activeElement.id)) === "name");
    pruefe("Feld und Meldung sind sichtbar und frei", (await frei(p.locator("#name"))) && (await frei(p.locator("#err-name"))));
    for (const id of ["phone", "email"]) pruefe(`Meldung direkt am Feld: ${id}`, (await p.locator(`#err-${id}`).count()) === 1);
    await bild(p, "fehler");
    pruefe("Preis steht neben „Weiter“", (await p.locator(".weg-fuss").innerText()).includes(betrag(ZULASSUNG)));
    await kontakt(p, { email: "erika@" });
    await weiter(p);
    await p.waitForTimeout(100);
    pruefe("ungültige E-Mail wird gemeldet und fokussiert", (await p.evaluate(() => document.activeElement.id)) === "email");
    pruefe("erledigte Felder ohne Meldung", (await p.locator("#err-name").count()) === 0);
    await kontaktWeiter(p);
    pruefe("am Bestellknopf steht, was fehlt", (await p.locator(".fehlt-noch").innerText()).includes("Datenschutz, Sofortbeginn"));
    await weiter(p);
    await p.waitForSelector("#err-consent");
    await p.waitForTimeout(100);
    pruefe("ohne Einwilligungen keine Bestellung, Fokus auf der ersten", (await p.evaluate(() => document.activeElement.id)) === "consent" && (await p.locator("#err-sofortbeginn").count()) === 1);
    await p.check("#consent");
    pruefe("Angekreuztes zählt nicht mehr", !(await p.locator(".fehlt-noch").innerText()).includes("Datenschutz"));
    await p.click(".fehlt-noch");
    pruefe("Tipp auf „Fehlt noch“ führt zur nächsten offenen Angabe", (await p.evaluate(() => document.activeElement.id)) === "sofortbeginn");
    await p.check("#sofortbeginn");
    pruefe("alles angegeben: kein „Fehlt noch“", (await p.locator(".fehlt-noch").count()) === 0);
    // Ändern: Schritt öffnen, „Weiter“ führt direkt zurück zur Bestellung
    await p.click("[aria-label='Kennzeichen ändern']");
    await p.check("#schilder");
    await weiter(p);
    await p.waitForSelector("#bestellen");
    pruefe("nach einer Änderung direkt zurück zum letzten Schritt, Preis neu", (await p.locator(".kasse").innerText()).includes(betrag(MIT_SCHILDERN)));
    pruefe("Einwilligungen bleiben dabei stehen", (await p.isChecked("#consent")) && (await p.isChecked("#sofortbeginn")));
    await p.click("[aria-label='Kontakt ändern']");
    await p.fill("#name", "");
    await p.goBack();
    await p.waitForSelector("#bestellen");
    pruefe("mit der Zurück-Taste übersprungen: „Fehlt noch“ nennt den Namen", (await p.locator(".fehlt-noch").innerText()).includes("Name"));
    await weiter(p);
    await p.waitForSelector("#err-name");
    await p.waitForTimeout(100);
    pruefe("Bestellen öffnet dann den Kontakt mit Fokus auf dem Namen", (await p.evaluate(() => document.activeElement.id)) === "name");
    await p.goto("/auftrag/?leistung=adressaenderung");
    await p.waitForSelector("#phone");
    pruefe("Adressänderung: ohne Zwischenschritt direkt zum Kontakt, drei Schritte", (await p.locator(".wegpunkt").count()) === 3);
    await p.context().close();
  }

  console.log("\n— Codes bei Zulassungen freiwillig");
  {
    const p = await seite("iPhone SE");
    await p.goto("/auftrag/?leistung=ummeldung");
    await p.waitForSelector("text=Codes schon freigelegt?");
    pruefe("Zulassung: Codefelder erst auf Wunsch", (await p.locator("#code_schein").count()) === 0);
    pruefe("Zulassung: keine Siegel", (await p.locator("#code_vorne").count()) === 0);
    await p.click("#codes-titel button");
    await p.waitForSelector("#code_brief");
    await p.waitForTimeout(100);
    pruefe("aufgeklappt: Fokus im ersten Feld", (await p.evaluate(() => document.activeElement.id)) === "code_schein");
    pruefe("Fahrzeugbrief warnt vor dem Öffnen", await p.locator("text=macht den Brief ungültig").isVisible());
    pruefe("Codefelder ohne seitlichen Überlauf", (await ueberlauf(p)) <= 0);
    await bild(p, "zulassung-codes");
    await p.fill("#code_brief", "Ab3");
    await p.click("form button[type=submit]");
    await p.waitForSelector("#err-code_brief");
    pruefe("Eingetipptes wird geprüft", /genau 12 Zeichen/.test(await p.locator("#err-code_brief").innerText()));
    await p.fill("#code_brief", "");
    await p.click("form button[type=submit]");
    await p.waitForSelector("#name");
    pruefe("leere freiwillige Felder halten nicht auf", true);
    await p.context().close();
  }

  console.log("\n— Nach der Zahlung: Abmeldung mit Codes");
  {
    const p = await seite("iPhone SE");
    const antwort = { ok: true, stand: "bezahlt", reference: "KZP-20261223-CODE", betrag: "17,90 €", leistung: "abmeldung", codes: true };
    await p.route("**/api/zahlung.php", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(antwort) }));
    await p.goto("/auftrag/bezahlt/?ref=KZP-20261223-CODE&session_id=cs_test_codes1234567");
    await p.waitForSelector("h1:has-text('Zahlung ist eingegangen')");
    pruefe("Codes liegen vor: nichts weiter zu tun", await p.locator("text=Sie müssen nichts weiter tun").isVisible());
    pruefe("Codes liegen vor: kein Knopf „Unterlagen hochladen“", (await p.locator("main a.btn-primary:has-text('Unterlagen hochladen')").count()) === 0);
    pruefe("Codes liegen vor: WhatsApp nur zum Melden", (await p.locator("a:has-text('Per WhatsApp melden')").count()) === 1 && (await p.locator("a:has-text('Per WhatsApp senden')").count()) === 0);
    await bild(p, "zahlung-bezahlt-codes");
    antwort.codes = false;
    await p.goto("/auftrag/bezahlt/?ref=KZP-20261223-CODE&session_id=cs_test_codes1234567");
    await p.waitForSelector("h1:has-text('Zahlung ist eingegangen')");
    pruefe("ohne Merker: Unterlagen hochladen wie bisher", (await p.locator("main a.btn-primary:has-text('Unterlagen hochladen')").count()) === 1);
    await p.context().close();
  }

  console.log("\n— Zurück-Taste und Neuladen");
  {
    const p = await seite("Pixel 7");
    await p.goto("/");
    await p.goto("/auftrag/");
    await leistung(p, "ummeldung");
    await p.check("#schilder");
    await p.click("form button[type=submit]");
    await kontakt(p);
    await p.goBack();
    await p.waitForSelector("#schilder");
    pruefe("Zurück-Taste: Schritt 3 → 2", await p.isChecked("#schilder"));
    await p.goForward();
    await p.waitForSelector("#name");
    pruefe("Vorwärts: Eingaben noch da", (await p.inputValue("#name")) === "Erika Muster");
    await weiter(p);
    await p.check("#consent");
    await p.reload();
    await p.waitForSelector("#consent");
    pruefe("Neuladen: letzter Schritt und Eingaben noch da", /0151\s23456789/.test(await p.locator(".wegpunkt[data-stand=fertig]").last().innerText()));
    pruefe("Neuladen: Einwilligung nicht gespeichert", !(await p.isChecked("#consent")));
    await p.goBack();
    await p.goBack();
    await p.goBack();
    await p.waitForSelector("button[data-slug=ummeldung]");
    pruefe("Zurück bis Schritt 1 bleibt im Formular", p.url().includes("/auftrag/"));
    // Codes liegen nie im Zwischenspeicher: Nach dem Neuladen muss die Abmeldung wieder dort beginnen, nicht am Bestellknopf.
    await p.goto("/auftrag/?leistung=abmeldung");
    await p.waitForSelector("#code_vorne");
    await codes(p);
    await weiter(p);
    await weiter(p);
    await p.waitForSelector("#consent");
    await p.reload();
    await p.waitForSelector("#code_vorne");
    pruefe("Neuladen bei der Abmeldung: zurück zu den Codes", (await p.locator("#bestellen").count()) === 0);
    const speicher = await p.evaluate(() => JSON.stringify(localStorage));
    pruefe("keine Kontaktdaten im localStorage", !/Erika|0151|example\.test/.test(speicher), speicher.slice(0, 200));
    await p.context().close();
  }

  console.log("\n— Bestellung, Zahlung, Unterlagen");
  let sitzung;
  {
    const p = await seite("iPhone 14");
    await steuer({ tu: "post" });
    await p.goto("/auftrag/");
    await leistung(p, "halterwechsel");
    await p.check("#schilder");
    await p.check("#kennzeichen-service");
    await p.fill("#kennzeichenText", "HB-EM 2024");
    pruefe("Gesamtpreis in der Leiste rechnet mit", (await p.locator(".weg-fuss").innerText()).includes(betrag(MIT_ALLEM)));
    await weiter(p);
    await kontaktWeiter(p);
    await p.check("#consent");
    await p.check("#sofortbeginn");
    const knopf = p.locator("form button[type=submit]");
    pruefe("Knopf heißt „Zahlungspflichtig bestellen“", (await knopf.innerText()).trim() === "Zahlungspflichtig bestellen");
    const abstand = await p.evaluate(() => {
      const t = [...document.querySelectorAll("form section[aria-label='Ihre Bestellung']")].pop().getBoundingClientRect();
      return document.querySelector("form button[type=submit]").getBoundingClientRect().top - t.bottom;
    });
    pruefe("Leistung und Gesamtpreis unmittelbar über dem Knopf", abstand >= 0 && abstand < 40, `${abstand} px`);
    await ganz(p, "bestellung-ausgefuellt");
    await reifen(p);
    await Promise.all([p.waitForURL(/checkout\.stripe\.com/), knopf.dblclick()]);
    pruefe("Weiterleitung zur Zahlungsseite", true);
    await p.waitForTimeout(800);
    const post = await steuer({ tu: "post" });
    pruefe("genau eine Bestellung beim Team trotz Doppelklick", post.filter((m) => m.betreff.startsWith("Neuer Auftrag")).length === 1, post.map((m) => m.betreff).join(" | "));
    const team = post.find((m) => m.betreff.startsWith("Neuer Auftrag"));
    pruefe("Team sieht Wunschkennzeichen und Schilder", /HB-EM 2024/.test(team?.text ?? "") && /Kennzeichenschilder: mitbestellen/.test(team?.text ?? ""));
    const kunde = post.find((m) => m.an === "erika@example.test");
    pruefe("Kunde bekommt eine Bestellbestätigung", Boolean(kunde), post.map((m) => m.an).join(", "));
    pruefe("Bestätigung nennt den Gesamtpreis", (kunde?.text ?? "").includes(betrag(MIT_ALLEM)));
    const stripe = await steuer({ tu: "stripe", abfrage: "liste=1" });
    const sitzungen = Object.values(stripe.sitzungen);
    sitzung = sitzungen.at(-1);
    pruefe("Stripe bekommt den angezeigten Betrag", sitzung?.amount_total === Math.round(MIT_ALLEM * 100), String(sitzung?.amount_total));

    // Zurück von Stripe ohne Zahlung
    const lokal = (url) => url.replace("https://kfz-zulassungsprofis.de", ADRESSE);
    await p.goto(lokal(sitzung.cancel_url));
    await p.waitForSelector("h1:has-text('noch nicht bezahlt')");
    await p.locator("button:has-text('Jetzt sicher bezahlen')").evaluate((el) =>
      Promise.all(el.closest(".karte").getAnimations({ subtree: true }).filter((a) => a.effect.getComputedTiming().iterations === 1).map((a) => a.finished))
    ); // Die Karte blendet kurz ein
    pruefe("Abbruch: „noch nicht bezahlt“ mit Zahlungsknopf", await frei(p.locator("button:has-text('Jetzt sicher bezahlen')")));
    pruefe("Abbruch: Zahlungslink nicht mehr in der Adresse", !p.url().includes("#"), p.url());
    pruefe("Abbruch: Adresse ohne „abgebrochen“", !p.url().includes("abgebrochen"));
    await bild(p, "zahlung-offen");
    await p.goto("/auftrag/");
    await p.waitForSelector("text=noch nicht bezahlt");
    pruefe("Formular erinnert an die offene Bestellung", true);
    await bild(p, "formular-offen");
    await p.click("a:has-text('Jetzt bezahlen')");
    await p.waitForSelector("button:has-text('Jetzt sicher bezahlen')");
    await Promise.all([p.waitForURL(/checkout\.stripe\.com/), p.click("button:has-text('Jetzt sicher bezahlen')")]);
    pruefe("Zahlung lässt sich fortsetzen", p.url().includes(sitzung.id));

    // Bezahlt
    await steuer({ tu: "stripe", abfrage: `sitzung=${sitzung.id}&status=complete&zahlung=paid` });
    await p.goto(lokal(sitzung.success_url.replace("{CHECKOUT_SESSION_ID}", sitzung.id)));
    await p.waitForSelector("h1:has-text('Zahlung ist eingegangen')");
    pruefe("Rückkehr: Zahlung bestätigt, Betrag sichtbar", (await p.locator("main").innerText()).includes(betrag(MIT_ALLEM)));
    pruefe("Rückkehr: Sitzungskennung nicht mehr im Abfrageteil", !new URL(p.url()).searchParams.has("session_id"));
    pruefe("Rückkehr: Kennung auch nicht hinter „#“ (Werbedienste lesen die Adresse mit)", !p.url().includes("#"), p.url());
    await bild(p, "zahlung-bezahlt");
    await p.reload();
    await p.waitForSelector("h1:has-text('Zahlung ist eingegangen')");
    pruefe("Neuladen zeigt denselben Stand", true);
    await p.click("a:has-text('Unterlagen hochladen')");
    await p.waitForSelector("main :text('erika@example.test')");
    pruefe("Unterlagen: Name und Kontakt nicht noch einmal abgefragt", (await p.locator("#u-name, #u-email, #u-phone").count()) === 0);
    await p.click("button:has-text('Ändern')");
    pruefe("Unterlagen: „Ändern“ zeigt die Felder ausgefüllt", (await p.inputValue("#u-email")) === "erika@example.test" && (await p.inputValue("#u-name")) !== "");
    await p.setInputFiles("input[type=file]", { name: "schein.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
    await p.locator("label:has-text('Ich willige ein') input").check();
    await ganz(p, "unterlagen");
    await reifen(p);
    await p.click("button:has-text('Unterlagen senden')");
    await p.waitForSelector("text=Unterlagen angekommen");
    pruefe("Unterlagen kommen an", (await steuer({ tu: "post" })).some((m) => m.betreff.startsWith("Unterlagen KZP-")));
    await p.goto("/auftrag/");
    await p.waitForSelector("button[data-slug=abmeldung]");
    pruefe("nach der Zahlung keine Erinnerung mehr", (await p.locator("text=noch nicht bezahlt").count()) === 0);
    pruefe("keine Fehler in der Konsole", p.fehler.length === 0, p.fehler.join(" | ").slice(0, 300));
    await p.context().close();
  }

  console.log("\n— Zahlungsdienst gestört");
  {
    const p = await seite("Galaxy S9+");
    await steuer({ tu: "stripe", abfrage: "aus=1" });
    await p.goto("/auftrag/?leistung=abmeldung");
    await p.waitForSelector("#code_vorne");
    await p.click("form button[type=submit]");
    await p.waitForSelector("#err-code_vorne");
    await p.waitForTimeout(100);
    pruefe("Abmeldung: Codes und FIN sind Pflicht", (await p.locator("[id^=err-code_]").count()) === 4);
    pruefe("erstes fehlendes Codefeld hat den Fokus", (await p.evaluate(() => document.activeElement.id)) === "code_vorne");
    pruefe("Meldung nennt Foto oder Zeichen", /Foto wählen oder die 3 Zeichen/.test(await p.locator("#err-code_vorne").innerText()));
    await bild(p, "abmeldung-codes-fehlen");
    await ganz(p, "abmeldung-codes-fehlen");
    await codes(p, { ...CODES, vorne: "AO3" });
    await p.click("form button[type=submit]");
    await p.waitForSelector("#err-code_vorne");
    pruefe("O im Code wird erklärt", /Ziffer 1 oder 0/.test(await p.locator("#err-code_vorne").innerText()));
    pruefe("FIN zählt mit", (await p.locator("#stand-code_fin").innerText()).includes("17 von 17"));
    await p.fill("#code_vorne", "Ab3");
    await p.locator("#code_schein").fill("");
    await p.locator("[aria-label='Fahrzeugschein: Foto wählen']").setInputFiles(FOTO);
    await p.waitForSelector("text=Foto gewählt");
    pruefe("Foto statt Zeichen wird angenommen", true);
    const speicher = await p.evaluate(() => JSON.stringify(sessionStorage));
    pruefe("Codes und FIN nicht im Zwischenspeicher", !speicher.includes("x7K") && !speicher.includes("WVWZZZ"), speicher.slice(0, 200));
    await bild(p, "abmeldung-codes");
    await p.click("form button[type=submit]");
    await kontaktWeiter(p, { email: "stoerung@example.test" });
    await p.check("#consent");
    await p.check("#sofortbeginn");
    await reifen(p);
    await p.locator("form button[type=submit]").click();
    await p.waitForSelector("h2:has-text('Bestellung ist eingegangen')");
    pruefe("Bestellung geht trotz Ausfall ein", await p.locator("text=Es wurde nichts abgebucht").isVisible());
    const sp = await steuer({ tu: "post" });
    const team = sp.find((m) => /Abmeldung/.test(m.betreff))?.text ?? "";
    pruefe("Teammail mit Codes, FIN und Foto", team.includes("x7K") && team.includes("WVWZZZ1KZ6W123456") && team.includes("Code-Fahrzeugschein-Teil-I.png"), team.slice(0, 300));
    pruefe("Kundenmail ohne Codes", !sp.some((m) => m.an === "stoerung@example.test" && /x7K|WVWZZZ/.test(m.text + m.html)));
    await bild(p, "zahlung-gestoert");
    await p.click("button:has-text('Zahlung erneut versuchen')");
    await p.waitForSelector("text=lässt sich gerade nicht öffnen");
    pruefe("erneuter Versuch meldet die Störung verständlich", true);
    await steuer({ tu: "stripe", abfrage: "aus=0" });
    await Promise.all([p.waitForURL(/checkout\.stripe\.com/), p.click("button:has-text('Zahlung erneut versuchen')")]);
    pruefe("nach der Störung klappt die Zahlung", true);
    await p.context().close();
  }

  console.log("\n— Versand gestört");
  {
    const p = await seite("iPhone 14");
    await steuer({ tu: "mailaus", an: true });
    await p.goto("/auftrag/?leistung=neuzulassung");
    await p.click("form button[type=submit]");
    await kontaktWeiter(p, { email: "versand@example.test" });
    await p.check("#consent");
    await p.check("#sofortbeginn");
    await reifen(p);
    await p.locator("form button[type=submit]").click();
    await p.waitForSelector("text=Ihre Eingaben sind noch da");
    pruefe("Meldung mit WhatsApp und E-Mail", await p.locator("a:has-text('Per WhatsApp senden')").isVisible());
    await steuer({ tu: "mailaus", an: false });
    await steuer({ tu: "post" });
    await Promise.all([p.waitForURL(/checkout\.stripe\.com/), p.locator("form button[type=submit]").click()]);
    pruefe("zweiter Versuch kommt durch", true);
    await p.context().close();
  }

  console.log("\n— Angebot für Betriebe");
  {
    const p = await seite("iPhone 14");
    await steuer({ tu: "post" });
    await p.goto("/gewerbe/");
    pruefe("Gewerbeseite ohne seitlichen Überlauf", (await ueberlauf(p)) <= 0);
    await p.getByRole("button", { name: "Angebot anfordern" }).click();
    await p.waitForTimeout(200);
    pruefe("leeres Formular: Fokus auf dem ersten Fehler", (await p.evaluate(() => document.activeElement?.id)) === "gw-firma" && (await frei(p.locator("#gw-firma"))));
    await bild(p, "gewerbe-fehler");
    await p.fill("#gw-firma", "Autohaus Muster GmbH");
    await p.fill("#gw-name", "Kim Beispiel");
    await p.fill("#gw-phone", "0421 123456");
    await p.fill("#gw-email", "kim@autohaus.test");
    await p.fill("#gw-anmeldungen", "12");
    await p.check("#gw-consent");
    await p.waitForTimeout(3200); // Mindest-Ausfüllzeit der Spam-Abwehr
    await p.getByRole("button", { name: "Angebot anfordern" }).click();
    await p.getByRole("heading", { name: "Ihre Anfrage ist angekommen" }).waitFor({ timeout: 8000 });
    pruefe("Danke-Meldung ist zu sehen", await frei(p.getByRole("heading", { name: "Ihre Anfrage ist angekommen" })));
    await bild(p, "gewerbe-danke");
    await p.waitForTimeout(400);
    const post = await steuer({ tu: "post" });
    pruefe("Anfrage beim Team und Bestätigung beim Betrieb", post.length === 2 && post[0].betreff.includes("Autohaus Muster GmbH"), JSON.stringify(post.map((m) => m.betreff)));
    await p.context().close();
  }

  console.log("\n— Anfragen ohne Zahlung");
  {
    const p = await seite("iPhone 14");
    await steuer({ tu: "post" });
    await p.goto("/auftrag/?leistung=abmeldung");
    await p.check("#ohnecodes");
    pruefe("ohne Codes: Codefelder verschwinden", (await p.locator("#code_vorne").count()) === 0);
    pruefe("ohne Codes: Hinweis statt Bestellung", await p.locator("text=geht die Abmeldung nicht online").isVisible());
    await p.click("form button[type=submit]");
    await kontaktWeiter(p, { email: null });
    await p.check("#consent");
    pruefe("ohne Codes: kostenlose Anfrage", (await p.locator("form button[type=submit]").innerText()).trim() === "Anfrage kostenlos absenden");
    await reifen(p);
    await p.locator("form button[type=submit]").click();
    await p.waitForSelector("h2:has-text('Anfrage ist eingegangen')");
    const post = await steuer({ tu: "post" });
    pruefe("Team erfährt, dass Codes fehlen", post.some((m) => /KEIN Codefeld/.test(m.text)));
    await bild(p, "anfrage-fertig");
    await p.context().close();

    const g = await seite("Desktop");
    await g.goto("/auftrag/?leistung=halterwechsel");
    await g.click("form button[type=submit]");
    await kontakt(g, { email: "autohaus@example.test" });
    await g.check("#audience");
    await weiter(g);
    await g.waitForSelector("#err-firma");
    pruefe("Gewerbe: Firma ist Pflicht", true);
    await g.fill("#firma", "Autohaus Muster GmbH");
    await weiter(g);
    await g.check("#consent");
    await reifen(g);
    await bild(g, "gewerbe");
    await g.locator("form button[type=submit]").click();
    await g.waitForSelector("h2:has-text('Anfrage ist eingegangen')");
    const gp = await steuer({ tu: "post" });
    pruefe("Gewerbe: Firma kommt an, keine Zahlung", gp.some((m) => /Firma: Autohaus Muster GmbH/.test(m.text)) && !gp.some((m) => /Online-Zahlung/.test(m.betreff)));
    await g.context().close();
  }
} catch (e) {
  schlecht.push(`Abbruch: ${e.message}`);
  console.log(e);
} finally {
  await browser.close();
  server.stdin.end();
}
console.log(`\n${"─".repeat(60)}\n${ok} bestanden, ${schlecht.length} fehlgeschlagen`);
schlecht.forEach((s) => console.log(`  ✗ ${s}`));
process.exit(schlecht.length ? 1 : 0);
