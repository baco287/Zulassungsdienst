/* ==================================================================
   Google Search Console: echte Zahlen (Klicks, Impressionen, Position) für die
   Property https://kfz-zulassungsprofis.de/ (URL-Präfix).

   Zugang über ein Dienstkonto. Der Pfad zur Schlüsseldatei steht nur in SEO_GOOGLE_DIENSTKONTO.
   Fehlt er oder gibt es die Datei nicht, ist die Search Console „nicht verbunden“. Anders als
   im Vorbild (SEO Center von qontex.de) gibt es keinen Rückgriff auf eine Datei im Benutzerordner:
   Das Dienstkonto muss für diese Property eigens berechtigt sein.
   Der Schlüssel selbst wird nie ausgegeben. Nur Lesen (webmasters.readonly).
   Hinweis: Google hat für normale Seiten keine Schnittstelle zum Indexieren. Die
   „Indexing API“ ist nur für Stellenanzeigen und Livestreams gedacht und wird hier
   bewusst nicht benutzt.
   ================================================================== */
import crypto from "node:crypto";
import fs from "node:fs";
import { mitWiederholung } from "../kern/lauf.mjs";

export function dienstkontoDatei(umgebung = process.env) {
  const datei = umgebung.SEO_GOOGLE_DIENSTKONTO;
  return datei && fs.existsSync(datei) ? datei : null;
}

const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");

export function searchConsole(property, umgebung = process.env, holen = fetch) {
  const datei = dienstkontoDatei(umgebung);
  if (!datei) return null;
  let token = { wert: null, bis: 0 };

  async function anmelden() {
    if (token.bis > Date.now() + 60_000) return token.wert;
    const konto = JSON.parse(fs.readFileSync(datei, "utf8"));
    const s = Math.floor(Date.now() / 1000);
    const inhalt = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
      iss: konto.client_email, scope: "https://www.googleapis.com/auth/webmasters.readonly", aud: "https://oauth2.googleapis.com/token", iat: s, exp: s + 3600,
    })}`;
    const unterschrift = crypto.sign("RSA-SHA256", Buffer.from(inhalt), konto.private_key).toString("base64url");
    const a = await holen("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${inhalt}.${unterschrift}` }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!a.ok) throw Object.assign(new Error(`Google nimmt den Zugang nicht an (${a.status}).`), { status: a.status });
    const d = await a.json();
    token = { wert: d.access_token, bis: Date.now() + d.expires_in * 1000 };
    return token.wert;
  }

  const abfragen = (koerper) =>
    mitWiederholung(
      async () => {
        const a = await holen(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`, {
          method: "POST",
          headers: { Authorization: `Bearer ${await anmelden()}`, "Content-Type": "application/json" },
          body: JSON.stringify(koerper),
          signal: AbortSignal.timeout(30_000),
        });
        if (!a.ok) throw Object.assign(new Error(`Search Console antwortet mit ${a.status}.`), { status: a.status });
        return (await a.json()).rows ?? [];
      },
      { endgueltig: (e) => e.status && e.status !== 429 && e.status < 500 }
    );

  async function alles(startDate, endDate, dimensions, zusatz = {}) {
    const zeilen = [];
    for (let startRow = 0; ; startRow += 25_000) {
      const teil = await abfragen({ startDate, endDate, dimensions, rowLimit: 25_000, startRow, dataState: "all", ...zusatz });
      zeilen.push(...teil);
      if (teil.length < 25_000) return zeilen;
    }
  }

  return {
    name: "Google Search Console",
    einzeln: async (von, bis) =>
      (await alles(von, bis, ["date", "country", "device", "page", "query"])).map((z) => ({
        datum: z.keys[0], land: z.keys[1].toUpperCase(), geraet: z.keys[2], seite: z.keys[3], anfrage: z.keys[4],
        klicks: z.clicks, impressionen: z.impressions, position: z.position,
      })),
    summen: async (von, bis) =>
      (await alles(von, bis, ["date", "country"])).map((z) => ({ datum: z.keys[0], land: z.keys[1].toUpperCase(), klicks: z.clicks, impressionen: z.impressions, position: z.position })),
    /* Nur Googles KI-Antworten (KI-Übersicht, KI-Modus). Suchanfragen und Positionen gibt Google dafür nicht heraus.
       Die Tagessumme ist eine eigene Abfrage: Je Seite gezählt, zählen zwei Seiten in einer Antwort doppelt. */
    ki: async (von, bis) => {
      const bereich = { scope: "GENERATIVE_AI" };
      const tage = await alles(von, bis, ["date"], bereich);
      const seiten = await alles(von, bis, ["date", "page"], bereich);
      return {
        tage: tage.map((z) => ({ datum: z.keys[0], klicks: z.clicks, impressionen: z.impressions })),
        seiten: seiten.map((z) => ({ datum: z.keys[0], seite: z.keys[1], klicks: z.clicks, impressionen: z.impressions })),
      };
    },
  };
}
