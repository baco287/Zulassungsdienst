/**
 * Echte Kundenbewertungen.
 *
 * NUR ECHTE, ÜBERPRÜFBARE BEWERTUNGEN eintragen – z. B. aus dem
 * Google-Unternehmensprofil, mit Link zur Originalbewertung. Erfundene,
 * gekaufte oder als „Beispiel“ formulierte Stimmen sind unzulässig
 * (§ 5 und § 5b UWG). Solange die Liste leer ist, zeigt die Website KEINE
 * Bewertungen und KEINE Sterne an.
 *
 * Vor dem Eintragen: Zustimmung bzw. Nutzungsrechte prüfen (Google-Richtlinien
 * für die Anzeige von Rezensionen) und nur Vornamen oder Initialen verwenden.
 */
export interface Review {
  /** Vorname oder Initiale, wie in der Originalbewertung. */
  author: string;
  /** Sterne 1–5, wie in der Originalbewertung. */
  rating: 1 | 2 | 3 | 4 | 5;
  /** Wörtlicher Text der Originalbewertung (gekürzt nur mit „…“). */
  text: string;
  /** ISO-Datum der Originalbewertung, falls bekannt. */
  date?: string;
  /** Herkunft, z. B. "Google" oder "Kundengespräch". */
  source: string;
  /** Link zur Originalbewertung bzw. zum Profil, falls online. */
  url?: string;
  /** Vorgang, falls aus der Bewertung erkennbar. */
  service?: string;
}

/**
 * Stimmen aus Gesprächen mit Kundinnen und Kunden nach abgeschlossenem Auftrag (Dezember 2026).
 * Laut Mariam (21.12.2026): eigene Worte der Kunden, Sterne von ihnen vergeben, Zustimmung zur
 * Veröffentlichung mit Vorname und Initial liegt vor. Hinweis zur Prüfung steht auf der Seite (§ 5b Abs. 3 UWG).
 */
export const reviews: Review[] = [
  {
    author: "Michael W.",
    rating: 5,
    text: "Hätte nicht gedacht, dass eine Autoanmeldung so unkompliziert sein kann. Alles bequem von zu Hause erledigt und keinen Termin bei der Zulassungsstelle gebraucht. Wirklich praktisch!",
    source: "Kundengespräch",
  },
  {
    author: "Thomas K.",
    rating: 5,
    text: "Super Service! Hatte anfangs noch ein paar Fragen zu den Unterlagen, die mir direkt per WhatsApp beantwortet wurden. Alles hat problemlos geklappt. Gerne wieder!",
    source: "Kundengespräch",
  },
  {
    author: "Andreas H.",
    rating: 5,
    text: "Gerade wenn man berufstätig ist, ist dieser Service Gold wert. Kein langes Warten auf einen Termin und kein unnötiger Stress. Bin sehr zufrieden.",
    source: "Kundengespräch",
  },
  {
    author: "Julia S.",
    rating: 4,
    text: "Alles ging super schnell und unkompliziert. Bin echt zufrieden, danke euch!",
    source: "Kundengespräch",
  },
  {
    author: "Emre Y.",
    rating: 5,
    text: "War erst etwas skeptisch, weil ich mein Auto noch nie online angemeldet habe. Aber es hat alles wunderbar funktioniert. Würde ich beim nächsten Auto wieder so machen. 😊",
    source: "Kundengespräch",
  },
];

/** Hinweis, wie die Bewertungen geprüft werden (Pflicht nach § 5b Abs. 3 UWG, sobald Bewertungen gezeigt werden). */
export const BEWERTUNGEN_PRUEFHINWEIS =
  "So prüfen wir Bewertungen: Alle Stimmen stammen von Kundinnen und Kunden, die bei uns eine Zulassung beauftragt haben. Wir haben sie nach Abschluss des Auftrags um ihre Meinung gebeten und veröffentlichen sie mit ihrer Zustimmung.";

/**
 * Link zum Google-Unternehmensprofil (Rezensionen), sobald vorhanden.
 * Wird für den Bewertungs-Link in E-Mails und auf der Website genutzt.
 * Leer lassen, solange es kein Profil gibt.
 */
export const googleReviewUrl = process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL ?? "";

/** Durchschnitt nur aus echten Bewertungen; null, wenn keine vorhanden. */
export function averageRating(): { value: number; count: number } | null {
  if (reviews.length === 0) return null;
  const sum = reviews.reduce((s, r) => s + r.rating, 0);
  return { value: Math.round((sum / reviews.length) * 10) / 10, count: reviews.length };
}
