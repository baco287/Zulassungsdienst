/**
 * Zulassungs-Check (/rechner/zulassungs-check/): Fragen, Vorgangszuordnung,
 * Unterlagen und Einschätzung „selbst über i-Kfz möglich?“.
 *
 * Reine Logik ohne Oberfläche, läuft vollständig im Browser. Keine Speicherung,
 * keine Übertragung der Antworten.
 *
 * Datenquellen (nicht duplizieren):
 *  - Vorgänge und Bezeichnungen: lib/vorgaenge.ts, lib/services.ts
 *  - Unterlagen je Leistung: lib/services.ts (`checklist`)
 *  - Sonderfälle Firma und Import: lib/checkliste.ts
 *
 * Fachliche Grundlage der i-Kfz-Einschätzung (Stand der Prüfung 30.11.2026):
 *  - Identifizierung: § 20 Abs. 2 und 3 FZV; Privatpersonen mit Online-Ausweis
 *    oder BundID mit ELSTER-Zertifikat (BMV), Firmen und beruflich Selbstständige
 *    über ein Organisationskonto. Abmeldung ohne Identifizierung (§ 24 Abs. 4 FZV).
 *  - Sicherheitscodes: § 21 FZV; welche Codes je Vorgang: §§ 24, 26, 27, 29, 30 FZV
 *    und BMV-Übersicht. Codes auf Fahrzeugscheinen in der Regel ab 2015, auf
 *    Fahrzeugbriefen ab 2018 (lib/ratgeber.ts, fahrzeugpapiere-sicherheitscodes).
 *  - Bezahlung der Gebühr vor dem Absenden: § 20 Abs. 5 FZV, ePayment der Behörde (BMV).
 * Die Einschätzung ist eine Orientierung; entscheidend ist die zuständige Behörde.
 */
import { getService } from "@/lib/services";
import { vorgaenge, type VorgangSlug } from "@/lib/vorgaenge";
import { checklistenAbschnitt } from "@/lib/checkliste";

export type Situation = "neu" | "gebraucht" | "wieder" | "umzug" | "abmelden";
export type JaNein = "ja" | "nein" | "unsicher";
export type GebrauchtStatus = "angemeldet" | "abgemeldet" | "unsicher";
export type UmzugArt = "anderer-bezirk" | "gleicher-bezirk" | "unsicher";
export type Halter = "privat" | "firma";

export interface Antworten {
  situation?: Situation;
  /** Nur bei „Gebrauchtwagen gekauft“: Ist das Fahrzeug noch angemeldet? */
  gebraucht?: GebrauchtStatus;
  /** Nur bei Umzug: anderer Zulassungsbezirk? */
  umzug?: UmzugArt;
  /** Nicht bei Abmeldung. */
  halter?: Halter;
  /** Online ausweisen (Privatperson) bzw. Organisationskonto (Firma). Nicht bei Abmeldung. */
  ausweis?: JaNein;
  /** Nötige Sicherheitscodes auf den Papieren vorhanden? */
  papiere?: JaNein;
  /** Gebühr online bezahlen? */
  zahlung?: JaNein;
}

export type FrageId = keyof Antworten;

export interface Option {
  wert: string;
  label: string;
  /** Kleine Zusatzzeile unter der Auswahl. */
  zusatz?: string;
}

export interface Frage {
  id: FrageId;
  /** Kennung der Fragefassung: Ändert sie sich, wird die bisherige Antwort verworfen. */
  fassung: string;
  frage: string;
  hilfe?: string;
  optionen: Option[];
}

const JA_NEIN_UNSICHER = (ja: string, nein: string): Option[] => [
  { wert: "ja", label: ja },
  { wert: "nein", label: nein },
  { wert: "unsicher", label: "Weiß ich nicht" },
];

const SITUATION: Frage = {
  id: "situation",
  fassung: "situation",
  frage: "Was möchten Sie erledigen?",
  optionen: [
    { wert: "neu", label: "Neues Fahrzeug erstmals zulassen", zusatz: "Neuwagen oder Import, noch nie in Deutschland zugelassen" },
    { wert: "gebraucht", label: "Gebrauchtwagen gekauft", zusatz: "Das Fahrzeug soll auf Sie umgeschrieben werden" },
    { wert: "wieder", label: "Eigenes abgemeldetes Fahrzeug wieder anmelden" },
    { wert: "umzug", label: "Umgezogen", zusatz: "Die neue Adresse muss in die Fahrzeugpapiere" },
    { wert: "abmelden", label: "Fahrzeug abmelden", zusatz: "Verkauft, verschrottet oder stillgelegt" },
  ],
};

const GEBRAUCHT: Frage = {
  id: "gebraucht",
  fassung: "gebraucht",
  frage: "Ist der Gebrauchtwagen noch angemeldet?",
  optionen: [
    { wert: "angemeldet", label: "Ja, er ist noch angemeldet" },
    { wert: "abgemeldet", label: "Nein, er ist bereits abgemeldet" },
    { wert: "unsicher", label: "Weiß ich nicht" },
  ],
};

const UMZUG: Frage = {
  id: "umzug",
  fassung: "umzug",
  frage: "Sind Sie in einen anderen Zulassungsbezirk gezogen?",
  hilfe:
    "Also in eine andere Stadt oder einen anderen Landkreis, für den eine andere Zulassungsbehörde zuständig ist.",
  optionen: [
    { wert: "anderer-bezirk", label: "Ja, in einen anderen Bezirk" },
    { wert: "gleicher-bezirk", label: "Nein, innerhalb desselben Bezirks" },
    { wert: "unsicher", label: "Weiß ich nicht" },
  ],
};

const halterFrage = (umzug: boolean): Frage => ({
  id: "halter",
  fassung: "halter",
  frage: umzug ? "Auf wen ist das Fahrzeug zugelassen?" : "Auf wen soll das Fahrzeug zugelassen werden?",
  optionen: [
    { wert: "privat", label: "Auf eine Privatperson" },
    { wert: "firma", label: "Auf eine Firma oder eine beruflich selbstständige Person" },
  ],
});

const AUSWEIS_PRIVAT: Frage = {
  id: "ausweis",
  fassung: "ausweis-privat",
  frage: "Können Sie sich online ausweisen?",
  hilfe:
    "Mit Personalausweis, eID-Karte oder elektronischem Aufenthaltstitel mit aktiver Online-Funktion, Ihrer selbst gewählten sechsstelligen PIN und einem Smartphone mit NFC und AusweisApp oder einem Kartenleser. Als Alternative nennt das Bundesverkehrsministerium die BundID mit ELSTER-Zertifikat.",
  optionen: JA_NEIN_UNSICHER("Ja", "Nein, Funktion nicht aktiv, PIN unbekannt oder kein passendes Gerät"),
};

const AUSWEIS_FIRMA: Frage = {
  id: "ausweis",
  fassung: "ausweis-firma",
  frage: "Hat der Halter ein Organisationskonto, etwa das Unternehmenskonto mit ELSTER-Zertifikat?",
  hilfe:
    "Ist eine Firma oder eine beruflich selbstständige Person Halter, erfolgt die Identifizierung im Portal über ein Organisationskonto (§ 20 Abs. 3 FZV). Der private Online-Ausweis genügt dann nicht.",
  optionen: JA_NEIN_UNSICHER("Ja", "Nein"),
};

/** Welche Sicherheitscodes ein Online-Antrag verlangt – je Vorgang. */
type CodeFall = "zb2" | "zb1-zb2" | "zb1-wieder" | "zb1" | "abmeldung";

function codeFall(a: Antworten): CodeFall {
  const vorgang = vorgangFuer(a);
  if (vorgang === "neuzulassung") return "zb2";
  if (vorgang === "abmeldung") return "abmeldung";
  if (a.situation === "gebraucht") return "zb1-zb2";
  if (vorgang === "wiederzulassung") return "zb1-wieder";
  return "zb1";
}

const PAPIER_FRAGEN: Record<CodeFall, Omit<Frage, "id" | "fassung">> = {
  zb2: {
    frage: "Hat Ihr Fahrzeugbrief (Zulassungsbescheinigung Teil II) ein verdecktes Sicherheitscode-Feld?",
    hilfe:
      "In der Regel haben Fahrzeugbriefe, die ab 2018 ausgestellt wurden, dieses Feld. Liegt nur ein CoC-Papier vor oder gibt es nur ausländische Papiere (etwa bei einem Import), wählen Sie „Nein“.",
    optionen: JA_NEIN_UNSICHER("Ja, das Feld ist vorhanden", "Nein, kein Codefeld oder nur CoC- bzw. ausländische Papiere"),
  },
  "zb1-zb2": {
    frage: "Haben Fahrzeugschein (Teil I) und Fahrzeugbrief (Teil II) jeweils ein verdecktes Sicherheitscode-Feld?",
    hilfe:
      "In der Regel tragen Fahrzeugscheine ab 2015 und Fahrzeugbriefe ab 2018 dieses Feld. Fehlt es auf einem der beiden Papiere, wählen Sie „Nein“.",
    optionen: JA_NEIN_UNSICHER("Ja, auf beiden Papieren", "Nein, mindestens ein Papier hat kein Codefeld"),
  },
  "zb1-wieder": {
    frage: "Hat der Fahrzeugschein (Teil I) aus der Abmeldung ein Sicherheitscode-Feld?",
    hilfe:
      "Gemeint ist der Fahrzeugschein, der bei der Abmeldung entwertet wurde – er wird für die Wiederzulassung wieder gebraucht. In der Regel haben Fahrzeugscheine ab 2015 dieses Feld.",
    optionen: JA_NEIN_UNSICHER("Ja, das Feld ist vorhanden", "Nein, kein Codefeld oder Fahrzeugschein nicht mehr vorhanden"),
  },
  zb1: {
    frage: "Hat Ihr Fahrzeugschein (Zulassungsbescheinigung Teil I) ein verdecktes Sicherheitscode-Feld?",
    hilfe: "In der Regel tragen Fahrzeugscheine, die ab 2015 ausgestellt wurden, dieses Feld.",
    optionen: JA_NEIN_UNSICHER("Ja, das Feld ist vorhanden", "Nein, kein Codefeld"),
  },
  abmeldung: {
    frage: "Haben Fahrzeugschein und beide Kennzeichen-Plaketten verdeckte Sicherheitscodes?",
    hilfe:
      "In der Regel ja, wenn das Fahrzeug zuletzt ab 2015 angemeldet wurde. Legen Sie die Codes noch nicht frei: Danach darf das Fahrzeug nicht mehr fahren.",
    optionen: JA_NEIN_UNSICHER("Ja, die Codefelder sind vorhanden", "Nein, mindestens ein Codefeld fehlt"),
  },
};

const ZAHLUNG: Frage = {
  id: "zahlung",
  fassung: "zahlung",
  frage: "Können Sie die amtliche Gebühr online bezahlen?",
  hilfe:
    "Bei i-Kfz bezahlen Sie die Gebühr vor dem Absenden über das Bezahlverfahren der Behörde (ePayment). Welche Zahlungsarten es gibt, legt jede Behörde selbst fest.",
  optionen: JA_NEIN_UNSICHER("Ja", "Nein"),
};

/** Alle Fragen, die zu den bisherigen Antworten gehören – in der Reihenfolge der Anzeige. */
export function fragenFuer(a: Antworten): Frage[] {
  const liste: Frage[] = [SITUATION];
  if (!a.situation) return liste;
  if (a.situation === "gebraucht") liste.push(GEBRAUCHT);
  if (a.situation === "umzug") liste.push(UMZUG);
  if (a.situation !== "abmelden") {
    liste.push(halterFrage(a.situation === "umzug"));
    liste.push(a.halter === "firma" ? AUSWEIS_FIRMA : AUSWEIS_PRIVAT);
  }
  const fall = codeFall(a);
  liste.push({ id: "papiere", fassung: `papiere-${fall}`, ...PAPIER_FRAGEN[fall] });
  liste.push(ZAHLUNG);
  return liste;
}

/** Fragen bis einschließlich der ersten unbeantworteten (schrittweise Anzeige). */
export function sichtbareFragen(a: Antworten): Frage[] {
  const alle = fragenFuer(a);
  const offen = alle.findIndex((f) => a[f.id] === undefined);
  return offen === -1 ? alle : alle.slice(0, offen + 1);
}

export function vollstaendig(a: Antworten): boolean {
  return fragenFuer(a).every((f) => a[f.id] !== undefined);
}

/**
 * Antwort setzen. Spätere Antworten bleiben erhalten, solange ihre Frage in
 * derselben Fassung weiter gestellt wird; sonst werden sie verworfen.
 */
export function beantworten(a: Antworten, id: FrageId, wert: string): Antworten {
  const vorher = new Map(fragenFuer(a).map((f) => [f.id, f.fassung]));
  const neu = { ...a, [id]: wert } as Antworten;
  const ergebnis: Record<string, string> = {};
  for (const f of fragenFuer(neu)) {
    const v = neu[f.id];
    if (v === undefined) continue;
    if (f.id !== id && vorher.get(f.id) !== f.fassung) continue;
    ergebnis[f.id] = v;
  }
  return ergebnis as Antworten;
}

/** Passender Vorgang (Slug aus lib/vorgaenge.ts bzw. lib/services.ts). */
export function vorgangFuer(a: Antworten): VorgangSlug | undefined {
  switch (a.situation) {
    case "neu":
      return "neuzulassung";
    case "gebraucht":
      if (!a.gebraucht) return undefined;
      return a.gebraucht === "abgemeldet" ? "wiederzulassung" : "halterwechsel";
    case "wieder":
      return "wiederzulassung";
    case "umzug":
      if (!a.umzug) return undefined;
      return a.umzug === "gleicher-bezirk" ? "adressaenderung" : "ummeldung";
    case "abmelden":
      return "abmeldung";
    default:
      return undefined;
  }
}

/* ─────────────────────────── Ergebnis ─────────────────────────── */

export type Online = "ja" | "nein" | "unsicher";

export interface Kriterium {
  id: "ausweis" | "papiere" | "zahlung";
  titel: string;
  status: JaNein;
  text: string;
}

export interface UnterlagenGruppe {
  titel: string;
  items: string[];
  hinweis?: string;
}

export interface Ergebnis {
  vorgang: VorgangSlug;
  /** Anzeigename, z. B. „Wiederzulassung mit Halterwechsel“. */
  vorgangName: string;
  vorgangText: string;
  /** Hinweis bei unsicherer Zuordnung. */
  vorgangHinweis?: string;
  online: Online;
  kriterien: Kriterium[];
  unterlagen: UnterlagenGruppe[];
  /** Was ein Online-Antrag zusätzlich verlangt. */
  ikfzZusatz: string[];
  /** Fälle, die i-Kfz grundsätzlich ausschließt. */
  ikfzGrenzen?: string;
  /** Mindestens ein nötiger Sicherheitscode fehlt. */
  ohneCodes: boolean;
  /** Abmeldung über uns setzt die Sicherheitscodes voraus. */
  serviceMoeglich: boolean;
}

/** Fälle, die das Online-Verfahren grundsätzlich ausschließt (§ 26 Abs. 1 FZV; Rückstände laut Behördenangaben). */
export const IKFZ_GRENZEN =
  "Online nicht vorgesehen sind unter anderem geänderte Fahrzeugdaten, etwa nach technischen Änderungen, sowie Kurzzeit-, Ausfuhr- oder Wechselkennzeichen (§ 26 FZV). Je nach Behörde verhindern auch offene Steuer- oder Gebührenrückstände den Online-Antrag.";

/** Übersicht für die Seite: Welche Codes und welche Identifizierung ein Online-Antrag je Vorgang verlangt. */
export const CODE_UEBERSICHT: readonly { vorgang: VorgangSlug; codes: string; ausweisen: string }[] = [
  { vorgang: "neuzulassung", codes: "Fahrzeugbrief (Teil II)", ausweisen: "nötig" },
  {
    vorgang: "halterwechsel",
    codes: "Fahrzeugschein und Fahrzeugbrief; bei neuem Kennzeichen auch die Plaketten des bisherigen Kennzeichens",
    ausweisen: "nötig",
  },
  {
    vorgang: "wiederzulassung",
    codes: "Fahrzeugschein aus der Abmeldung; mit Halterwechsel oder neuem Kennzeichen in der Regel auch der Fahrzeugbrief",
    ausweisen: "nötig",
  },
  {
    vorgang: "ummeldung",
    codes: "Fahrzeugschein; bei neuem Kennzeichen auch Fahrzeugbrief und Plaketten des bisherigen Kennzeichens",
    ausweisen: "nötig",
  },
  { vorgang: "adressaenderung", codes: "Fahrzeugschein", ausweisen: "nötig" },
  {
    vorgang: "abmeldung",
    codes: "Fahrzeugschein und beide Plaketten; bei Verwertung auch der Fahrzeugbrief",
    ausweisen: "nicht nötig (§ 24 Abs. 4 FZV)",
  },
];

export const ONLINE_TITEL: Record<Online, string> = {
  ja: "Voraussichtlich können Sie das selbst online erledigen",
  nein: "Selbst online klappt es voraussichtlich nicht",
  unsicher: "Ob es selbst online klappt, ist noch offen",
};

const label = (slug: VorgangSlug) => vorgaenge.find((v) => v.slug === slug)?.label ?? slug;

/**
 * Neutrale Kurzbeschreibung des Vorgangs fürs Ergebnis – gilt für den eigenen Weg wie für die
 * Beauftragung (Inhalte aus lib/serviceContent.ts und der Vorgangstabelle auf /auto-online-anmelden/).
 */
const VORGANG_TEXT: Record<VorgangSlug, string> = {
  neuzulassung:
    "Erstmalige Zulassung eines Fahrzeugs auf Ihren Namen – etwa bei einem Neuwagen oder einem Import, der noch nie in Deutschland zugelassen war.",
  halterwechsel:
    "Das noch angemeldete Fahrzeug wird auf Sie als neuen Halter umgeschrieben. Das bisherige Kennzeichen lässt sich oft übernehmen.",
  wiederzulassung:
    "Ein abgemeldetes Fahrzeug wird wieder in Betrieb genommen. Dafür muss die Hauptuntersuchung (HU) gültig sein.",
  ummeldung:
    "Nach dem Umzug in einen anderen Zulassungsbezirk wird die neue Adresse eingetragen. Das bisherige Kennzeichen können Sie in der Regel behalten.",
  adressaenderung:
    "Umzug innerhalb desselben Zulassungsbezirks: Nur die Anschrift in der Zulassungsbescheinigung Teil I wird geändert, das Kennzeichen bleibt.",
  abmeldung:
    "Das Fahrzeug wird außer Betrieb gesetzt. Danach darf es nicht mehr im öffentlichen Verkehrsraum fahren oder abgestellt werden.",
};

function ausweisKriterium(a: Antworten): Kriterium {
  const status = a.ausweis ?? "unsicher";
  if (a.halter === "firma") {
    return {
      id: "ausweis",
      titel: "Organisationskonto",
      status,
      text: {
        ja: "Der Halter weist sich im Portal über sein Organisationskonto aus.",
        nein: "Ohne Organisationskonto ist der Online-Antrag für Firmen und beruflich Selbstständige nicht möglich; der private Online-Ausweis genügt dafür nicht (§ 20 Abs. 3 FZV).",
        unsicher: "Fragen Sie im Unternehmen nach dem Unternehmenskonto mit ELSTER-Zertifikat. Ohne Organisationskonto ist der Online-Antrag nicht möglich.",
      }[status],
    };
  }
  return {
    id: "ausweis",
    titel: "Online ausweisen",
    status,
    text: {
      ja: "Sie weisen sich mit dem Online-Ausweis oder der BundID mit ELSTER-Zertifikat aus.",
      nein: "Ohne Online-Identifizierung endet der Online-Weg schon bei der Anmeldung im Portal. Eine vergessene PIN setzt die zuständige Ausweisbehörde neu – das bedeutet einen Besuch vor Ort.",
      unsicher: "Prüfen Sie es in der AusweisApp unter „Gerät und Ausweis prüfen“. Bei Personalausweisen, die nach Juli 2017 ausgestellt wurden, ist die Online-Funktion laut AusweisApp-Portal automatisch aktiv; Sie brauchen aber Ihre selbst gewählte sechsstellige PIN.",
    }[status],
  };
}

function papierKriterium(a: Antworten): Kriterium {
  const status = a.papiere ?? "unsicher";
  const fall = codeFall(a);
  const nein: Record<CodeFall, string> = {
    zb2: "Ohne Fahrzeugbrief mit Sicherheitscode ist die Neuzulassung über i-Kfz nicht möglich – das betrifft in der Regel auch Importfahrzeuge.",
    "zb1-zb2": "Für den Halterwechsel verlangt das Portal die Codes von Fahrzeugschein und Fahrzeugbrief. Fehlt einer, ist der Online-Weg versperrt.",
    "zb1-wieder": "Ohne Sicherheitscode des Fahrzeugscheins ist die Wiederzulassung über i-Kfz nicht möglich.",
    zb1: "Ohne Sicherheitscode des Fahrzeugscheins ist der Vorgang über i-Kfz nicht möglich.",
    abmeldung: "Ohne Sicherheitscodes ist die Online-Abmeldung nicht möglich; sie läuft dann in der Regel über die Zulassungsbehörde vor Ort.",
  };
  return {
    id: "papiere",
    titel: fall === "abmeldung" ? "Sicherheitscodes von Fahrzeugschein und Plaketten" : "Sicherheitscodes der Fahrzeugpapiere",
    status,
    text: {
      ja:
        fall === "abmeldung"
          ? "Die Codefelder sind vorhanden. Legen Sie die Codes erst frei, wenn das Fahrzeug auf privatem Grund steht – danach darf es nicht mehr fahren."
          : "Die nötigen Codefelder sind vorhanden. Legen Sie die Codes erst frei, wenn Sie den Antrag wirklich stellen – das Freilegen entwertet das Dokument.",
      nein: `${nein[fall]} Die Papiere selbst bleiben gültig.`,
      unsicher:
        "Sehen Sie auf den Papieren nach: Der Code liegt unter einem verdeckten Feld; auf dem Fahrzeugschein steht der Hinweis, es nur für internetbasierte Zulassungsverfahren freizulegen. In der Regel haben Fahrzeugscheine ab 2015 und Fahrzeugbriefe ab 2018 dieses Feld.",
    }[status],
  };
}

function zahlungKriterium(a: Antworten): Kriterium {
  const status = a.zahlung ?? "unsicher";
  return {
    id: "zahlung",
    titel: "Online bezahlen",
    status,
    text: {
      ja: "Die amtliche Gebühr bezahlen Sie vor dem Absenden online über die Behörde.",
      nein: "Bei i-Kfz ist die Gebühr vor dem Absenden online zu bezahlen. Ohne passende Zahlungsart lässt sich der Antrag nicht abschließen.",
      unsicher: "Welche Zahlungsarten Ihre Behörde annimmt, sehen Sie im Portal bzw. auf ihrer Website.",
    }[status],
  };
}

function unterlagenFuer(a: Antworten, vorgang: VorgangSlug, vorgangName: string): UnterlagenGruppe[] {
  const service = getService(vorgang);
  // Die Vollmacht betrifft nur die Beauftragung (steht im Service-Kasten), Firmenunterlagen kommen
  // als eigener Abschnitt aus lib/checkliste.ts.
  let items = (service?.checklist ?? []).filter((i) => !/Vollmacht/.test(i) && !/^Bei Firmen:/.test(i));
  let hinweis: string | undefined;

  if (vorgang === "wiederzulassung" && a.situation === "gebraucht") {
    const kauf = getService("halterwechsel")?.checklist.find((i) => /Kaufvertrag/.test(i));
    if (kauf) items = [...items, kauf];
  }
  if (vorgang === "abmeldung" && a.papiere === "nein") {
    const verwertung = items.filter((i) => /Verwertung/.test(i));
    items = ["Zulassungsbescheinigung Teil I (Fahrzeugschein)", "Beide Kennzeichenschilder", ...verwertung];
    hinweis = "Ohne Sicherheitscodes legen Sie Fahrzeugschein und Kennzeichen in der Regel bei der Zulassungsbehörde im Original vor.";
  }

  const gruppen: UnterlagenGruppe[] = [{ titel: vorgangName, items, hinweis }];
  if (vorgang !== "abmeldung" && a.halter === "firma") {
    const firma = checklistenAbschnitt("firma");
    gruppen.push({ titel: firma.title, items: firma.items });
  }
  if (vorgang === "neuzulassung" && a.papiere === "nein") {
    const imp = checklistenAbschnitt("import");
    gruppen.push({ titel: "Falls es ein Importfahrzeug ist", items: imp.items });
  }
  return gruppen;
}

function ikfzZusatzFuer(a: Antworten, vorgang: VorgangSlug): string[] {
  const fall = codeFall(a);
  const codes: Record<CodeFall, string> = {
    zb2: "Sicherheitscode des Fahrzeugbriefs (Teil II)",
    "zb1-zb2":
      vorgang === "wiederzulassung"
        ? "Sicherheitscodes von Fahrzeugschein (aus der Abmeldung) und Fahrzeugbrief"
        : "Sicherheitscodes von Fahrzeugschein und Fahrzeugbrief; bei neuem Kennzeichen zusätzlich die Plakettencodes des bisherigen Kennzeichens",
    "zb1-wieder": "Sicherheitscode des Fahrzeugscheins aus der Abmeldung; bei neuem Kennzeichen in der Regel auch der Code des Fahrzeugbriefs",
    zb1:
      vorgang === "adressaenderung"
        ? "Sicherheitscode des Fahrzeugscheins"
        : "Sicherheitscode des Fahrzeugscheins; bei neuem Kennzeichen zusätzlich der Code des Fahrzeugbriefs und die Plakettencodes des bisherigen Kennzeichens",
    abmeldung: "Kennzeichen und die Sicherheitscodes von Fahrzeugschein und beiden Plaketten",
  };
  const liste = [codes[fall]];
  if (vorgang === "abmeldung") {
    liste.push(
      "Bei Verwertung fragt das Portal zusätzlich den Code des Fahrzeugbriefs, das Ausstellungsdatum des Verwertungsnachweises und die Betriebsnummer des Demontagebetriebs ab",
    );
    return liste;
  }
  if (vorgang !== "adressaenderung") {
    liste.push(
      vorgang === "ummeldung" || vorgang === "halterwechsel"
        ? "Bei neuem Kennzeichen: die Kennzeichenschilder – sie müssen bei i-Kfz bereits vorhanden sein, die Plaketten kommen per Post"
        : "Kennzeichenschilder – sie müssen bei i-Kfz bereits vorhanden sein, die Plaketten kommen per Post",
    );
  }
  liste.push("Ein Drucker für den vorläufigen Nachweis, bis die Papiere per Post ankommen");
  if (vorgang === "wiederzulassung") {
    liste.push("Das Fahrzeug darf höchstens sieben Jahre abgemeldet gewesen sein (§ 29 FZV)");
  }
  return liste;
}

/** Ergebnis, sobald alle Fragen beantwortet sind – sonst null. */
export function auswerten(a: Antworten): Ergebnis | null {
  const vorgang = vorgangFuer(a);
  if (!vorgang || !vollstaendig(a)) return null;

  const mitHalterwechsel = vorgang === "wiederzulassung" && a.situation === "gebraucht";
  const vorgangName = mitHalterwechsel
    ? "Wiederzulassung mit Halterwechsel"
    : vorgang === "halterwechsel"
      ? "Halterwechsel (Umschreibung)"
      : label(vorgang);
  const vorgangText = mitHalterwechsel
    ? "Ein bereits abgemeldeter Gebrauchtwagen wird auf Sie wieder zugelassen. Dafür ist zusätzlich eine gültige Hauptuntersuchung (HU) nachzuweisen."
    : VORGANG_TEXT[vorgang];

  let vorgangHinweis: string | undefined;
  if (a.situation === "gebraucht" && a.gebraucht === "unsicher") {
    vorgangHinweis =
      "Ist das Fahrzeug bereits abgemeldet, handelt es sich um eine Wiederzulassung mit Halterwechsel. Im Auftrag prüfen wir anhand Ihrer Unterlagen, welcher Vorgang der richtige ist.";
  } else if (a.situation === "umzug" && a.umzug === "unsicher") {
    vorgangHinweis =
      "Entscheidend ist, ob für die neue Adresse eine andere Zulassungsbehörde zuständig ist. Wenn nicht, genügt eine Adressänderung. Im Auftrag prüfen wir anhand Ihrer Angaben, welcher Vorgang der richtige ist.";
  }

  const kriterien: Kriterium[] =
    vorgang === "abmeldung"
      ? [
          {
            id: "ausweis",
            titel: "Identifizierung",
            status: "ja",
            text: "Für die Online-Abmeldung brauchen Sie keine Online-Identifizierung, wenn Sie die Sicherheitscodes eingeben (§ 24 Abs. 4 FZV).",
          },
          papierKriterium(a),
          zahlungKriterium(a),
        ]
      : [ausweisKriterium(a), papierKriterium(a), zahlungKriterium(a)];

  const online: Online = kriterien.some((k) => k.status === "nein")
    ? "nein"
    : kriterien.some((k) => k.status === "unsicher")
      ? "unsicher"
      : "ja";

  return {
    vorgang,
    vorgangName,
    vorgangText,
    vorgangHinweis,
    online,
    kriterien,
    unterlagen: unterlagenFuer(a, vorgang, vorgangName),
    ikfzZusatz: ikfzZusatzFuer(a, vorgang),
    ikfzGrenzen: vorgang === "abmeldung" ? undefined : IKFZ_GRENZEN,
    ohneCodes: a.papiere === "nein",
    serviceMoeglich: !(vorgang === "abmeldung" && a.papiere === "nein"),
  };
}
