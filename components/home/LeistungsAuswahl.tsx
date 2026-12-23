"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import TrackedLink from "@/components/TrackedLink";
import { AktionHinweis } from "@/components/AktionHinweis";
import Streichpreis from "@/components/ui/Streichpreis";
import { track } from "@/lib/analytics";

export interface LeistungsOption {
  slug: string;
  label: string;
  /** Eine Zeile, die Verwechslungen vermeidet (Ummeldung, Halterwechsel, Adressänderung). */
  kurz: string;
  /** Kurzer Preis (glatte Beträge ohne „,00“). */
  preis: string;
  /** Durchgestrichener Vergleichspreis während einer Aktion (kurz, ohne „,00“), sonst null. */
  streichpreis: string | null;
  /** Was im Festpreis enthalten ist, ein Satz. */
  enthalten: string;
  /** Bearbeitungszeit aus lib/betrieb.ts (dauerKurz). */
  dauer: string | null;
  /** Preis eines Paars Kennzeichenschilder (kurz), wenn bei dieser Leistung wählbar, sonst null. */
  schilder: string | null;
  /** Einstieg in den Auftrag mit vorausgewählter Leistung. */
  href: string;
}

/**
 * Bestellkarte im Kopf der Startseite: sechs Leistungen mit Festpreis als Optionsfelder (auch mit
 * Pfeiltasten), darunter Dauer und Schilder zur gewählten Leistung und der Start in den Auftrag.
 *
 * Kennzeichenschilder sind bewusst nur ein Hinweis und kein Häkchen: Der Auftrag übernimmt
 * nur ?leistung=… aus der Adresse, die Schilder wählt man dort im nächsten Schritt.
 *
 * Ohne JavaScript steht die erste Leistung fest da und der Start-Link funktioniert.
 */
export default function LeistungsAuswahl({
  options,
  title,
  ueberschrift,
  untertitel,
  alle,
}: {
  options: LeistungsOption[];
  /** Name der Auswahl für Screenreader. */
  title: string;
  ueberschrift: string;
  untertitel: string;
  alle: { label: string; href: string };
}) {
  const [slug, setSlug] = useState(options[0].slug);
  const zeilen = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    options.findIndex((x) => x.slug === slug),
  );
  const o = options[index];

  const waehle = (i: number, fokus = false) => {
    const neu = options[i];
    if (!neu) return;
    if (neu.slug !== slug) {
      setSlug(neu.slug);
      track("service_selected", { position: "hero_schild", service: neu.slug });
    }
    if (fokus) zeilen.current[i]?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = options.length;
    let ziel: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") ziel = (index + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") ziel = (index - 1 + n) % n;
    else if (e.key === "Home") ziel = 0;
    else if (e.key === "End") ziel = n - 1;
    if (ziel === null) return;
    e.preventDefault();
    waehle(ziel, true);
  };

  return (
    <div className="karte">
      <h2 className="text-[1.25rem] leading-snug">{ueberschrift}</h2>
      <p className="mt-0.5 text-[0.9375rem] text-ink-600 max-sm:hidden">{untertitel}</p>

      <div id="leistungen" className="hero-wahl mt-3 scroll-mt-24 sm:mt-4" role="radiogroup" aria-label={title}>
        {options.map((x, i) => {
          const an = x.slug === o.slug;
          return (
            <button
              key={x.slug}
              ref={(el) => {
                zeilen.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={an}
              tabIndex={an ? 0 : -1}
              className="hero-zeile"
              onClick={() => waehle(i)}
              onKeyDown={onKey}
            >
              <span className="hero-punkt" aria-hidden />
              <span className="min-w-0 flex-1 font-semibold">{x.label}</span>
              <span className="whitespace-nowrap font-bold tabular-nums">
                <Streichpreis betrag={x.streichpreis} />
                {x.preis}
              </span>
            </button>
          );
        })}
      </div>

      <p className="sr-only" aria-live="polite">
        Gewählt: {o.label}, {o.preis}
      </p>
      {/* Feste Mindesthöhe: Die Karte springt beim Wechseln nicht */}
      <p key={o.slug} className="karte-inhalt mt-3.5 min-h-[4rem] text-[0.875rem] leading-normal text-ink-600">
        <span className="font-semibold text-navy">{o.kurz}.</span> {o.enthalten}
        {o.dauer && <> Bearbeitung: {o.dauer}.</>}
        {o.schilder && <> Schilder auf Wunsch + {o.schilder}.</>}
      </p>

      <TrackedLink
        href={o.href}
        event="cta_click"
        props={{ position: "hero_schild", service: o.slug }}
        className="btn btn-primary btn-lg btn-block mt-3"
      >
        {o.label} starten
        <ArrowRight className="btn-pfeil" aria-hidden />
      </TrackedLink>
      <AktionHinweis slug={o.slug} flaeche="karte" kompakt className="mt-3.5" />
      <p className="mt-2 text-[0.875rem]">
        <Link href={alle.href} className="link inline-block py-1">
          {alle.label}
        </Link>
      </p>
    </div>
  );
}
