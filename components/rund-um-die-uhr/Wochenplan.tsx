"use client";

import { SERVICE_BIS, SERVICE_VON, uhrzeit, WOCHENTAGE } from "@/lib/servicezeit";
import { useServicestand } from "./useServicestand";

const TAG = 24 * 60;
const prozent = (minuten: number) => `${(minuten / TAG) * 100}%`;
const ACHSE = [0, 6, 12, 18, 24];

/**
 * Die Woche als Plan: sieben Tage zu je 24 Stunden. Mint = Auftrag und Unterlagen online,
 * blaues Feld = Servicezeit unseres Teams, weißer Strich = jetzt. Die Grafik ist Dekoration
 * für Sehende; dieselbe Aussage steht als Text darunter (Legende).
 */
export default function Wochenplan() {
  const stand = useServicestand();
  return (
    <figure>
      <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-2 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-x-5" aria-hidden>
        {WOCHENTAGE.map((tag, i) => {
          const heute = stand?.wochentag === i;
          return (
            <div key={tag} className="contents">
              <span className={`self-center text-[0.9375rem] ${heute ? "font-bold text-white" : "text-white/80"}`}>
                <span className="sm:hidden">{tag.slice(0, 2)}</span>
                <span className="hidden sm:inline">{tag}</span>
              </span>
              <span className="relative h-8 rounded-md bg-mint sm:h-9">
                {i < 5 && (
                  <span
                    className="absolute inset-y-1 flex items-center justify-center gap-1 whitespace-nowrap rounded-[0.3rem] bg-brand-600 text-[0.8125rem] font-semibold text-white"
                    style={{ left: prozent(SERVICE_VON), width: prozent(SERVICE_BIS - SERVICE_VON) }}
                  >
                    <span className="hidden sm:inline">Team</span>
                    {uhrzeit(SERVICE_VON)}–{uhrzeit(SERVICE_BIS)}
                  </span>
                )}
                {heute && stand && (
                  <span
                    className="absolute -inset-y-1.5 w-1 -translate-x-1/2 rounded-full bg-white ring-2 ring-navy"
                    style={{ left: prozent(stand.minuten) }}
                  />
                )}
              </span>
            </div>
          );
        })}
        <span />
        <span className="relative mt-1 h-5 text-[0.8125rem] tabular-nums text-white/80">
          {ACHSE.map((h) => (
            <span
              key={h}
              className={`absolute whitespace-nowrap ${h === 0 ? "" : h === 24 ? "-translate-x-full" : "-translate-x-1/2"}`}
              style={{ left: prozent(h * 60) }}
            >
              {h}
              <span className="hidden sm:inline"> Uhr</span>
            </span>
          ))}
        </span>
      </div>

      <figcaption className="mt-6 flex flex-wrap gap-x-7 gap-y-2.5 text-[0.9375rem] text-white/90">
        <span className="flex items-center gap-2.5">
          <span className="h-3.5 w-6 rounded-sm bg-mint" aria-hidden />
          Online beauftragen und hochladen: jeden Tag, 0 bis 24 Uhr
        </span>
        <span className="flex items-center gap-2.5">
          <span className="h-3.5 w-6 rounded-sm bg-brand-600 ring-1 ring-white/50" aria-hidden />
          Prüfung und Bearbeitung: Montag bis Freitag
        </span>
        {stand && (
          <span className="flex items-center gap-2.5" aria-hidden>
            <span className="h-4 w-1 rounded-full bg-white" />
            Jetzt
          </span>
        )}
      </figcaption>
    </figure>
  );
}
