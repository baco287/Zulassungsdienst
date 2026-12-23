"use client";

import { useServicestand } from "@/components/rund-um-die-uhr/useServicestand";
import { SERVICEZEITEN_TEXT, SONDERZEIT, WOCHENTAGE } from "@/lib/servicezeit";

/** Namen der Tage, die zwischen den Jahren auffallen (bundesweite Feiertage, Heiligabend, Silvester). */
const NAMEN: Record<string, string> = {
  "12-24": "Heiligabend",
  "12-25": "1. Weihnachtstag",
  "12-26": "2. Weihnachtstag",
  "12-31": "Silvester",
  "1-1": "Neujahr",
};

const monat = new Intl.DateTimeFormat("de-DE", { month: "short", timeZone: "UTC" });
const nameVon = (tag: number) => {
  const d = new Date(tag);
  return NAMEN[`${d.getUTCMonth() + 1}-${d.getUTCDate()}`] ?? null;
};

/**
 * Die Sonderzeit als Kalenderblatt: jeder Tag mit dem blauen Band „0–24 Uhr“ (blau = unser
 * Team, wie im Wochenplan der Seite /kfz-zulassung-24-7/). Heute ist blau umrandet, vergangene
 * Tage treten zurück. Beides erst im Browser, damit das HTML keinen Stand vom Build-Tag zeigt.
 */
export default function FeiertagsKalender() {
  const stand = useServicestand();
  if (!SONDERZEIT) return null;
  const benannt = SONDERZEIT.tage.filter((t) => nameVon(t));

  return (
    <figure>
      <ol className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {SONDERZEIT.tage.map((tag) => {
          const d = new Date(tag);
          const name = nameVon(tag);
          const heute = stand?.tag === tag;
          const vorbei = stand !== null && tag < stand.tag;
          const wochentag = WOCHENTAGE[(d.getUTCDay() + 6) % 7];
          return (
            <li
              key={tag}
              aria-current={heute ? "date" : undefined}
              className={`flex min-w-0 flex-col rounded-lg border px-1 pb-1.5 pt-2 text-center sm:px-2.5 sm:pb-2.5 sm:pt-3 sm:text-left ${
                heute ? "border-brand-600 bg-brand-50 text-navy outline outline-1 -outline-offset-1 outline-brand-600" : "border-line bg-white text-navy"
              } ${vorbei ? "border-dashed opacity-90" : ""}`}
            >
              <span className={`text-[0.75rem] sm:text-[0.875rem] ${heute ? "font-semibold" : "text-ink-600"}`}>
                <span aria-hidden>{wochentag.slice(0, 2)}</span>
                <span className="sr-only">{wochentag},</span>
              </span>
              <span className="font-display text-[1.25rem] font-bold leading-none tabular-nums sm:mt-0.5 sm:text-[2rem]">
                {d.getUTCDate()}.
              </span>
              <span className={`text-[0.6875rem] sm:text-[0.8125rem] ${heute ? "" : "text-ink-600"}`}>{monat.format(tag)}</span>
              <span className="mt-1 flex min-h-[0.5rem] justify-center sm:mt-2 sm:block sm:min-h-[2.4em]">
                {name && (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-mint sm:hidden" aria-hidden />
                    <span className="sr-only text-[0.8125rem] font-semibold leading-tight sm:not-sr-only">{name}</span>
                  </>
                )}
                {heute && !name && <span className="sr-only text-[0.8125rem] font-semibold sm:not-sr-only">Heute</span>}
              </span>
              <span className="mt-auto block rounded-[0.3rem] bg-brand-600 py-0.5 text-[0.6875rem] font-semibold text-white sm:py-1 sm:text-center sm:text-[0.8125rem]">
                0–24<span className="hidden sm:inline"> Uhr</span>
              </span>
            </li>
          );
        })}
      </ol>

      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.875rem] text-ink-700 sm:hidden">
        {benannt.map((t) => (
          <li key={t} className="flex items-center gap-2 whitespace-nowrap">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-mint" aria-hidden />
            {new Date(t).getUTCDate()}. {monat.format(t)} {nameVon(t)}
          </li>
        ))}
      </ul>

      <figcaption className="mt-6 flex flex-wrap gap-x-7 gap-y-2.5 text-[0.9375rem] text-ink-700">
        <span className="flex items-center gap-2.5">
          <span className="h-3.5 w-6 rounded-sm bg-brand-600" aria-hidden />
          Unser Team bearbeitet Aufträge von 0 bis 24 Uhr
        </span>
        <span>
          Ab {SONDERZEIT.danach} wieder {SERVICEZEITEN_TEXT}
        </span>
      </figcaption>
    </figure>
  );
}
