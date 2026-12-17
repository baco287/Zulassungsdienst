"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { getService, sortedServices } from "@/lib/services";
import { istHauptleistung, vorgaenge } from "@/lib/vorgaenge";
import { euro, streichpreisText } from "@/lib/pricing";
import Streichpreis from "../ui/Streichpreis";

/** Glatte Beträge ohne „,00“ – in der Auswahlliste zählt jeder Millimeter. */
const kurz = (text: string) => text.replace(/,00(?=\s*€)/, "");

const weitere = sortedServices.filter((s) => s.category !== "service" && !istHauptleistung(s.slug));

/**
 * Schritt 1: Leistung wählen. Ein Tipp genügt – die Zeile führt direkt zum nächsten Schritt.
 * Die sechs Leistungen mit Preis passen auf gängigen Handys ohne Scrollen auf den Bildschirm
 * (geprüft in tests/bestellung/browser-test.mjs).
 */
export default function SchrittLeistung({ gewaehlt, onWahl }: { gewaehlt: string; onWahl: (slug: string) => void }) {
  const [mehrOffen, setMehrOffen] = useState(gewaehlt !== "" && !istHauptleistung(gewaehlt));

  return (
    <div>
      <h2 tabIndex={-1} className="text-[1.1875rem] font-bold leading-tight text-navy focus:outline-none max-[359px]:text-[1.0625rem] sm:text-2xl">
        Was möchten Sie erledigen?
      </h2>

      <ul className="tafel mt-3 sm:mt-5">
        {vorgaenge.map((v) => {
          const preis = getService(v.slug)?.price.serviceFee ?? null;
          return (
            <li key={v.slug} className="border-t border-line first:border-t-0">
              <button
                type="button"
                data-slug={v.slug}
                onClick={() => onWahl(v.slug)}
                aria-current={gewaehlt === v.slug || undefined}
                className="auswahl-schritt"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.0625rem] font-semibold leading-snug text-navy">{v.label}</span>
                  <span className="block text-[0.875rem] leading-snug text-ink-600 sm:text-[0.9375rem]">{v.kurz}</span>
                </span>
                <span className="shrink-0 text-right text-[1.0625rem] font-semibold leading-snug tabular-nums text-navy">
                  <Streichpreis betrag={streichpreisText(v.slug, true)} className="block text-[0.875rem] font-normal" />
                  {preis !== null ? kurz(euro(preis)) : "auf Anfrage"}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-sm leading-relaxed text-ink-600">
        Festpreise inkl. MwSt. und amtlicher Gebühren. Ohne Online-Ausweis und ohne AusweisApp.
      </p>

      <button
        type="button"
        onClick={() => setMehrOffen((o) => !o)}
        aria-expanded={mehrOffen}
        aria-controls="weitere-leistungen"
        className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-[0.9375rem] font-semibold text-navy decoration-2 underline-offset-4 hover:underline"
      >
        Weitere Leistungen ({weitere.length})
        <ChevronDown className={`h-4 w-4 ${mehrOffen ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {mehrOffen && (
        <ul id="weitere-leistungen" className="mt-1 overflow-hidden rounded-lg border border-ink-300">
          {weitere.map((s) => (
            <li key={s.slug} className="border-t border-line first:border-t-0">
              <button
                type="button"
                data-slug={s.slug}
                onClick={() => onWahl(s.slug)}
                aria-current={gewaehlt === s.slug || undefined}
                className="auswahl-schritt"
              >
                <span className="min-w-0 flex-1 text-[0.96875rem] font-semibold text-navy">{s.shortName ?? s.name}</span>
                <span className="shrink-0 text-[0.9375rem] text-ink-600">
                  {s.price.serviceFee !== null && s.slug === "wunschkennzeichen" ? `+ ${kurz(euro(s.price.serviceFee))}` : "auf Anfrage"}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
