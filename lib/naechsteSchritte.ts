import { getService } from "@/lib/services";

/** Leistungen, für die wir eine Vollmacht brauchen (steht in der Checkliste der Leistung). */
export function brauchtVollmacht(slug: string | undefined): boolean {
  return Boolean(slug && getService(slug)?.checklist.some((punkt) => /Vollmacht/.test(punkt)));
}

/** Was wir nach dem Eingang der Unterlagen tun – im letzten Schritt des Auftrags und nach der Zahlung. */
export function unserTeil(mitVollmacht: boolean): string {
  return mitVollmacht
    ? "Wir prüfen alles und erledigen den Rest bei der Behörde. Für die Vollmacht bestätigen Sie einmal digital Ihre Identität, den Link schicken wir Ihnen."
    : "Wir prüfen alles und erledigen den Rest bei der Behörde.";
}
