/**
 * Unterlagen-Checkliste für die Kfz-Zulassung, gegliedert nach Grundausstattung
 * und Sonderfällen.
 *
 * Eine Quelle für die Druckvorlage (/vorlagen/checkliste-zulassung/) und den
 * Zulassungs-Check (/rechner/zulassungs-check/), der daraus die Sonderfälle
 * Firmenfahrzeug und Import ergänzt. Die Unterlagen je Leistung stehen in
 * lib/services.ts (`checklist`).
 */

export type ChecklistenAbschnittId = "grundausstattung" | "gebrauchtwagen" | "firma" | "import" | "abmeldung";

export interface ChecklistenAbschnitt {
  id: ChecklistenAbschnittId;
  title: string;
  items: string[];
}

export const checklisteAbschnitte: readonly ChecklistenAbschnitt[] = [
  {
    id: "grundausstattung",
    title: "Für jede Zulassung (Grundausstattung)",
    items: [
      "Personalausweis oder Reisepass (bei Reisepass zusätzlich Meldebescheinigung)",
      "eVB-Nummer der Kfz-Haftpflichtversicherung (7-stellig)",
      "SEPA-Lastschriftmandat für die Kfz-Steuer (Bankverbindung bereithalten)",
      "Zulassungsbescheinigung Teil II (Fahrzeugbrief) bzw. CoC-Papier beim Neuwagen",
    ],
  },
  {
    id: "gebrauchtwagen",
    title: "Zusätzlich beim Gebrauchtwagen (Umschreibung)",
    items: [
      "Zulassungsbescheinigung Teil I (Fahrzeugschein)",
      "Nachweis der gültigen Hauptuntersuchung (HU)",
      "Kaufvertrag (empfohlen)",
      "Bisherige Kennzeichen, falls das Fahrzeug noch zugelassen ist",
    ],
  },
  {
    id: "firma",
    title: "Zusätzlich beim Firmenfahrzeug",
    items: [
      "Handelsregisterauszug oder Gewerbeanmeldung",
      "Vollmacht der Geschäftsführung, falls eine andere Person unterschreibt",
    ],
  },
  {
    id: "import",
    title: "Zusätzlich beim Import",
    items: [
      "EU-Import: CoC-Papier (EG-Übereinstimmungsbescheinigung) und ausländische Fahrzeugdokumente",
      "Nicht-EU-Import: Vollgutachten nach § 21 StVZO und Zollunbedenklichkeitsbescheinigung",
    ],
  },
  {
    id: "abmeldung",
    title: "Bei Abmeldung (Außerbetriebsetzung)",
    items: [
      "Zulassungsbescheinigung Teil I mit freigelegtem Sicherheitscode",
      "Beide Kennzeichen bzw. deren freigelegte Plaketten-Sicherheitscodes",
      "Bei Verschrottung: Verwertungsnachweis des zertifizierten Demontagebetriebs",
    ],
  },
];

export function checklistenAbschnitt(id: ChecklistenAbschnittId): ChecklistenAbschnitt {
  const abschnitt = checklisteAbschnitte.find((a) => a.id === id);
  if (!abschnitt) throw new Error(`Checklisten-Abschnitt ${id} fehlt`);
  return abschnitt;
}
