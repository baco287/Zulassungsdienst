/**
 * Zwischenspeicher der Bestellstrecke im offenen Browser-Tab (sessionStorage).
 *
 *  - Entwurf: Eingaben des Formulars, damit nichts verloren geht, wenn das Handy die Seite neu lädt.
 *  - Bestellung: Auftragsnummer, Zahlungslink und Kontaktdaten der letzten Bestellung. Damit lässt
 *    sich eine abgebrochene Zahlung fortsetzen, und die Unterlagen-Seite fragt nicht alles noch einmal.
 *
 * Bleibt im Gerät des Kunden, nie im localStorage, und ist weg, sobald der Tab geschlossen wird.
 * Dateien, Einwilligungen, Ausweisdaten und Sicherheitscodes werden hier nie abgelegt.
 */
import type { OrderRequest } from "./types";

export type KennzeichenWahl = "zuteilen" | "reserviert" | "service";

export interface Auswahl {
  /** Neue Kennzeichenschilder mitbestellen (kostenpflichtig, nie vorausgewählt). */
  schilder: boolean;
  /** „service“ ist kostenpflichtig und nie vorausgewählt. */
  kennzeichen: KennzeichenWahl;
  /** Reserviertes Kennzeichen oder Wunschkombination. */
  kennzeichenText: string;
  /** Nur Abmeldung: Das Fahrzeug hat keine Sicherheitscodes – dann eine kostenlose Anfrage statt einer Bestellung. */
  ohneCodes: boolean;
  /** Nur Abmeldung: nur hinten ein Kennzeichen (Motorrad, Roller, Anhänger), das Siegel vorne entfällt. */
  einSchild: boolean;
  /** Nur Gewerbe. */
  firma: string;
}

export const LEERE_AUSWAHL: Auswahl = { schilder: false, kennzeichen: "zuteilen", kennzeichenText: "", ohneCodes: false, einSchild: false, firma: "" };

export interface Entwurf {
  values: Omit<OrderRequest, "consent">;
  auswahl: Auswahl;
  step: number;
  /** Kennung des letzten Absendeversuchs samt Inhalt, auf den sie sich bezieht. */
  vorgang?: { id: string; inhalt: string };
}

export interface LetzteBestellung {
  reference: string;
  leistung: string;
  zahlungslink: string;
  /** true, sobald keine Zahlung mehr aussteht (bezahlt, unterwegs oder keine Online-Zahlung). */
  erledigt: boolean;
  name: string;
  email: string;
  phone: string;
  zeit: number;
}

const ENTWURF = "kzp:auftrag:v2";
const BESTELLUNG = "kzp:bestellung:v1";
/** So lange bietet die Website die letzte Bestellung zum Fortsetzen an. */
const BESTELLUNG_GILT_MS = 24 * 60 * 60 * 1000;

function lies<T>(schluessel: string): T | null {
  try {
    const roh = sessionStorage.getItem(schluessel);
    return roh ? (JSON.parse(roh) as T) : null;
  } catch {
    return null;
  }
}

function schreib(schluessel: string, wert: unknown): void {
  try {
    if (wert === null) sessionStorage.removeItem(schluessel);
    else sessionStorage.setItem(schluessel, JSON.stringify(wert));
  } catch {
    /* Speicher gesperrt (Privatmodus) – dann eben ohne Zwischenspeichern */
  }
}

export const leseEntwurf = (): Entwurf | null => {
  const e = lies<Entwurf>(ENTWURF);
  return e?.values ? { ...e, auswahl: { ...LEERE_AUSWAHL, ...e.auswahl } } : null;
};
export const schreibeEntwurf = (e: Entwurf | null): void => schreib(ENTWURF, e);

export const leseBestellung = (): LetzteBestellung | null => {
  const b = lies<LetzteBestellung>(BESTELLUNG);
  return b?.reference && Date.now() - b.zeit < BESTELLUNG_GILT_MS ? b : null;
};
export const schreibeBestellung = (b: LetzteBestellung | null): void => schreib(BESTELLUNG, b);

/** Zugang zur Zahlungsseite eines Auftrags. Steht nur kurz in der Adresse und liegt danach hier, damit Neuladen klappt. */
export interface ZahlungsZugang {
  ref: string;
  sitzung: string;
  link: string;
}
const ZUGANG = "kzp:zahlungszugang:v1";
export const leseZugang = (): ZahlungsZugang | null => lies<ZahlungsZugang>(ZUGANG);
export const schreibeZugang = (z: ZahlungsZugang): void => schreib(ZUGANG, z);

/** Nach der Zahlung: nicht mehr zum Bezahlen auffordern, Kontaktdaten für die Unterlagen behalten. */
export function bestellungErledigt(reference: string): void {
  const b = leseBestellung();
  if (b && b.reference === reference) schreibeBestellung({ ...b, erledigt: true });
}

/** Zufällige Kennung für einen Absendeversuch (api/auftrag.php erwartet 16–40 Zeichen aus 0-9, a-f und Bindestrich). */
export function neueKennung(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
