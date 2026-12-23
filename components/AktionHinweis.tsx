"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { istAuftrag, istLandingpage } from "@/lib/landing";
import TrackedLink from "@/components/TrackedLink";
import Streichpreis from "@/components/ui/Streichpreis";
import { AKTION, AKTION_ENDE, AKTION_TEXT, aktionBisText, P, streichpreisText } from "@/lib/pricing";

/**
 * Aktionsrabatt (z. B. Kennenlernrabatt) sichtbar machen: Grund, Stichtag und wie viele Tage noch bleiben.
 * Alles kommt aus `aktion` in config/preise.json – ohne diesen Block erscheint nichts.
 *
 * Der Tage-Countdown wird erst im Browser berechnet (die Seiten sind statisch und
 * würden sonst den Stand vom Build-Tag zeigen). Ist der Stichtag vorbei, blenden sich
 * Leiste, Hinweis und Streichpreise von selbst aus (Klasse `aktion-vorbei`, app/globals.css) –
 * die Preise selbst stellt erst der Build am Stichtag um (scripts/preiswechsel.mjs).
 */

/** Ganze Tage bis zum Ende (0 = letzter Tag, -1 = vorbei); null vor dem ersten Rendern im Browser. */
function useAktionsTage(): number | null {
  const [tage, setTage] = useState<number | null>(null);
  useEffect(() => {
    if (!AKTION_ENDE) return;
    const ende = Date.parse(AKTION_ENDE);
    const rechnen = () => {
      const rest = ende - Date.now();
      setTage(rest < 0 ? -1 : Math.floor(rest / 86_400_000));
      document.documentElement.classList.toggle("aktion-vorbei", rest < 0);
    };
    rechnen();
    const t = window.setInterval(rechnen, 60_000);
    return () => window.clearInterval(t);
  }, []);
  return tage;
}

function tageText(tage: number): string {
  if (tage <= 0) return "nur noch heute";
  if (tage === 1) return "nur noch bis morgen";
  return `noch ${tage} Tage`;
}

/**
 * Restzeit hinter dem Stichtag. Vor dem ersten Rendern im Browser steht ein unsichtbarer
 * Platzhalter gleicher Länge da: So rutscht nichts nach unten, wenn der Countdown erscheint
 * (sonst verschiebt die Leiste über der Kopfzeile die ganze Seite, Layout-Verschiebung/CLS).
 */
function Restzeit({ tage }: { tage: number | null }) {
  return (
    <span className={`whitespace-nowrap ${tage === null ? "invisible" : ""}`}>
      , {tage === null ? "noch 00 Tage" : tageText(tage)}
    </span>
  );
}

/** Glatte Beträge ohne „,00“ */
const kurz = (text: string) => text.replace(/,00(?=\s*€)/, "");

/** Wer schon bestellt hat, braucht keine Werbung für den Rabatt mehr. */
const NACH_DER_BESTELLUNG = /^\/(auftrag\/bezahlt|unterlagen)(\/|$)/;

/** Schmale Leiste über der Kopfzeile auf allen Seiten. */
export function AktionsLeiste() {
  const tage = useAktionsTage();
  // Im Auftrag selbst wäre der Link ein Verweis auf dieselbe Seite und kostet am Handy eine Zeile.
  const pfad = usePathname() ?? "";
  const imAuftrag = istAuftrag(pfad);
  // Landingpage: Preis und Countdown stehen dort direkt auf der Bestellkarte.
  if (!AKTION || !AKTION_TEXT || tage === -1 || istLandingpage(pfad) || NACH_DER_BESTELLUNG.test(pfad)) return null;
  return (
    <aside aria-label={AKTION_TEXT.titel} className="no-print border-b border-line bg-brand-50 text-navy">
      <div className="container-page py-1.5 text-center text-[0.8125rem] leading-snug sm:py-2 sm:text-[0.9375rem]">
        <p className="sm:leading-[1.8125rem]">
          <strong className="font-semibold">{AKTION_TEXT.titel}:</strong> Zulassung{" "}
          <Streichpreis betrag={streichpreisText(AKTION.leistungen[0], true)} />
          <strong className="font-bold text-brand-700">{kurz(P.zulassung)}</strong> – nur bis {aktionBisText}
          <Restzeit tage={tage} />.
          {!imAuftrag && (
            <TrackedLink
              href="/auftrag/"
              event="cta_click"
              props={{ position: "aktionsleiste" }}
              className="link ml-2 inline-block whitespace-nowrap py-1 sm:py-0"
            >
              Jetzt sichern
            </TrackedLink>
          )}
        </p>
      </div>
    </aside>
  );
}

/**
 * Hinweis direkt am Preis einer Leistung, die zur Aktion gehört: Stichtag, Countdown,
 * Grund und was danach gilt. Für andere Leistungen nichts.
 */
export function AktionHinweis({
  slug,
  flaeche = "grau",
  kompakt = false,
  className = "",
}: {
  slug: string;
  /** Fläche des Kastens: „grau“ auf Weiß, „weiss“ auf grauer Fläche, „karte“ ohne Kasten in der weißen Karte */
  flaeche?: "grau" | "weiss" | "karte";
  /** Kleinere Schrift und weniger Innenabstand; Text unverändert */
  kompakt?: boolean;
  className?: string;
}) {
  const tage = useAktionsTage();
  if (!AKTION || !AKTION_TEXT || !AKTION.leistungen.includes(slug) || tage === -1) return null;
  return (
    <p
      className={`leading-snug text-ink-600 ${kompakt ? "text-[0.8125rem]" : "text-[0.9375rem]"} ${
        flaeche === "karte" ? "border-t border-line pt-3.5" : `rounded-control ${kompakt ? "px-3 py-2" : "px-3.5 py-2.5"} ${flaeche === "weiss" ? "border border-line bg-white" : "bg-canvas"}`
      } ${className}`}
    >
      <strong className={`font-semibold ${flaeche === "karte" ? "text-navy" : "text-brand-700"}`}>
        {AKTION_TEXT.titel} – nur bis {aktionBisText}
        <Restzeit tage={tage} />.
      </strong>{" "}
      {AKTION_TEXT.grund} {AKTION_TEXT.danach}
    </p>
  );
}
