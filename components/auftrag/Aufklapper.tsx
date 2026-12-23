import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** Zeile, die Zusätzliches erst auf Wunsch zeigt. Im Auftrag steht so nur das offen da, was jeder beantworten muss. */
export default function Aufklapper({
  id,
  titel,
  zusatz,
  hinweis,
  offen,
  onWechsel,
  children,
}: {
  id: string;
  titel: string;
  /** Hinter dem Titel, z. B. „freiwillig“. */
  zusatz?: string;
  /** Zweite, kleinere Zeile. */
  hinweis?: string;
  offen: boolean;
  onWechsel: (offen: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="mehr">
      <h3 id={`${id}-titel`}>
        <button type="button" className="mehr-knopf" aria-expanded={offen} aria-controls={`${id}-inhalt`} onClick={() => onWechsel(!offen)}>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-navy">
              {titel}
              {zusatz && <span className="font-normal text-ink-600"> ({zusatz})</span>}
            </span>
            {hinweis && <span className="mt-0.5 block text-[0.875rem] leading-snug text-ink-600">{hinweis}</span>}
          </span>
          <ChevronDown className="mehr-pfeil" aria-hidden />
        </button>
      </h3>
      {offen && (
        <div id={`${id}-inhalt`} className="mehr-inhalt">
          {children}
        </div>
      )}
    </div>
  );
}
