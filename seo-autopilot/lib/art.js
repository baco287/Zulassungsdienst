'use strict';
// ─── Art des Prüflaufs bestimmen (daily | weekly | monthly) ──────────────────
// GitHub startet geplante Läufe in diesem Repository stark verspätet (statt 05:30 Uhr oft erst am
// Nachmittag, am 01.12.2026 erst um 23:58 Uhr). Würde allein das Startdatum entscheiden, fiele der
// Wochenlauf aus, sobald der Montagslauf erst am Dienstag startet – und der Monatslauf, sobald der Lauf
// vom 1. erst am 2. startet. Deshalb zählt, was in diesem Zeitraum schon gelaufen ist:
//   - noch kein Monatslauf in diesem Kalendermonat  → monthly
//   - sonst noch kein Wochen- oder Monatslauf seit Montag dieser Woche → weekly
//   - sonst daily
// Grundlage ist crawl-history.json (wird vor dem Lauf vom Webspace geholt). Der Monats- und der Wochenlauf
// enthalten alle Prüfungen des Tageslaufs. Ohne Verlauf (erster Lauf, Abruf gescheitert) gilt die
// Kalenderregel: am 1. monthly, montags weekly, sonst daily – so entsteht aus einem fehlenden Verlauf
// kein überzähliger Monatsbericht.
const TZ = 'Europe/Berlin';
const tagFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const wochentagFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' });
const WOCHENTAGE = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Kalendertag in deutscher Zeit als „JJJJ-MM-TT“. */
function tagBerlin(d) { return tagFmt.format(d instanceof Date ? d : new Date(d)); }

/** Montag der Woche, in der `d` (deutsche Zeit) liegt, als „JJJJ-MM-TT“. */
function wochenbeginn(d) {
  const tag = tagBerlin(d);
  const seitMontag = WOCHENTAGE.indexOf(wochentagFmt.format(d instanceof Date ? d : new Date(d)));
  const t = new Date(tag + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - seitMontag);
  return t.toISOString().slice(0, 10);
}

/**
 * @param {Array<{at:string, kind:string}>} verlauf  Einträge aus crawl-history.json
 * @param {Date} [jetzt]
 * @returns {'daily'|'weekly'|'monthly'}
 */
function bestimme(verlauf, jetzt) {
  const now = jetzt instanceof Date ? jetzt : new Date();
  const heute = tagBerlin(now);
  const montag = wochenbeginn(now);
  const laeufe = (Array.isArray(verlauf) ? verlauf : [])
    .filter(l => l && typeof l.at === 'string' && typeof l.kind === 'string' && !Number.isNaN(Date.parse(l.at)))
    .map(l => ({ tag: tagBerlin(l.at), kind: l.kind }));
  if (laeufe.length === 0) {
    if (heute.endsWith('-01')) return 'monthly';
    return heute === montag ? 'weekly' : 'daily';
  }
  const monat = heute.slice(0, 7);
  if (!laeufe.some(l => l.kind === 'monthly' && l.tag.slice(0, 7) === monat)) return 'monthly';
  if (!laeufe.some(l => (l.kind === 'weekly' || l.kind === 'monthly') && l.tag >= montag && l.tag <= heute)) return 'weekly';
  return 'daily';
}

module.exports = { bestimme, tagBerlin, wochenbeginn };
