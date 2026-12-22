/**
 * Servicezeit als Rechengröße: Läuft sie gerade, und wann beginnt die nächste?
 *
 * Die Uhrzeiten kommen aus config/betrieb.json (abwicklung.servicezeiten, „Mo–Fr 8:00–18:00 Uhr“),
 * damit die Anzeige nie von den Texten der Website abweicht. Gerechnet wird immer in deutscher
 * Zeit, egal wo der Besucher ist. An bundesweiten Feiertagen zählt der Tag nicht als Servicetag –
 * die Zulassungsbehörden haben dann geschlossen.
 *
 * Ausnahme: eine Sonderzeit aus config/betrieb.json (sonderzeiten.feiertage). An diesen Tagen
 * arbeitet das Team rund um die Uhr, auch an Feiertagen und am Wochenende.
 */
import betrieb from "@/config/betrieb.json";

export const SERVICEZEITEN_TEXT: string = betrieb.abwicklung.servicezeiten.wert;

const zeiten = /^Mo–Fr (\d{1,2}):(\d{2})–(\d{1,2}):(\d{2}) Uhr$/.exec(SERVICEZEITEN_TEXT);
if (!zeiten) {
  // Bewusst ein Baufehler: Ändert sich das Format, müssen Wochenplan und Status mitgeändert werden.
  throw new Error(`lib/servicezeit.ts versteht die Servicezeiten nicht: „${SERVICEZEITEN_TEXT}“`);
}

/** Minuten seit Mitternacht. */
export const SERVICE_VON = Number(zeiten[1]) * 60 + Number(zeiten[2]);
export const SERVICE_BIS = Number(zeiten[3]) * 60 + Number(zeiten[4]);
/** Stunden Servicezeit in einer Woche ohne Feiertag. */
export const SERVICE_STUNDEN = ((SERVICE_BIS - SERVICE_VON) / 60) * 5;

export const uhrzeit = (minuten: number) =>
  `${Math.floor(minuten / 60)}:${String(minuten % 60).padStart(2, "0")}`;

/** 0 = Montag … 6 = Sonntag */
export const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"] as const;

const TAG_MS = 86_400_000;

/** Ostersonntag (gregorianisch, Verfahren nach Meeus/Jones/Butcher) als UTC-Mitternacht. */
function ostersonntag(jahr: number): number {
  const a = jahr % 19;
  const b = Math.floor(jahr / 100);
  const c = jahr % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(jahr, Math.floor(n / 31) - 1, (n % 31) + 1);
}

/** Feiertage, die in allen Bundesländern gelten. */
function istFeiertag(tag: number): boolean {
  const d = new Date(tag);
  const fest = `${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  if (["1-1", "5-1", "10-3", "12-25", "12-26"].includes(fest)) return true;
  const abstand = Math.round((tag - ostersonntag(d.getUTCFullYear())) / TAG_MS);
  return [-2, 1, 39, 50].includes(abstand); // Karfreitag, Ostermontag, Himmelfahrt, Pfingstmontag
}

const wochentagVon = (tag: number) => (new Date(tag).getUTCDay() + 6) % 7;
const istServicetag = (tag: number) => wochentagVon(tag) < 5 && !istFeiertag(tag);

const berlin = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});
const datumKurz = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", timeZone: "UTC" });
const datumLang = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

interface SonderzeitEintrag {
  anlass: string;
  von: string;
  bis: string;
  rundUmDieUhr: boolean;
  status: string;
}

const sonderEintrag = (betrieb as { sonderzeiten?: { feiertage?: SonderzeitEintrag } }).sonderzeiten?.feiertage;
const tagAus = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`lib/servicezeit.ts versteht das Datum der Sonderzeit nicht: „${iso}“`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

/** Sonderzeit mit Team rund um die Uhr; null, wenn keine eingetragen oder noch nicht bestätigt ist. */
export const SONDERZEIT =
  sonderEintrag && sonderEintrag.rundUmDieUhr && sonderEintrag.status !== "offen"
    ? (() => {
        const von = tagAus(sonderEintrag.von);
        const bis = tagAus(sonderEintrag.bis);
        if (bis < von) throw new Error("lib/servicezeit.ts: Die Sonderzeit endet vor ihrem Beginn.");
        return {
          anlass: sonderEintrag.anlass,
          /** Erster und letzter Tag als UTC-Mitternacht des deutschen Kalendertags (beide einschließlich). */
          von,
          bis,
          vonIso: sonderEintrag.von,
          bisIso: sonderEintrag.bis,
          /** „22. Dezember“, „4. Januar“ */
          vonText: datumKurz.format(von),
          bisText: datumKurz.format(bis),
          /** „22. Dezember 2026“, „4. Januar 2027“ */
          vonLang: datumLang.format(von),
          bisLang: datumLang.format(bis),
          /** Erster Tag mit den üblichen Servicezeiten danach, z. B. „Dienstag, 5. Januar“ */
          danach: `${WOCHENTAGE[wochentagVon(bis + TAG_MS)]}, ${datumKurz.format(bis + TAG_MS)}`,
          /** Alle Tage der Sonderzeit als UTC-Mitternacht */
          tage: Array.from({ length: Math.round((bis - von) / TAG_MS) + 1 }, (_, i) => von + i * TAG_MS),
        };
      })()
    : null;

const istSondertag = (tag: number) => SONDERZEIT !== null && tag >= SONDERZEIT.von && tag <= SONDERZEIT.bis;

/** Kalendertag in deutscher Zeit als UTC-Mitternacht. */
export function tagInDeutschland(jetzt: Date): number {
  const t = Object.fromEntries(berlin.formatToParts(jetzt).map((p) => [p.type, Number(p.value)]));
  return Date.UTC(t.year, t.month - 1, t.day);
}

/** Stand der Sonderzeit an einem Zeitpunkt: noch nicht begonnen, läuft oder vorbei. */
export function sonderzeitPhase(jetzt: Date): "vorher" | "aktiv" | "vorbei" | null {
  if (!SONDERZEIT) return null;
  const tag = tagInDeutschland(jetzt);
  return tag < SONDERZEIT.von ? "vorher" : tag > SONDERZEIT.bis ? "vorbei" : "aktiv";
}

export interface Servicestand {
  /** 0 = Montag … 6 = Sonntag, deutsche Zeit */
  wochentag: number;
  /** Minuten seit Mitternacht, deutsche Zeit */
  minuten: number;
  /** Kalendertag in deutscher Zeit als UTC-Mitternacht */
  tag: number;
  /** Servicezeit läuft gerade. */
  offen: boolean;
  /** Heute gilt die Sonderzeit: Team rund um die Uhr. */
  rundUmDieUhr: boolean;
  /** Beginn der nächsten Servicezeit, z. B. „Montag, 4. Januar, 8:00 Uhr“; null, solange sie läuft. */
  naechste: string | null;
}

export function servicestand(jetzt: Date): Servicestand {
  const t = Object.fromEntries(berlin.formatToParts(jetzt).map((p) => [p.type, Number(p.value)]));
  const heute = Date.UTC(t.year, t.month - 1, t.day);
  const minuten = t.hour * 60 + t.minute;
  const rundUmDieUhr = istSondertag(heute);
  const offen = rundUmDieUhr || (istServicetag(heute) && minuten >= SERVICE_VON && minuten < SERVICE_BIS);

  let naechste: string | null = null;
  if (!offen) {
    let tag = istServicetag(heute) && minuten < SERVICE_VON ? heute : heute + TAG_MS;
    while (!istServicetag(tag) && !istSondertag(tag)) tag += TAG_MS;
    const beginn = istSondertag(tag) ? 0 : SERVICE_VON;
    naechste = `${WOCHENTAGE[wochentagVon(tag)]}, ${datumKurz.format(tag)}, ${uhrzeit(beginn)} Uhr`;
  }
  return { wochentag: wochentagVon(heute), tag: heute, minuten, offen, rundUmDieUhr, naechste };
}
