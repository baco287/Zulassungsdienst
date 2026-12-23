"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import KennzeichenSchild from "@/components/kennzeichen/KennzeichenSchild";
import TrackedLink from "@/components/TrackedLink";
import { SEITE } from "@/lib/kennzeichen/inhalte";
import { track } from "@/lib/analytics";
import type { Kombination } from "@/lib/kennzeichen/typen";

/** Beispiele für das Schild – reine Anschauung, keine Aussage zur Verfügbarkeit. */
const BEISPIELE: Kombination[] = [
  { kuerzel: "H", buchstaben: "MM", ziffern: "24", zusatz: "" },
  { kuerzel: "DAN", buchstaben: "KE", ziffern: "1", zusatz: "" },
  { kuerzel: "M", buchstaben: "TK", ziffern: "1508", zusatz: "" },
  { kuerzel: "K", buchstaben: "LT", ziffern: "7", zusatz: "" },
  { kuerzel: "HAL", buchstaben: "LO", ziffern: "3", zusatz: "" },
];

/**
 * Der Kennzeichenassistent auf der Startseite: ein Feld, ein Knopf, daneben ein Beispielschild.
 * Der Ort wandert im Fragment (#ort=…) zur Assistentenseite – ohne eigene Adresse je
 * Ort und ohne die Bezirksdaten schon auf der Startseite zu laden.
 *
 * Anrede: Der Assistent duzt (Vorgabe für dieses Werkzeug), der Rest der Startseite siezt.
 */
export default function KennzeichenTeaser() {
  const router = useRouter();
  const id = useId();
  const [ort, setOrt] = useState("");
  const [i, setI] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % BEISPIELE.length), 4000);
    return () => clearInterval(t);
  }, []);

  const start = (e: FormEvent) => {
    e.preventDefault();
    track("cta_click", { position: "home_kennzeichen" });
    const o = ort.trim().slice(0, 60);
    router.push(o ? `${SEITE.pfad}#ort=${encodeURIComponent(o)}` : SEITE.pfad);
  };

  return (
    <section className="bg-white py-14 sm:py-16 lg:py-24" aria-labelledby={`${id}-titel`}>
      <div className="container-page grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center">
        <div data-ein>
          <h2 id={`${id}-titel`} className="h-abschnitt ohne-trennung text-navy">
            {SEITE.h1}
          </h2>
          <p className="mt-3 max-w-[36em] text-[1.0625rem] leading-relaxed text-ink-600 sm:text-lg sm:leading-relaxed">{SEITE.lead}</p>
          <form onSubmit={start} className="mt-6 flex max-w-[40rem] flex-col gap-3 sm:flex-row">
            <label htmlFor={`${id}-ort`} className="sr-only">
              Dein Wohnort oder Kennzeichenkürzel
            </label>
            <input
              id={`${id}-ort`}
              type="text"
              className="field flex-1 sm:min-w-[14rem]"
              placeholder="Dein Wohnort oder Kürzel"
              maxLength={60}
              autoComplete="off"
              value={ort}
              onChange={(e) => setOrt(e.target.value)}
            />
            <button type="submit" className="btn btn-primary shrink-0 whitespace-nowrap">
              {SEITE.cta}
            </button>
          </form>
          <p className="mt-3 max-w-[42em] text-[0.9375rem] leading-relaxed text-ink-600">
            Kostenlos und ohne Anmeldung. Initialen, Geburtstag, Glückszahl oder einfach „überrasch mich“ – du siehst
            jede Idee sofort als Kennzeichen.{" "}
            <TrackedLink href={SEITE.pfad} event="cta_click" props={{ position: "home_kennzeichen_link" }} className="link">
              So funktioniert der Assistent
            </TrackedLink>
          </p>
        </div>
        <figure data-ein={120} className="rounded-3xl bg-gradient-to-br from-brand-50 to-mint-50 px-6 pb-5 pt-9 sm:px-10 sm:pb-6 sm:pt-12">
          <div className="rounded-[0.6rem] shadow-elevated">
            <KennzeichenSchild {...BEISPIELE[i]} wechsel={String(i)} dekorativ />
          </div>
          <figcaption className="mt-7 text-center text-[0.875rem] text-ink-600 sm:mt-9">Beispiel einer Idee aus dem Assistenten.</figcaption>
        </figure>
      </div>
    </section>
  );
}
