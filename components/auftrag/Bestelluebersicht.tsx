import Streichpreis from "../ui/Streichpreis";
import { centsToEuro, euro, leistungsPreis, streichpreisText, type OrderPrice } from "@/lib/pricing";
import { dauerKurz, ZEIT } from "@/lib/betrieb";
import type { Service } from "@/lib/types";

/**
 * Was bestellt wird und was es kostet, als kleine Rechnung: Posten, Strich, Gesamtpreis. Steht am
 * Computer in der Karte neben dem Formular und im letzten Schritt unmittelbar über dem Bestellknopf
 * (§ 312j Abs. 2 BGB).
 */
export default function Bestelluebersicht({
  service,
  price,
  schilder,
  online,
  ohnePreis = false,
}: {
  service: Service;
  price: OrderPrice | null;
  schilder: boolean;
  online: boolean;
  /** Abmeldung ohne Codes: nur eine Anfrage, deshalb kein Preis. */
  ohnePreis?: boolean;
}) {
  const cfg = leistungsPreis(service.slug);
  const summe = price && !ohnePreis ? centsToEuro(price.totalCents).replace(/\s/g, "\u202f") : null;
  const dauer = dauerKurz(service.slug);
  return (
    <section aria-label="Ihre Bestellung">
      <h3 className="karte-ueber">Ihre Bestellung</h3>
      {price && summe ? (
        <>
          <ul className="karte-posten">
            {price.items.map((item) => (
              <li key={item.key}>
                <span className="font-semibold text-navy">{item.label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-navy">
                  <Streichpreis betrag={streichpreisText(item.key)} />
                  {centsToEuro(item.cents)}
                </span>
              </li>
            ))}
          </ul>
          <p className="karte-summe" aria-live="polite">
            <span className="font-semibold text-navy">Gesamtpreis</span>
            <span className="karte-preis">{summe}</span>
          </p>
          <ul className="mt-2.5 grid gap-1 text-[0.875rem] leading-snug text-ink-600">
            <li>
              inkl. 19 % MwSt.{cfg?.enthaeltAmtlicheGebuehren ? " und amtlicher Gebühren" : ""}
              {cfg?.enthaeltVersand ? ", Versand der Dokumente enthalten" : ", digital, kein Versand nötig"}
            </li>
            {dauer && (
              <li>
                Bearbeitung: {dauer}, {ZEIT.bezug}
              </li>
            )}
            {schilder && <li>Kennzeichenschilder per Post: meist {ZEIT.kennzeichen}</li>}
          </ul>
        </>
      ) : (
        <div aria-live="polite">
          <p className="karte-leistung mt-1">{service.shortName ?? service.name}</p>
          <p className="mt-3 font-semibold text-navy">
            {ohnePreis
              ? "Kostenlose Anfrage"
              : service.price.serviceFee !== null && service.slug === "wunschkennzeichen"
                ? `+ ${euro(service.price.serviceFee)}`
                : "Preis auf Anfrage"}
          </p>
          <p className="mt-1 text-[0.9375rem] leading-snug text-ink-600">
            {ohnePreis
              ? "Wir sagen Ihnen, welcher Weg für Ihr Fahrzeug bleibt."
              : service.slug === "wunschkennzeichen"
                ? "Zusatz zu einer Zulassung, amtliche Gebühr enthalten."
                : "Für diese Leistung nennen wir Ihnen den Festpreis mit unserer Bestätigung."}
          </p>
        </div>
      )}
      {!online && !ohnePreis && (
        <p className="mt-3 text-[0.875rem] leading-snug text-ink-600">Verbindlich wird der Preis mit unserer Festpreis-Bestätigung.</p>
      )}
    </section>
  );
}
