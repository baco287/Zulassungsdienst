/**
 * Sicherheitscodes und Fahrgestellnummer im Auftragsformular (components/auftrag/CodeFelder.tsx).
 *
 * Je Feld genügt ein Foto oder die eingetippte Zeichenfolge, wie auf autoabmelden-online.de.
 *  - Abmeldung: Pflicht (Vorgabe des Betreibers, 22.12.2026). Ohne Codes geht sie nicht online; dann bleibt die kostenlose Anfrage.
 *  - Zulassungen: freiwillig, nur wenn die Codes schon freigelegt sind. Keine Siegel, denn mit freigelegten
 *    Siegeln darf das Auto nicht mehr fahren (§ 21 Abs. 3 FZV).
 *
 * Längen und Zeichenvorrat nach Anlage 5 und 6 FZV: Siegel 3, Fahrzeugschein 7, Fahrzeugbrief 12 Zeichen, Groß- und
 * Kleinschreibung zählt, I, i, l, O und o kommen nicht vor. Fahrgestellnummer 17 Zeichen ohne I, O und Q; vor 1981 gab es
 * kürzere, dafür ist das Foto der Ausweg. Belege: Material/Autoabmelden-Online/Fakten-Abmeldung.md.
 * Dieselben Regeln stehen in public/api/auftrag.php (CODE_FELDER, codesEinlesen).
 *
 * Eingaben bleiben nur im Arbeitsspeicher der Seite: nie im sessionStorage, nie in der Auswertung oder bei Werbediensten.
 */

export type CodeArt = "vorne" | "hinten" | "schein" | "brief" | "fin";

export interface CodeFeld {
  art: CodeArt;
  name: string;
  hilfe: string;
  laenge: number;
}

export const CODE_FELDER: Record<CodeArt, CodeFeld> = {
  vorne: { art: "vorne", name: "Siegel vorne", hilfe: "Code unter der Plakette des vorderen Kennzeichens.", laenge: 3 },
  hinten: { art: "hinten", name: "Siegel hinten", hilfe: "Code unter der Plakette des hinteren Kennzeichens.", laenge: 3 },
  schein: { art: "schein", name: "Fahrzeugschein", hilfe: "Freigelegtes Codefeld auf der Rückseite, links.", laenge: 7 },
  brief: {
    art: "brief",
    name: "Fahrzeugbrief",
    hilfe: "Codefeld links auf der Vorderseite. Nur angeben, wenn es schon offen ist: Ein geöffnetes Feld macht den Brief ungültig.",
    laenge: 12,
  },
  fin: { art: "fin", name: "Fahrgestellnummer (FIN)", hilfe: "Feld E vorne im Fahrzeugschein.", laenge: 17 },
};

/** Hilfe zur Fahrgestellnummer, wenn es noch keinen Fahrzeugschein gibt. */
const FIN_OHNE_SCHEIN = "Feld E im Fahrzeugbrief oder im CoC-Papier.";

/** Welche Felder das Formular für eine Leistung zeigt; null = keine. */
const ARTEN: Record<string, CodeArt[]> = {
  abmeldung: ["vorne", "hinten", "schein", "fin"],
  neuzulassung: ["brief", "fin"],
  ummeldung: ["schein", "brief", "fin"],
  halterwechsel: ["schein", "brief", "fin"],
  wiederzulassung: ["schein", "brief", "fin"],
};

export function codeFelder(slug: string): CodeFeld[] | null {
  const arten = ARTEN[slug];
  if (!arten) return null;
  return arten.map((art) => (art === "fin" && !arten.includes("schein") ? { ...CODE_FELDER.fin, hilfe: FIN_OHNE_SCHEIN } : CODE_FELDER[art]));
}

/** Bei der Abmeldung sind die Felder Pflicht, sonst freiwillig. */
export const codesPflicht = (slug: string): boolean => slug === "abmeldung";

export interface CodeEingabe {
  text: string;
  datei: File | null;
}
export type CodeWerte = Partial<Record<CodeArt, CodeEingabe>>;

/** Leerzeichen fallen weg; bei der Fahrgestellnummer auch Punkte und Bindestriche, und sie wird großgeschrieben. */
export function codeNormal(art: CodeArt, text: string): string {
  return art === "fin" ? text.replace(/[\s.-]/g, "").toUpperCase() : text.replace(/\s/g, "");
}

/**
 * Fehlermeldung zu einem Feld oder null. Pflichtfelder brauchen ein Foto oder die Zeichen; Eingetipptes wird immer
 * geprüft, außer bei der Fahrgestellnummer mit Foto (ältere Fahrzeuge haben kürzere Nummern).
 */
export function codeFehler(feld: CodeFeld, eingabe: CodeEingabe | undefined, pflicht: boolean): string | null {
  const text = codeNormal(feld.art, eingabe?.text ?? "");
  const foto = Boolean(eingabe?.datei);
  if (feld.art === "fin") {
    if (foto) return null;
    if (!text) return pflicht ? `Bitte Foto der Vorderseite wählen oder die ${feld.laenge} Zeichen aus Feld E eintippen.` : null;
    if (/[^A-Z0-9]/.test(text)) return "In der Fahrgestellnummer gibt es nur Buchstaben und Ziffern.";
    if (text.length !== feld.laenge) {
      return `Die Fahrgestellnummer hat ${feld.laenge} Zeichen, hier stehen ${text.length}. Ist sie bei Ihrem älteren Fahrzeug kürzer? Dann wählen Sie bitte ein Foto.`;
    }
    if (/[IOQ]/.test(text)) return "I, O und Q kommen in der Fahrgestellnummer nicht vor. Meist ist die Ziffer 1 oder 0 gemeint.";
    return null;
  }
  if (!text) return pflicht && !foto ? `Bitte Foto wählen oder die ${feld.laenge} Zeichen eintippen.` : null;
  if (text.length !== feld.laenge || /[^a-z0-9]/i.test(text)) return `Dieser Code hat genau ${feld.laenge} Zeichen, nur Buchstaben und Ziffern.`;
  if (/[IilOo]/.test(text)) return "I, i, l und O kommen in den Codes nicht vor. Meist ist die Ziffer 1 oder 0 gemeint.";
  return null;
}

/** Name des Formularfelds und der Fehlermeldung, wie ihn auch api/auftrag.php zurückmeldet. */
export const codeFeldName = (art: CodeArt): `code_${CodeArt}` => `code_${art}`;

/**
 * Verkleinert große Handyfotos vor dem Versand (längste Seite 2400 px, JPEG). Ein Code bleibt darauf gut lesbar, der
 * Versand wird aber um ein Vielfaches kleiner und damit am Handy verlässlicher. Klappt es nicht (HEIC außerhalb von
 * Safari, altes Gerät), geht das Original.
 */
export async function fotoVerkleinern(file: File): Promise<File> {
  const GRENZE = 2400;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bild = await createImageBitmap(file);
    const faktor = Math.min(1, GRENZE / Math.max(bild.width, bild.height));
    const breite = Math.round(bild.width * faktor);
    const hoehe = Math.round(bild.height * faktor);
    const leinwand = document.createElement("canvas");
    leinwand.width = breite;
    leinwand.height = hoehe;
    const ctx = leinwand.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bild, 0, 0, breite, hoehe);
    bild.close();
    const blob = await new Promise<Blob | null>((fertig) => leinwand.toBlob(fertig, "image/jpeg", 0.88));
    if (!blob || blob.size === 0 || blob.size >= file.size) return file;
    const stamm = file.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${stamm}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}
