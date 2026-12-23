/**
 * Landingpages für Anzeigen (z. B. Google Ads): schlanker Kopf ohne Menü, kurzer Fuß nur mit
 * Pflichtlinks, keine Aktionsleiste oben und die schmale Einwilligungsleiste statt des Fensters.
 * So gibt es auf der Seite nur einen Weg: bestellen oder per WhatsApp fragen.
 */
export const LANDINGPAGE = /^\/auto-anmelden(\/|$)/;

export const istLandingpage = (pfad: string | null | undefined): boolean => LANDINGPAGE.test(pfad ?? "");

/**
 * Auftrag, Zahlungsstand und Unterlagen: ruhige Kopfzeile nur mit Logo, WhatsApp und Telefon, kurzer
 * Fuß mit den Pflichtlinks. Wer bestellt, soll nicht vom Menü abgelenkt werden.
 */
export const istAuftrag = (pfad: string | null | undefined): boolean => /^\/(auftrag|unterlagen)(\/|$)/.test(pfad ?? "");
