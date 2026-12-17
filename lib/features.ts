/**
 * Feature-Schalter.
 *
 * SERVICEBEDINGUNGEN_FREIGEGEBEN
 *   Die Seite /servicebedingungen/ ist ein Entwurf. Solange der Schalter
 *   false ist, steht sie nicht in Sitemap, Footer und "Über uns" und trägt
 *   noindex. Nach der rechtlichen Prüfung auf true setzen.
 *
 * Analyse: siehe lib/analytics.ts und docs/TRACKING.md.
 */
export const SERVICEBEDINGUNGEN_FREIGEGEBEN = false;

/**
 * Elektronische Widerrufsfunktion „Vertrag widerrufen“ (/widerruf/erklaeren/, § 356a BGB).
 * Eingeschaltet mit NEXT_PUBLIC_WIDERRUF=1; die Widerrufsbelehrung muss die Funktion dann nennen.
 */
export const WIDERRUFSFUNKTION_AN = process.env.NEXT_PUBLIC_WIDERRUF === "1";

/** Staging-Build (GitHub Pages): kein PHP, keine Indexierung. */
export const IS_STAGING = process.env.NEXT_PUBLIC_STAGING === "1";

/**
 * Vorschau auf der neuen Domain vor dem Livegang: vollwertige Website mit
 * funktionierendem Formular-Endpunkt, aber ohne Indexierung. Der Deploy-Workflow
 * setzt NEXT_PUBLIC_NOINDEX=1, solange config/migration.json auf "vorschau" steht.
 */
export const NOINDEX = IS_STAGING || process.env.NEXT_PUBLIC_NOINDEX === "1";
