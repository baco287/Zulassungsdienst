/* ==================================================================
   DataForSEO: Suchvolumen und Wettbewerb (kostenpflichtig, standardmäßig aus).

   Läuft nur, wenn beides stimmt: „bezahlteAnbindungen.dataforseo“ steht in
   einstellungen.json auf true UND die Zugangsdaten sind als DATAFORSEO_LOGIN und
   DATAFORSEO_PASSWORT gesetzt. Die Kosten zählen in dasselbe Limit wie Claude.
   Stand 18.12.2026: nach der Anleitung des Anbieters gebaut, aber ohne Zugang noch
   nicht gegen den echten Dienst erprobt.
   ================================================================== */
import { jetzt } from "../kern/db.mjs";
import { limitPruefen } from "../kern/ki.mjs";

/* Google-Ortsnummern der Länder */
const ORT = { DE: 2276 };
const HOECHSTPREIS = 0.1;

export function dataforseo(einstellungen, umgebung = process.env, holen = fetch) {
  if (!einstellungen.bezahlteAnbindungen?.dataforseo || !umgebung.DATAFORSEO_LOGIN || !umgebung.DATAFORSEO_PASSWORT) return null;
  const zugang = `Basic ${Buffer.from(`${umgebung.DATAFORSEO_LOGIN}:${umgebung.DATAFORSEO_PASSWORT}`).toString("base64")}`;
  return {
    name: "DataForSEO",
    /* → [{ begriff, volumen | null }], höchstens 700 Begriffe je Anfrage */
    async suchvolumen(k, begriffe, markt) {
      limitPruefen(k.db, einstellungen.kostenlimitDollar, k.laufId, HOECHSTPREIS);
      const a = await holen("https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live", {
        method: "POST",
        headers: { Authorization: zugang, "Content-Type": "application/json" },
        body: JSON.stringify([{ location_code: ORT[markt], language_code: "de", keywords: begriffe.slice(0, 700) }]),
        signal: AbortSignal.timeout(60_000),
      });
      if (!a.ok) throw new Error(`DataForSEO antwortet mit ${a.status}.`);
      const d = await a.json();
      k.db.tun(
        "INSERT INTO verbrauch (lauf_id, modul, dienst, modell, dollar, zeit) VALUES (?, 'Keyword Research: Suchvolumen', 'dataforseo', 'search_volume', ?, ?)",
        k.laufId ?? null, d.cost ?? HOECHSTPREIS, jetzt()
      );
      const aufgabe = d.tasks?.[0];
      if (aufgabe?.status_code !== 20000) throw new Error(`DataForSEO meldet: ${aufgabe?.status_message ?? "unbekannter Fehler"}`);
      return (aufgabe.result ?? []).map((r) => ({ begriff: r.keyword, volumen: r.search_volume ?? null }));
    },
  };
}
