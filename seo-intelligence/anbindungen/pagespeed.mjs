/* Messwerte echter Besucher (Core Web Vitals, 75. Perzentil) aus dem Chrome-Bericht von
   Google. Kostenlos, braucht aber einen Schlüssel (PAGESPEED_SCHLUESSEL). Hat die Website
   zu wenige Besucher, liefert Google nichts: Dann steht überall „unbekannt“. */
export const GRENZEN = { lcp: 2500, inp: 200, cls: 0.1 };

export function pagespeed(umgebung = process.env, holen = fetch) {
  if (!umgebung.PAGESPEED_SCHLUESSEL) return null;
  return {
    name: "Chrome-Bericht (CrUX)",
    async werte(url) {
      const a = await holen("https://chromeuxreport.googleapis.com/v1/records:queryRecord", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": umgebung.PAGESPEED_SCHLUESSEL },
        body: JSON.stringify({ origin: url, formFactor: "PHONE" }),
        signal: AbortSignal.timeout(30_000),
      });
      if (a.status === 404) return null;
      if (!a.ok) throw new Error(`Der Chrome-Bericht antwortet mit ${a.status}.`);
      const m = (await a.json()).record?.metrics ?? {};
      const p75 = (name) => (m[name]?.percentiles?.p75 === undefined ? null : Number(m[name].percentiles.p75));
      return { lcp: p75("largest_contentful_paint"), inp: p75("interaction_to_next_paint"), cls: p75("cumulative_layout_shift") };
    },
  };
}
