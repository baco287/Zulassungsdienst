/**
 * Zahlungsstand einer Bestellung abfragen und eine offene Zahlung fortsetzen (api/zahlung.php).
 *
 * Nötig ist entweder die Kennung der Stripe-Sitzung (Rückkehr von der Zahlungsseite) oder der
 * signierte Zahlungslink der Bestellung. Eine Auftragsnummer allein genügt nie. Der Server
 * liefert weder Namen noch Kontaktdaten.
 */
import { stripeAdresse } from "./order";

/** Seite mit dem Zahlungsstand. Der Schlüssel steht hinter „#“ und landet so nie in Server-Protokollen. */
export const zahlungSeite = (reference: string, link: string): string =>
  `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/auftrag/bezahlt/?ref=${encodeURIComponent(reference)}#z=${link}`;

const ENDPUNKT = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/zahlung.php`;

export const ZAHLUNG_STAENDE = ["bezahlt", "wartet", "offen", "abgelaufen", "erstattet", "fehlgeschlagen", "unbekannt"] as const;
export type ZahlungStand = (typeof ZAHLUNG_STAENDE)[number];

export interface ZahlungAuskunft {
  /** false = der Stand ließ sich nicht ermitteln (Verbindung, Link abgelaufen, Dienst gestört). */
  ok: boolean;
  stand: ZahlungStand;
  reference: string;
  /** Betrag, fertig formatiert mit Eurozeichen. */
  betrag: string;
  /** Kürzel der Leistung, z. B. „halterwechsel“. */
  leistung: string;
  /** true = Abmeldung mit allen Codes und FIN bestellt; nicht noch einmal nach Unterlagen fragen. */
  codes?: boolean;
  checkoutUrl?: string;
  error?: string;
}

interface Abfrage {
  /** Kennung der Stripe-Sitzung, cs_… */
  sitzung?: string;
  /** Signierter Zahlungslink. */
  link?: string;
  /** true = Zahlungsseite öffnen (nur mit `link`). */
  bezahlen?: boolean;
}

const text = (wert: unknown): string => (typeof wert === "string" ? wert : "");

/** Wirft nicht: Bei jeder Störung kommt `ok: false` mit einer verständlichen Meldung zurück. */
export async function zahlungAbfragen({ sitzung, link, bezahlen }: Abfrage): Promise<ZahlungAuskunft> {
  const body = new FormData();
  if (sitzung) body.set("session_id", sitzung);
  else if (link) body.set("z", link);
  if (bezahlen) body.set("aktion", "bezahlen");
  try {
    const antwort = await fetch(ENDPUNKT, { method: "POST", body });
    const d = (await antwort.json()) as Record<string, unknown>;
    const stand = ZAHLUNG_STAENDE.find((s) => s === d.stand) ?? "unbekannt";
    return {
      ok: antwort.ok && d.ok === true,
      stand,
      reference: text(d.reference),
      betrag: text(d.betrag),
      leistung: text(d.leistung),
      codes: d.codes === true,
      checkoutUrl: stripeAdresse(d.checkoutUrl),
      error: text(d.error) || undefined,
    };
  } catch {
    return {
      ok: false,
      stand: "unbekannt",
      reference: "",
      betrag: "",
      leistung: "",
      error: "Die Verbindung zum Server kam nicht zustande. Bitte prüfen Sie Ihre Internetverbindung.",
    };
  }
}
