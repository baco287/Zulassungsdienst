import type { ReactNode } from "react";
import { Check } from "lucide-react";

/**
 * Ein Schritt in der Liste des Auftrags. Offen ist immer nur einer: Davor stehen die erledigten mit
 * ihrer Antwort und „Ändern“, danach die kommenden als graue Zeile (app/auftrag.css, `.weg`).
 */
export default function Wegpunkt({
  nummer,
  anzahl,
  stand,
  name,
  frage,
  antwort,
  onAendern,
  gesperrt = false,
  children,
}: {
  nummer: number;
  anzahl: number;
  stand: "fertig" | "aktiv" | "offen";
  /** Kurzer Name in der Zeile, z. B. „Kontakt“. */
  name: string;
  /** Überschrift, solange der Schritt offen ist. */
  frage: string;
  /** Was der Kunde angegeben hat, in einer Zeile. */
  antwort?: string;
  onAendern: () => void;
  gesperrt?: boolean;
  children?: ReactNode;
}) {
  const zaehler = <span className="sr-only">{`Schritt ${nummer} von ${anzahl}${stand === "fertig" ? ", erledigt" : ""}: `}</span>;
  return (
    <li className="wegpunkt" data-stand={stand} aria-current={stand === "aktiv" ? "step" : undefined}>
      <div className="wegpunkt-kopf">
        <span className="wegpunkt-zeichen" aria-hidden>
          {stand === "fertig" ? <Check strokeWidth={3} /> : nummer}
        </span>
        {stand === "aktiv" ? (
          <h2 tabIndex={-1} className="text-navy focus:outline-none">
            {zaehler}
            {frage}
          </h2>
        ) : (
          <p className="wegpunkt-text">
            {zaehler}
            <span className="wegpunkt-name">{name}</span>
            {stand === "fertig" && antwort && <span className="wegpunkt-antwort">{antwort}</span>}
          </p>
        )}
        {stand === "fertig" && (
          <button type="button" onClick={onAendern} disabled={gesperrt} className="wegpunkt-aendern" aria-label={`${name} ändern`}>
            Ändern
          </button>
        )}
      </div>
      {stand === "aktiv" && <div className="wegpunkt-inhalt">{children}</div>}
    </li>
  );
}
