"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { getService, sortedServices } from "@/lib/services";
import { istHauptleistung, vorgaenge } from "@/lib/vorgaenge";
import { euro, streichpreisText } from "@/lib/pricing";
import Haken from "../ui/Haken";
import Streichpreis from "../ui/Streichpreis";

/** Glatte Beträge ohne „,00“ – auf den Auswahlkarten zählt jeder Millimeter. */
const kurz = (text: string) => text.replace(/,00(?=\s*€)/, "");

const weitere = sortedServices.filter((s) => s.category !== "service" && !istHauptleistung(s.slug));

/**
 * Schritt 1: sechs Karten mit Leistung und Festpreis. Ein Tipp
 * genügt und führt direkt zum nächsten Schritt. Alle sechs Leistungen mit Preis passen auf
 * gängigen Handys ohne Scrollen auf den Bildschirm (tests/bestellung/browser-test.mjs).
 */
export default function SchrittLeistung({ gewaehlt, onWahl }: { gewaehlt: string; onWahl: (slug: string) => void }) {
  const [mehrOffen, setMehrOffen] = useState(gewaehlt !== "" && !istHauptleistung(gewaehlt));

  return (
    <>
      <div className="wahlkarten" role="group" aria-label="Leistungen mit Festpreis">
        {vorgaenge.map((v) => {
          const preis = getService(v.slug)?.price.serviceFee ?? null;
          return (
              <button
                key={v.slug}
                type="button"
                data-slug={v.slug}
                onClick={() => onWahl(v.slug)}
                aria-current={gewaehlt === v.slug || undefined}
                className="wahlkarte"
              >
                <span>
                  <span className="wahlkarte-name">{v.label}</span>
                  <span className="wahlkarte-kurz">{v.kurz}</span>
                </span>
                <span className="wahlkarte-preis">
                  <Streichpreis betrag={streichpreisText(v.slug, true)} />
                  {preis !== null ? kurz(euro(preis)) : "auf Anfrage"}
                </span>
                <span className="wahlkarte-haken" aria-hidden>
                  <Haken className="h-[1.375rem] w-[1.375rem]" />
                </span>
              </button>
          );
        })}
      </div>

      <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-700">
        Festpreise inkl. MwSt. und amtlicher Gebühren. Ohne Online-Ausweis und ohne AusweisApp.
      </p>

      <button
        type="button"
        onClick={() => setMehrOffen((o) => !o)}
        aria-expanded={mehrOffen}
        aria-controls="weitere-leistungen"
        className="link mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5"
      >
        Weitere Leistungen ({weitere.length})
        <ChevronDown className={`h-4 w-4 ${mehrOffen ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {mehrOffen && (
        <ul id="weitere-leistungen" className="liste mt-1">
          {weitere.map((s) => (
            <li key={s.slug}>
              <button
                type="button"
                data-slug={s.slug}
                onClick={() => onWahl(s.slug)}
                aria-current={gewaehlt === s.slug || undefined}
                className="flex min-h-[3.25rem] w-full cursor-pointer items-center gap-3 px-2 py-2 text-left transition-colors hover:bg-brand-50 aria-[current=true]:bg-brand-50"
              >
                <span className="min-w-0 flex-1 font-semibold text-navy">{s.shortName ?? s.name}</span>
                <span className="shrink-0 text-[0.9375rem] text-ink-700">
                  {s.price.serviceFee !== null && s.slug === "wunschkennzeichen" ? `+ ${kurz(euro(s.price.serviceFee))}` : "auf Anfrage"}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
