"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { istLandingpage } from "@/lib/landing";
import { whatsAppLink } from "@/lib/site";
import WhatsAppIcon from "./WhatsAppIcon";
import { track } from "@/lib/analytics";

/**
 * Feststehende Aktionsleiste am unteren Bildschirmrand (nur Mobil/Tablet).
 * Beim Scrollen durch die langen Inhaltsseiten bleibt der Weg zum Auftrag
 * damit immer einen Daumen entfernt.
 *
 * Auf den Formular- und Rechtsseiten ausgeblendet: Dort würde die Leiste
 * die eigentlichen Absende-Buttons verdecken bzw. nur ablenken.
 */
const hiddenOn = ["/auftrag", "/unterlagen", "/impressum", "/datenschutz", "/widerruf"];

export default function MobileCTA() {
  const pathname = usePathname() ?? "";
  const start = pathname === "/";
  // Startseite: Solange die Bestellkarte im Kopf mit ihrem eigenen Startknopf zu sehen ist (oder noch kommt), bleibt die Leiste unten weg.
  const [wartet, setWartet] = useState(start);
  useEffect(() => {
    const karte = start ? document.querySelector(".hero-karte") : null;
    if (!karte) return setWartet(false);
    const io = new IntersectionObserver(([e]) => setWartet(e.isIntersecting || e.boundingClientRect.top > 0));
    io.observe(karte);
    return () => io.disconnect();
  }, [start]);
  if (hiddenOn.some((p) => pathname.startsWith(p))) return null;

  // Auf Leistungsseiten die Leistung gleich mitgeben.
  const seitenLeistung = pathname.match(/^\/leistungen\/([^/]+)/)?.[1] ?? null;
  // Gewerbekunden wollen ein Angebot, keinen Privatauftrag: Sprung zum Anfrageblock der Seite.
  const gewerbe = pathname.startsWith("/gewerbe");
  // Anzeigen-Landingpage: gleiche Worte wie der Hauptbutton der Seite.
  const landing = istLandingpage(pathname);

  return (
    <>
      {/* Platzhalter, damit die Leiste den Seitenfuß nicht verdeckt */}
      <div className="no-print h-[4.25rem] bg-canvas lg:hidden" aria-hidden />

      <nav
        aria-label="Schnellzugriff"
        inert={wartet}
        // Liegt unten die schmale Einwilligungsleiste (components/Analytics.tsx), rückt diese Leiste darüber statt darunter.
        style={{ bottom: "var(--unten-frei, 0px)" }}
        className={`handy-leiste transition-transform duration-300 ${wartet ? "translate-y-[110%]" : ""} no-print fixed inset-x-0 z-40 px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 lg:hidden`}
      >
        <div className="mx-auto flex max-w-md gap-2.5">
          <a
            href={whatsAppLink(
              landing
                ? "Hallo KFZ-Zulassungsprofis, ich möchte mein Auto online anmelden."
                : "Hallo KFZ-Zulassungsprofis, ich habe eine Frage zur Kfz-Zulassung.",
            )}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("whatsapp_click", { position: "mobile_leiste" })}
            className="btn btn-secondary btn-sm flex-1"
          >
            <WhatsAppIcon className="h-5 w-5" color="brand" />
            WhatsApp
          </a>
          {gewerbe ? (
            <a
              href="#gewerbe-anfrage"
              onClick={() => track("cta_click", { position: "mobile_leiste_gewerbe" })}
              className="btn btn-primary btn-sm flex-1 whitespace-nowrap px-3"
            >
              Angebot anfordern
            </a>
          ) : (
            <Link
              href={seitenLeistung ? `/auftrag/?leistung=${seitenLeistung}` : "/auftrag/"}
              onClick={() => track("cta_click", { position: landing ? "ads_auto_anmelden_leiste" : "mobile_leiste" })}
              className="btn btn-primary btn-sm flex-1 whitespace-nowrap px-3"
            >
              {landing ? "Jetzt online anmelden" : "Auftrag starten"}
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
