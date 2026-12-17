/**
 * Die sechs Hauptleistungen in einheitlicher Reihenfolge – für Kopfzeile,
 * Startseite und Auftragsassistent. Bewusst ein kleines eigenes Modul, damit
 * Client-Komponenten nicht die gesamten Startseitentexte mitladen.
 * Preise stehen in config/preise.json, Icons in lib/serviceIcons.ts.
 */
import { ZEIT } from "@/lib/betrieb";

export type VorgangSlug =
  | "neuzulassung"
  | "ummeldung"
  | "abmeldung"
  | "wiederzulassung"
  | "halterwechsel"
  | "adressaenderung";

export interface Vorgang {
  slug: VorgangSlug;
  label: string;
  /** Kurzbeschreibung in Auswahl, Leistungskarte und Auftragsassistent. */
  description: string;
  /** Eine Zeile für die Leistungsauswahl im Auftrag und am Handy (höchstens 28 Zeichen, sonst bricht sie um). */
  kurz: string;
}

export const vorgaenge: readonly Vorgang[] = [
  {
    slug: "neuzulassung",
    label: "Neuzulassung",
    description: "Erstmalige Zulassung eines Fahrzeugs auf Ihren Namen, zum Beispiel bei einem Neuwagen.",
    kurz: "Neuwagen erstmals zulassen",
  },
  {
    slug: "ummeldung",
    label: "Ummeldung",
    description: "Nach dem Umzug: Fahrzeug auf die neue Adresse ummelden, Kennzeichen auf Wunsch behalten.",
    kurz: "Umzug in anderen Bezirk",
  },
  {
    slug: "abmeldung",
    label: "Abmeldung",
    description: `Fahrzeug außer Betrieb setzen – meist ${ZEIT.abmeldung}, ganz ohne Versand.`,
    kurz: "Fahrzeug stilllegen",
  },
  {
    slug: "wiederzulassung",
    label: "Wiederzulassung",
    description: "Ein abgemeldetes Fahrzeug wieder in Betrieb nehmen.",
    kurz: "Stillgelegtes Auto anmelden",
  },
  {
    slug: "halterwechsel",
    label: "Halterwechsel",
    description: "Gebrauchtwagen gekauft? Wir schreiben das Fahrzeug auf Sie um.",
    kurz: "Gebrauchtwagen umschreiben",
  },
  {
    slug: "adressaenderung",
    label: "Adressänderung",
    description: "Nur die Anschrift in den Fahrzeugpapieren aktualisieren.",
    kurz: "Umzug im selben Bezirk",
  },
] as const;

export const istHauptleistung = (slug: string): slug is VorgangSlug =>
  vorgaenge.some((v) => v.slug === slug);
