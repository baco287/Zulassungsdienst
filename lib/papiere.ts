/**
 * Erkennungshilfe für Fahrzeugschein und Fahrzeugbrief (components/PapiereErkennen.tsx).
 *
 * Aufbau, Maße und Lage der Codefelder nach Anlage 6 (Teil I) und Anlage 8 (Teil II) der
 * Fahrzeug-Zulassungsverordnung, BGBl. 2023 I Nr. 199. Die Bilder sind eigene Zeichnungen mit
 * erfundenen Daten und tragen den Vermerk „Muster ohne Gültigkeit“.
 *
 * Alle Lagen sind Prozent von Breite und Höhe des Blatts.
 */

export interface Ausschnitt {
  x: number;
  y: number;
  b: number;
  h: number;
}

export interface Merkmal {
  /** Mittelpunkt der Zahl auf dem Blatt. */
  x: number;
  y: number;
  titel: string;
  text: string;
  /** Vergrößerter Ausschnitt neben dem Text. */
  lupe: Ausschnitt;
}

export interface PapierBlatt {
  /** Dateiname ohne Größe und Endung unter /images/papiere/. */
  bild: string;
  breite: number;
  hoehe: number;
  /** Breiten der beiden Dateien (-klein, -gross) für srcset. */
  stufen: [number, number];
  name: string;
  alt: string;
  merkmale: Merkmal[];
}

export type PapierId = "schein" | "brief";

export interface Papier {
  id: PapierId;
  titel: string;
  text: string;
  blaetter: PapierBlatt[];
}

// Umrechnung aus den Koordinaten der Zeichnungen (Schein 1584 × 792, Brief 1008 × 1463 ab 25/36).
const schein = (x: number, y: number) => ({ x: (x / 1584) * 100, y: (y / 792) * 100 });
const brief = (x: number, y: number) => ({ x: ((x - 25) / 1008) * 100, y: ((y - 36) / 1463) * 100 });
const lupeSchein = (x: number, y: number, b: number, h: number): Ausschnitt => ({
  ...schein(x, y),
  b: (b / 1584) * 100,
  h: (h / 792) * 100,
});
const lupeBrief = (x: number, y: number, b: number, h: number): Ausschnitt => ({
  ...brief(x, y),
  b: (b / 1008) * 100,
  h: (h / 1463) * 100,
});

export const papiere: Record<PapierId, Papier> = {
  schein: {
    id: "schein",
    titel: "Fahrzeugschein",
    text: "Amtlich: Zulassungsbescheinigung Teil\u00a0I. Zweimal gefaltet, aufgeklappt 21 × 10,5 cm. Er gehört ins Auto.",
    blaetter: [
      {
        bild: "papier-schein-vorne",
        breite: 1440,
        hoehe: 720,
        stufen: [720, 1440],
        name: "Vorderseite",
        alt: "Muster eines Fahrzeugscheins, Vorderseite: links oben steht „Zulassungsbescheinigung Teil I (Fahrzeugschein)“, rechts daneben die Tabelle mit den Fahrzeugdaten.",
        merkmale: [
          {
            ...schein(404, 116),
            titel: "Name oben links",
            text: "„Zulassungsbescheinigung Teil I“, darunter klein „(Fahrzeugschein)“.",
            lupe: lupeSchein(8, 24, 452, 64),
          },
          {
            ...schein(842, 113),
            titel: "Fahrgestellnummer in Feld E",
            text: "17 Zeichen, auch FIN genannt. Das ist nicht der Sicherheitscode.",
            lupe: lupeSchein(474, 92, 262, 42),
          },
        ],
      },
      {
        bild: "papier-schein-hinten",
        breite: 1440,
        hoehe: 720,
        stufen: [720, 1440],
        name: "Rückseite",
        alt: "Muster eines Fahrzeugscheins, Rückseite: Im linken Drittel sitzt über Behörde und Unterschrift das graue Codefeld mit grünem Rand.",
        merkmale: [
          {
            ...schein(494, 402),
            titel: "Codefeld links, über der Unterschrift",
            text: "Grau mit grünem Rand, vorhanden auf Fahrzeugscheinen ab 2015. Darunter liegt der Sicherheitscode mit sieben Zeichen.",
            lupe: lupeSchein(262, 396, 238, 163),
          },
        ],
      },
    ],
  },
  brief: {
    id: "brief",
    titel: "Fahrzeugbrief",
    text: "Amtlich: Zulassungsbescheinigung Teil\u00a0II. Ein einzelnes Blatt, 21 × 30,5 cm und damit etwas länger als A4. Er gehört nach Hause.",
    blaetter: [
      {
        bild: "papier-brief",
        breite: 1120,
        hoehe: 1626,
        stufen: [600, 1120],
        name: "Vorderseite",
        alt: "Muster eines Fahrzeugbriefs: oben in der Mitte steht „Zulassungsbescheinigung Teil II (Fahrzeugbrief)“, links in der Mitte sitzt das silberne Codefeld mit grünem Rand.",
        merkmale: [
          {
            ...brief(742, 133),
            titel: "Name oben in der Mitte",
            text: "„Zulassungsbescheinigung Teil II“, darunter klein „(Fahrzeugbrief)“.",
            lupe: lupeBrief(318, 117, 422, 48),
          },
          {
            ...brief(181, 549),
            titel: "Codefeld links, unter dem Datum",
            text: "Es glänzt silbern und hat einen grünen Rand, vorhanden auf Fahrzeugbriefen ab 2018. Darunter liegt der Sicherheitscode mit zwölf Zeichen.",
            lupe: lupeBrief(36, 543, 149, 196),
          },
          {
            ...brief(548, 758),
            titel: "Hinweis neben dem Feld",
            text: "Bitte ernst nehmen: Wer das Feld öffnet, macht den Brief ungültig. Legen Sie den Code erst frei, wenn wir Ihnen Bescheid geben.",
            lupe: lupeBrief(188, 714, 306, 86),
          },
        ],
      },
    ],
  },
};

/**
 * Welches Papier wir je Vorgang brauchen. `marke` steht neben dem Namen des Papiers.
 * Grundlage sind die Checklisten in lib/services.ts. Vorgänge, die hier fehlen, zeigen keine Erkennungshilfe.
 */
export const PAPIERE_JE_VORGANG: Record<string, { text: string; papiere: { id: PapierId; marke: string; noetig: boolean }[] }> = {
  neuzulassung: {
    text: "Für die Neuzulassung brauchen wir den Fahrzeugbrief oder das CoC-Papier des Herstellers. Einen Fahrzeugschein gibt es noch nicht, er kommt mit der Zulassung.",
    papiere: [{ id: "brief", marke: "Brauchen wir", noetig: true }],
  },
  ummeldung: {
    text: "Für die Ummeldung brauchen wir beide Papiere.",
    papiere: [
      { id: "schein", marke: "Brauchen wir", noetig: true },
      { id: "brief", marke: "Brauchen wir", noetig: true },
    ],
  },
  halterwechsel: {
    text: "Für die Umschreibung brauchen wir beide Papiere. Lassen Sie sich beim Kauf beide geben.",
    papiere: [
      { id: "schein", marke: "Brauchen wir", noetig: true },
      { id: "brief", marke: "Brauchen wir", noetig: true },
    ],
  },
  wiederzulassung: {
    text: "Für die Wiederzulassung brauchen wir beide Papiere. Der Fahrzeugschein ist der aus der Abmeldung.",
    papiere: [
      { id: "schein", marke: "Brauchen wir", noetig: true },
      { id: "brief", marke: "Brauchen wir", noetig: true },
    ],
  },
  adressaenderung: {
    text: "Für die neue Adresse brauchen wir nur den Fahrzeugschein, nicht den Fahrzeugbrief.",
    papiere: [
      { id: "schein", marke: "Brauchen wir", noetig: true },
      { id: "brief", marke: "Bleibt zu Hause", noetig: false },
    ],
  },
  abmeldung: {
    text: "Zum Abmelden brauchen wir den Fahrzeugschein von vorne und hinten. Den Fahrzeugbrief brauchen wir nur, wenn das Auto verwertet wurde.",
    papiere: [
      { id: "schein", marke: "Brauchen wir", noetig: true },
      { id: "brief", marke: "Nur bei Verwertung", noetig: false },
    ],
  },
};
