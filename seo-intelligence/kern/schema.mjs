/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Aufbau von Antworten prüfen, ohne Zusatzpaket.

   Ersetzt Zod aus dem Vorbild (SEO Center von qontex.de), weil auf dem Server nur
   Node-Bordmittel laufen. Ein Schema kann zweierlei:
   - json(): JSON Schema für Claude (strukturierte Antwort). Längen und Mindestzahlen
     kann Claude dort nicht einhalten, deshalb stehen sie nur in der eigenen Prüfung.
   - safeParse(wert): prüft die Antwort selbst, Rückgabe wie bei Zod
     ({ success, data } oder { success: false, error: { issues: [{ path, message }] } }).
   ================================================================== */

const fehler = (pfad, message) => [{ path: pfad, message }];

function baue(json, pruefe) {
  return {
    json,
    pruefe,
    safeParse(wert) {
      const issues = pruefe(wert, []);
      return issues.length ? { success: false, error: { issues } } : { success: true, data: wert };
    },
  };
}

export const s = {
  text: ({ min = 0, max = Infinity } = {}) =>
    baue(
      () => ({ type: "string" }),
      (w, p) => (typeof w !== "string" ? fehler(p, "kein Text") : w.length < min || w.length > max ? fehler(p, `Länge ${w.length} statt ${min} bis ${max}`) : [])
    ),
  ganzzahl: () => baue(() => ({ type: "integer" }), (w, p) => (Number.isInteger(w) ? [] : fehler(p, "keine ganze Zahl"))),
  auswahl: (werte) => baue(() => ({ type: werte.every((w) => typeof w === "boolean") ? "boolean" : werte.every(Number.isInteger) ? "integer" : "string", enum: [...werte] }), (w, p) => (werte.includes(w) ? [] : fehler(p, `nicht erlaubt: ${String(w).slice(0, 40)}`))),
  liste: (element, { min = 0, max = Infinity } = {}) =>
    baue(
      () => ({ type: "array", items: element.json() }),
      (w, p) => {
        if (!Array.isArray(w)) return fehler(p, "keine Liste");
        if (w.length < min || w.length > max) return fehler(p, `${w.length} Einträge statt ${min} bis ${max}`);
        return w.flatMap((x, i) => element.pruefe(x, [...p, i]));
      }
    ),
  /* Alle Felder sind Pflicht, weitere Felder sind nicht erlaubt (wie es Claude bei strukturierten Antworten verlangt) */
  objekt: (felder) =>
    baue(
      () => ({
        type: "object",
        properties: Object.fromEntries(Object.entries(felder).map(([n, f]) => [n, f.json()])),
        required: Object.keys(felder),
        additionalProperties: false,
      }),
      (w, p) => {
        if (!w || typeof w !== "object" || Array.isArray(w)) return fehler(p, "kein Objekt");
        const fremd = Object.keys(w).filter((n) => !Object.hasOwn(felder, n));
        if (fremd.length) return fehler([...p, fremd[0]], "unbekanntes Feld");
        return Object.entries(felder).flatMap(([n, f]) => (Object.hasOwn(w, n) ? f.pruefe(w[n], [...p, n]) : fehler([...p, n], "fehlt")));
      }
    ),
};
