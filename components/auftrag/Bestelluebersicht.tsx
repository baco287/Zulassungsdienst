import type { ReactNode } from "react";
import Haken from "../ui/Haken";
import Streichpreis from "../ui/Streichpreis";
import { centsToEuro, euro, leistungsPreis, streichpreisText, type OrderPrice } from "@/lib/pricing";
import { dauerKurz, ZEIT } from "@/lib/betrieb";
import type { Service } from "@/lib/types";

/**
 * Was bestellt wird und was es kostet. Steht ab Desktop neben dem Formular und im letzten Schritt
 * direkt über „Zahlungspflichtig bestellen“ (§ 312j Abs. 2 BGB: Leistung und Gesamtpreis
 * unmittelbar vor der Bestellung, hervorgehoben).
 */
export default function Bestelluebersicht({
  service,
  price,
  schilder,
  online,
  titel = "Ihre Bestellung",
  aendern,
}: {
  service?: Service;
  price: OrderPrice | null;
  schilder: boolean;
  online: boolean;
  titel?: string;
  /** Schaltfläche „Ändern“ neben der Überschrift. */
  aendern?: ReactNode;
}) {
  const cfg = service ? leistungsPreis(service.slug) : undefined;
  return (
    <section aria-label={titel} className="tafel py-4 pl-8 pr-4 sm:py-5 sm:pl-[2.25rem] sm:pr-5">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-lg font-bold text-navy">{titel}</h3>
        {aendern}
      </div>

      {!service ? (
        <p className="mt-2 text-[15px] leading-relaxed text-ink-600">
          Wählen Sie eine Leistung. Hier sehen Sie dann, was sie kostet und was enthalten ist.
        </p>
      ) : price ? (
        <div aria-live="polite">
          <ul className="mt-2 divide-y divide-line text-[15px]">
            {price.items.map((item) => (
              <li key={item.key} className="flex items-start justify-between gap-4 py-2.5 text-ink-800">
                <span>{item.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  <Streichpreis betrag={streichpreisText(item.key)} />
                  {centsToEuro(item.cents)}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between gap-4 border-t-2 border-navy pt-3">
            <span className="font-display text-base font-bold text-navy">Gesamtpreis</span>
            <span className="font-display text-2xl font-bold tabular-nums text-navy">{centsToEuro(price.totalCents)}</span>
          </p>
          <ul className="mt-2.5 space-y-1.5 text-[0.9375rem] text-ink-700">
            <li className="flex items-baseline gap-2.5">
              <Haken className="h-[0.6875rem] w-[0.9375rem] translate-y-px" />
              inkl. 19 % MwSt.{cfg?.enthaeltAmtlicheGebuehren ? " und amtlicher Gebühren" : ""}
            </li>
            <li className="flex items-baseline gap-2.5">
              <Haken className="h-[0.6875rem] w-[0.9375rem] translate-y-px" />
              {cfg?.enthaeltVersand ? "Versand der Dokumente enthalten" : "digital, kein Versand nötig"}
            </li>
            {dauerKurz(service.slug) && <li className="pl-[1.5625rem]">Bearbeitung: {dauerKurz(service.slug)}</li>}
            {schilder && <li className="pl-[1.5625rem]">Kennzeichenschilder per Post: meist {ZEIT.kennzeichen}</li>}
          </ul>
        </div>
      ) : (
        <div aria-live="polite">
          <p className="mt-2 flex items-start justify-between gap-4 text-[15px] text-ink-800">
            <span>{service.name}</span>
            <span className="shrink-0 font-semibold">
              {service.price.serviceFee !== null && service.slug === "wunschkennzeichen"
                ? `+ ${euro(service.price.serviceFee)}`
                : "auf Anfrage"}
            </span>
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-600">
            {service.slug === "wunschkennzeichen"
              ? "Zusatz zu einer Zulassung, amtliche Gebühr enthalten."
              : "Für diese Leistung nennen wir Ihnen den Festpreis mit unserer Bestätigung."}
          </p>
        </div>
      )}

      {service && !online && (
        <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-ink-600">
          Verbindlich wird der Preis mit unserer Festpreis-Bestätigung.
        </p>
      )}
    </section>
  );
}
