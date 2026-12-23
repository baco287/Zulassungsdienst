import type { ReactNode } from "react";
import Auftragskarte from "../ui/Auftragskarte";

/** Karte nach dem Absenden: Auftragsnummer zum Abschreiben, darunter Zeilen und Knöpfe. */
export default function NummernKarte({
  nummer,
  titel = "Ihre Auftragsnummer",
  zeilen = [],
  children,
}: {
  /** Vollständige Referenz, z. B. KZP-20261223-AB2C. */
  nummer: string;
  titel?: string;
  zeilen?: { name: string; wert: string }[];
  children?: ReactNode;
}) {
  return (
    <div className="aufruf-karte">
      <Auftragskarte kennung={nummer || "ohne"}>
        <p className="karte-zeile font-semibold">{titel}</p>
        {nummer ? (
          <p className="karte-nummer mt-1" translate="no">
            {nummer}
          </p>
        ) : (
          <p className="karte-leistung mt-1">steht in Ihrer Bestätigung</p>
        )}
        {(zeilen.length > 0 || children) && <hr className="karte-linie" />}
        {zeilen.length > 0 && (
          <dl className="karte-liste">
            {zeilen.map((z) => (
              <div key={z.name}>
                <dt>{z.name}</dt>
                <dd>{z.wert}</dd>
              </div>
            ))}
          </dl>
        )}
        {children && <div className={`grid gap-3 ${zeilen.length > 0 ? "mt-5" : ""}`}>{children}</div>}
      </Auftragskarte>
    </div>
  );
}
