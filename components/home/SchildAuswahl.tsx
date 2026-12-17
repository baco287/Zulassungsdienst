"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import TrackedLink from "@/components/TrackedLink";
import { track } from "@/lib/analytics";
import Streichpreis from "@/components/ui/Streichpreis";
import { AktionHinweis } from "@/components/AktionHinweis";

export interface SchildOption {
  slug: string;
  label: string;
  /** Kurzer Preis für die Auswahl (glatte Beträge ohne „,00“). */
  preis: string;
  /** Durchgestrichener Vergleichspreis während einer Aktion (kurz, ohne „,00“), sonst null. */
  streichpreis: string | null;
  /** Was im Festpreis enthalten ist, ein Satz. */
  enthalten: string;
  /** Bearbeitungszeit aus lib/betrieb.ts (dauerKurz). */
  dauer: string | null;
  /** Hinweis auf optionale Kennzeichenschilder (nur wo möglich). */
  zusatz: string | null;
  /** Preis eines Paars Kennzeichenschilder (kurz), wenn bei dieser Leistung wählbar, sonst null. */
  schilder: string | null;
  /** Einstieg in den Auftrag mit vorausgewählter Leistung. */
  href: string;
}

/**
 * Bestellkarte im Kopf der Startseite (Neugestaltung Dezember 2026): sechs Leistungen
 * als Auswahlzeilen mit Festpreis (Pfeiltasten wie bei Optionsfeldern), darunter der
 * Hinweis auf optionale Kennzeichenschilder, der direkte Start und was im Preis steckt.
 *
 * Die Kennzeichenschilder sind hier bewusst nur ein Hinweis und kein Häkchen: Der
 * Auftragsassistent übernimmt nur ?leistung=… aus der Adresse, die Schilder wählt man
 * dort im nächsten Schritt.
 *
 * Ohne JavaScript steht die erste Leistung fest da und der Start-Link funktioniert.
 */
export default function SchildAuswahl({
  options,
  title,
  ueberschrift,
  untertitel,
  alle,
}: {
  options: SchildOption[];
  /** Name der Auswahl für Screenreader. */
  title: string;
  /** Sichtbarer Titel der Karte (keine Überschrift im Sinne der Gliederung). */
  ueberschrift: string;
  untertitel: string;
  alle: { label: string; href: string };
}) {
  const [slug, setSlug] = useState(options[0].slug);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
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
    if (fokus) tabs.current[i]?.focus();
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
    <div className="sp-karte">
      <p className="sp-karte-titel">{ueberschrift}</p>
      <p className="mt-1 text-[0.9375rem] text-ink-500 max-sm:hidden">{untertitel}</p>

      <div className="sp-wahl" role="radiogroup" aria-label={title}>
        {options.map((x, i) => {
          const an = x.slug === o.slug;
          return (
            <button
              key={x.slug}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={an}
              tabIndex={an ? 0 : -1}
              className="sp-wahl-zeile"
              onClick={() => waehle(i)}
              onKeyDown={onKey}
            >
              <span className="sp-wahl-punkt" aria-hidden />
              <span className="sp-wahl-name">{x.label}</span>
              <span className="sp-wahl-preis">
                <Streichpreis betrag={x.streichpreis} />
                {x.preis}
              </span>
            </button>
          );
        })}
      </div>

      <div aria-live="polite">
        <p className="sp-zusatz" data-moeglich={o.schilder ? "true" : "false"}>
          <span className="sp-zusatz-symbol" aria-hidden>
            <Plus className="h-3 w-3" strokeWidth={3} />
          </span>
          <span className="flex-1">
            <span className="font-semibold">Kennzeichenschilder</span>{" "}
            {o.schilder ? (
              <span className="text-ink-500">(optional, im Auftrag wählbar)</span>
            ) : (
              <span>– bei {o.label} nicht wählbar</span>
            )}
          </span>
          {o.schilder && (
            <span className="whitespace-nowrap font-bold tabular-nums">
              <span className="sr-only">zuzüglich </span>
              <span aria-hidden>+ </span>
              {o.schilder}
              <span className="sr-only"> pro Paar</span>
            </span>
          )}
        </p>

        <TrackedLink
          href={o.href}
          event="cta_click"
          props={{ position: "hero_schild", service: o.slug }}
          className="btn btn-primary btn-lg btn-block sp-start mt-4 min-h-[3.375rem] px-4 text-[1rem] sm:px-7 sm:text-[1.0625rem]"
        >
          {o.label} jetzt starten
          <ArrowRight className="h-5 w-5" aria-hidden />
        </TrackedLink>

        <p className="mt-3 text-[0.8125rem] leading-snug text-ink-500">
          {o.enthalten}
          {o.dauer && <> · Bearbeitung {o.dauer}.</>}{" "}
          <Link href={alle.href} className="link inline-block whitespace-nowrap py-1">
            {alle.label}
          </Link>
        </p>
      </div>

      <AktionHinweis slug={o.slug} kompakt className="mt-3" />
    </div>
  );
}
