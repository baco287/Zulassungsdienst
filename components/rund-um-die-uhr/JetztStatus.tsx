"use client";

import { SERVICE_BIS, SERVICEZEITEN_TEXT, SONDERZEIT, uhrzeit, WOCHENTAGE } from "@/lib/servicezeit";
import { useServicestand } from "./useServicestand";

const IMMER = [
  { name: "Online-Auftrag", wert: "jederzeit möglich" },
  { name: "Unterlagen hochladen", wert: "jederzeit möglich" },
  { name: "Nachricht per WhatsApp", wert: "jederzeit möglich" },
];

/**
 * „Gerade jetzt“: Was in diesem Moment geht und wann unser Team wieder da ist. Steht als Tafel
 * neben der Überschrift. Ohne JavaScript zeigt die letzte Zeile die festen Servicezeiten
 * (oder `ohneJs`). In einer Sonderzeit (config/betrieb.json) ist das Team rund um die Uhr da.
 */
export default function JetztStatus({ ohneJs = SERVICEZEITEN_TEXT }: { ohneJs?: string }) {
  const stand = useServicestand();
  const team = !stand
    ? ohneJs
    : stand.rundUmDieUhr && SONDERZEIT
      ? `rund um die Uhr im Einsatz, bis ${SONDERZEIT.bisText.replace(" ", "\u00a0")}`
      : stand.offen
      ? `erreichbar bis ${uhrzeit(SERVICE_BIS)} Uhr`
      : `wieder da: ${stand.naechste}`;

  return (
    <aside className="tafel" aria-labelledby="jetzt-title">
      <div className="px-5 py-6 sm:px-7 sm:py-7">
        <h2 id="jetzt-title" className="text-[1.0625rem] font-semibold text-ink-600">
          {stand ? `${WOCHENTAGE[stand.wochentag]}, gerade jetzt` : "Gerade jetzt"}
        </h2>
        <p className="mt-1 font-display text-[3.25rem] font-bold leading-none tracking-tight tabular-nums text-navy sm:text-[4rem]">
          {stand ? uhrzeit(stand.minuten) : "24/7"}
        </p>
        <ul className="mt-5">
          {IMMER.map((z) => (
            <li key={z.name} className="flex items-baseline gap-3 border-t border-line py-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-mint" aria-hidden />
              <span className="flex flex-1 flex-wrap justify-between gap-x-4">
                <span className="font-semibold text-navy">{z.name}</span>
                <span className="text-ink-600">{z.wert}</span>
              </span>
            </li>
          ))}
          <li className="flex items-baseline gap-3 border-t border-line pt-3">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${stand?.offen ? "bg-brand-600" : "border-2 border-ink-400"}`}
              aria-hidden
            />
            {/* Zwei Zeilen fest eingeplant: Der Text wechselt nach dem Laden, die Tafel springt nicht. */}
            <span className="min-h-[3.25rem]">
              <span className="block font-semibold text-navy">Unser Team</span>
              <span className="block text-ink-600">{team}</span>
            </span>
          </li>
        </ul>
      </div>
    </aside>
  );
}
