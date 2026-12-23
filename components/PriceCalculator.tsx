"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";

import {
  BESTELLBARE_LEISTUNGEN,
  calculateOrderPrice,
  centsToEuro,
  leistungsPreis,
  P,
  streichpreisText,
  type SchilderOption,
} from "@/lib/pricing";
import Auftragskarte from "@/components/ui/Auftragskarte";
import Streichpreis from "@/components/ui/Streichpreis";
import { getService } from "@/lib/services";
import { track } from "@/lib/analytics";
import { useToolUsed } from "@/lib/useToolUsed";

const labels: Record<string, string> = Object.fromEntries(
  BESTELLBARE_LEISTUNGEN.map((slug) => {
    const s = getService(slug);
    return [slug, s?.shortName ?? s?.name ?? slug];
  })
);

const schilderLabels: Record<SchilderOption, string> = {
  lieferung: `Neue Schilder von uns (${P.kennzeichen}, inkl. Versand)`,
  selbst: "Schilder selbst beim Schildermacher prägen lassen",
  behalten: "Bisheriges Kennzeichen behalten",
};

/**
 * Transparenter Preisrechner: zeigt Positionen und den Endpreis inkl. MwSt.
 * Den verbindlichen Endpreis bestätigt das Team vor dem Start.
 */
export default function PriceCalculator({ kopf, children }: { kopf: ReactNode; children?: ReactNode }) {
  const markUsed = useToolUsed("preisrechner");
  const [leistung, setLeistung] = useState<string>("neuzulassung");
  const [schilder, setSchilder] = useState<SchilderOption>("lieferung");
  const [wunsch, setWunsch] = useState(false);

  const cfg = leistungsPreis(leistung);
  const result = useMemo(
    () => calculateOrderPrice({ leistung, schilder, wunschkennzeichen: wunsch }, labels),
    [leistung, schilder, wunsch]
  );

  const summe = result ? centsToEuro(result.totalCents).replace(/\s/g, "\u202f") : "";

  return (
    <div className="container-page mitkarte" data-karte="mitte" onChangeCapture={markUsed} onClickCapture={markUsed}>
      <header className="seitenkopf">{kopf}</header>

      <div className="mitkarte-inhalt">
        <h2 className="h-abschnitt text-navy">Endpreis berechnen</h2>
        <p className="mt-3 text-lg text-ink-700">Wählen Sie Vorgang und Extras – Sie sehen sofort, was Sie insgesamt zahlen.</p>
        <div className="mt-8">
          <label className="block">
            <span className="field-label">Vorgang</span>
            <select
              value={leistung}
              onChange={(e) => {
                setLeistung(e.target.value);
                track("service_selected", { service: e.target.value, position: "preisrechner" });
              }}
              className="field cursor-pointer"
            >
              {BESTELLBARE_LEISTUNGEN.map((slug) => (
                <option key={slug} value={slug}>
                  {labels[slug]}
                </option>
              ))}
            </select>
          </label>

          {cfg?.schilderMoeglich && (
            <fieldset className="mt-6">
              <legend className="field-label">Kennzeichenschilder</legend>
              <div className="wahl">
                {(Object.keys(schilderLabels) as SchilderOption[]).map((opt) => (
                  <label key={opt} className="wahl-zeile">
                    <input
                      type="radio"
                      name="schilder"
                      value={opt}
                      checked={schilder === opt}
                      onChange={() => setSchilder(opt)}
                      className="h-[1.375rem] w-[1.375rem] shrink-0 cursor-pointer accent-brand-600"
                    />
                    <span className="font-semibold leading-snug">{schilderLabels[opt]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {cfg?.wunschkennzeichenMoeglich && (
            <div className="wahl mt-6">
              <label className="wahl-zeile">
                <input
                  type="checkbox"
                  checked={wunsch}
                  onChange={(e) => setWunsch(e.target.checked)}
                  className="h-[1.375rem] w-[1.375rem] shrink-0 cursor-pointer accent-brand-600"
                />
                <span className="font-semibold leading-snug">
                  Wunschkennzeichen-Service ({P.wunschkennzeichen}, amtliche Gebühr enthalten)
                </span>
              </label>
            </div>
          )}
        </div>
      </div>

      <div className="karte-spalte" aria-live="polite">
          <Auftragskarte kennung={leistung}>
            {result && (
              <>
                <p className="karte-zeile font-semibold">Ihre Positionen</p>
                <ul className="karte-posten">
                  {result.items.map((item) => (
                    <li key={item.key}>
                      <span>{item.label}</span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        <Streichpreis betrag={streichpreisText(item.key)} />
                        {centsToEuro(item.cents)}
                      </span>
                    </li>
                  ))}
                </ul>
                <hr className="karte-linie" />
                <p className="karte-zeile font-semibold">Endpreis</p>
                <p className="karte-preis mt-2" data-lang="true">
                  {summe}
                </p>
                <p className="mt-3 text-[0.9375rem] leading-snug text-ink-800">
                  inkl. 19 % MwSt.
                  {cfg?.enthaeltAmtlicheGebuehren ? ", amtliche Gebühren enthalten" : ""}
                  {cfg?.enthaeltVersand ? ", Versand der Dokumente enthalten" : ", digital, kein Versand nötig"}
                </p>
                <Link
                  href={`/auftrag/?leistung=${leistung}`}
                  onClick={() => track("cta_click", { position: "preisrechner", service: leistung })}
                  className="btn btn-primary btn-lg btn-block mt-5"
                >
                  {labels[leistung]} beauftragen
                </Link>
              </>
            )}
          </Auftragskarte>
      </div>

      {children && <div className="mitkarte-nachsatz">{children}</div>}
    </div>
  );
}
