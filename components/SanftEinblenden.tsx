"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Inhalte blenden beim Scrollen einmal sanft ein: alles mit `data-ein` (Reveal.tsx und die
 * Abschnitte der Startseite). `data-ein="120"` wartet 120 ms, für Karten nebeneinander.
 *
 * Versteckt wird nur, was beim Laden noch unterhalb des Bildschirms liegt. So flackert nichts,
 * und ohne JavaScript, im Druck oder bei reduzierter Bewegung (app/globals.css) steht alles da.
 */
export default function SanftEinblenden() {
  const pfad = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const unten = window.innerHeight;
    const wartende = [...document.querySelectorAll<HTMLElement>("main [data-ein]")].filter(
      (el) => el.getBoundingClientRect().top > unten,
    );
    if (wartende.length === 0) return;
    const zeige = (el: HTMLElement) => {
      el.classList.add("ein-kommt");
      el.classList.remove("ein-wartet");
      window.setTimeout(() => el.classList.remove("ein-kommt"), 1000);
    };
    const waechter = new IntersectionObserver(
      (eintraege) => {
        for (const e of eintraege) {
          // Auch zeigen, was beim Sprung zu einer Stelle weiter unten schon vorbei ist.
          if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
          zeige(e.target as HTMLElement);
          waechter.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    for (const el of wartende) {
      const spaeter = Number(el.dataset.ein);
      if (spaeter > 0) el.style.setProperty("--ein-spaeter", `${spaeter}ms`);
      el.classList.add("ein-wartet");
      waechter.observe(el);
    }
    return () => {
      waechter.disconnect();
      wartende.forEach((el) => el.classList.remove("ein-wartet", "ein-kommt"));
    };
  }, [pfad]);
  return null;
}
