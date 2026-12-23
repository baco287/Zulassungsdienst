import type { ReactNode } from "react";

/**
 * Die weiße Karte mit Leistung, Preis und Startknopf (Startseite, Leistungsseiten, Preisrechner,
 * Auftrag). Ändert sich `kennung`, z. B. die gewählte Leistung, blendet der neue Inhalt kurz ein.
 * Reines CSS (app/karte.css); unter reduzierter Bewegung wechselt nur der Inhalt.
 */
export default function Auftragskarte({ kennung, children, className = "" }: { kennung: string; children: ReactNode; className?: string }) {
  return (
    <div className={`karte ${className}`}>
      <div key={kennung} className="karte-inhalt">
        {children}
      </div>
    </div>
  );
}
