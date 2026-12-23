"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { istAuftrag, istLandingpage } from "@/lib/landing";
import { ArrowRight, ChevronDown, Menu, Phone, X } from "lucide-react";
import { site, whatsAppLink } from "@/lib/site";
import { track } from "@/lib/analytics";
import WhatsAppIcon from "./WhatsAppIcon";
import { Erreichbar } from "./feiertage/Sonderzeit";
import Logo from "./Logo";
import Streichpreis from "./ui/Streichpreis";

export interface HeaderService {
  slug: string;
  label: string;
  href: string;
  preis: string;
  /** Durchgestrichener Vergleichspreis während einer Aktion, sonst null. */
  streichpreis: string | null;
}

const nav = [
  { href: "/preise", label: "Preise" },
  { href: "/ablauf", label: "So funktioniert’s" },
  { href: "/kfz-zulassung", label: "Standorte" },
  { href: "/ratgeber", label: "Ratgeber" },
  { href: "/kontakt", label: "Kontakt" },
];

/** Weitere Einstiege im Leistungsmenü und im mobilen Menü. */
const mehrLeistungen = [
  { href: "/leistungen", label: "Alle Leistungen" },
  { href: "/kfz-zulassung-ohne-eid", label: "Zulassung ohne eID" },
  { href: "/kfz-zulassung-24-7", label: "Zulassung 24/7" },
  { href: "/gewerbe", label: "Für Gewerbe" },
  { href: "/zulassung-per-whatsapp", label: "Zulassung per WhatsApp" },
  { href: "/wunschkennzeichen-generator", label: "Wunschkennzeichen finden" },
];

const mobileExtra = [
  { href: "/faq", label: "Häufige Fragen" },
  { href: "/datensicherheit", label: "Datensicherheit" },
  { href: "/ueber-uns", label: "Über uns" },
];

const telHref = `tel:${site.contact.phone.replace(/\s/g, "")}`;
const waHref = whatsAppLink("Hallo KFZ-Zulassungsprofis, ich habe eine Frage zur Kfz-Zulassung.");

/** Aktiv nur auf der Seite selbst und ihren Unterseiten: „/kfz-zulassung“ darf nicht auf
 *  „/kfz-zulassung-ohne-eid/“ leuchten. */
const istAktiv = (pathname: string, href: string) => {
  const pfad = pathname.replace(/\/+$/, "");
  return pfad === href || pfad.startsWith(`${href}/`);
};

/* Navigation als schlichter Text auf Weiß: aktive Seite und Hover werden blau. */
const navLink = (active: boolean) =>
  `flex min-h-11 items-center whitespace-nowrap px-2 text-[15px] font-semibold transition-colors hover:text-brand-600 xl:px-3 ${
    active ? "text-brand-600" : "text-navy"
  }`;

export default function HeaderNav({ services }: { services: HeaderService[] }) {
  const pathname = usePathname() ?? "";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const megaButton = useRef<HTMLButtonElement>(null);
  const megaWrap = useRef<HTMLDivElement>(null);
  const megaId = useId();
  const mobileId = useId();

  // Beide Menüs schließen bei Seitenwechsel (auch Zurück-Navigation).
  useEffect(() => {
    setMobileOpen(false);
    setMegaOpen(false);
  }, [pathname]);

  // Escape schließt das offene Menü; der Fokus kehrt auf den Auslöser zurück.
  useEffect(() => {
    if (!mobileOpen && !megaOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (megaOpen) {
        setMegaOpen(false);
        megaButton.current?.focus();
      }
      if (mobileOpen) {
        setMobileOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen, megaOpen]);

  // Klick außerhalb schließt das Leistungsmenü.
  useEffect(() => {
    if (!megaOpen) return;
    const onDown = (e: PointerEvent) => {
      if (megaWrap.current && !megaWrap.current.contains(e.target as Node)) setMegaOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [megaOpen]);

  // Offenes Mobilmenü: Seite dahinter nicht mitscrollen.
  useEffect(() => {
    if (!mobileOpen) return;
    const vorher = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = vorher;
    };
  }, [mobileOpen]);

  const leistungenAktiv = pathname.startsWith("/leistungen");
  // Anzeigen-Landingpage: kein Menü, nur Logo, WhatsApp und Bestellen.
  const landing = istLandingpage(pathname);
  // Im Auftrag: nur Logo und Hilfe, der Startknopf steht schon auf der Bestellkarte.
  const auftrag = istAuftrag(pathname);
  const ohneMenue = landing || auftrag;

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white text-navy">
      <div className="container-page flex h-16 items-center justify-between gap-3 lg:h-[4.75rem] lg:gap-6">
        <Link href="/" aria-label={`${site.name} – Startseite`} className="flex min-h-11 shrink-0 items-center">
          <Logo />
        </Link>

        {/* ── Desktop-Navigation ── */}
        <nav className={ohneMenue ? "hidden" : "hidden items-center min-[1180px]:flex xl:gap-1"} aria-label="Hauptnavigation">
          <div ref={megaWrap} className="relative">
            <button
              ref={megaButton}
              type="button"
              aria-expanded={megaOpen}
              aria-controls={megaId}
              onClick={() => setMegaOpen((v) => !v)}
              className={`${navLink(leistungenAktiv || megaOpen)} cursor-pointer gap-1`}
            >
              Leistungen
              <ChevronDown className={`h-4 w-4 transition-transform ${megaOpen ? "rotate-180" : ""}`} aria-hidden />
            </button>

            {/* Immer im HTML (interne Links), geschlossen aber unsichtbar und nicht fokussierbar */}
            <div
              id={megaId}
              className={`absolute left-0 top-full z-50 w-[27rem] pt-2 transition-opacity duration-150 ${megaOpen ? "visible opacity-100" : "invisible opacity-0"}`}
            >
              <div className="rounded-2xl border border-line bg-white p-3 shadow-elevated">
                <ul>
                  {services.map((s) => (
                    <li key={s.slug}>
                      <Link
                        href={s.href}
                        className="flex min-h-11 items-center justify-between gap-6 rounded-xl px-3 py-2 transition-colors hover:bg-brand-50"
                      >
                        <span className="text-base font-semibold text-navy">
                          {s.label}
                        </span>
                        <span className="whitespace-nowrap text-[15px] tabular-nums text-ink-600">
                          <Streichpreis betrag={s.streichpreis} />
                          {s.preis}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <ul className="mt-2 flex flex-wrap gap-x-5 border-t border-line px-3 pt-2">
                  {mehrLeistungen.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="link inline-flex min-h-10 items-center text-sm">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {nav.map((item) => {
            const active = istAktiv(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={navLink(active)}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* ── Kontakt und Start ── */}
        <div className="flex items-center gap-1 lg:gap-3 xl:gap-4">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("whatsapp_click", { position: "header" })}
            aria-label="Per WhatsApp schreiben"
            className="flex h-11 min-w-11 items-center justify-center rounded-xl transition-colors hover:bg-brand-50"
          >
            <WhatsAppIcon className="h-[26px] w-[26px] min-[1180px]:h-7 min-[1180px]:w-7" color="brand" />
          </a>
          {auftrag && (
            <a
              href={telHref}
              onClick={() => track("phone_click", { position: "header" })}
              aria-label={`Anrufen: ${site.contact.phoneDisplay}`}
              className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-2 text-base font-semibold tabular-nums text-navy transition-colors hover:bg-brand-50"
            >
              <Phone className="h-[1.375rem] w-[1.375rem]" aria-hidden />
              <span className="max-md:hidden">{site.contact.phoneDisplay}</span>
            </a>
          )}
          <Link
            href="/auftrag"
            onClick={() => track("cta_click", { position: landing ? "ads_auto_anmelden_kopf" : "header" })}
            aria-label={landing ? "Jetzt online anmelden" : "Jetzt Zulassung starten"}
            className={`btn btn-primary btn-sm hidden whitespace-nowrap xl:min-h-12 xl:px-5 ${auftrag ? "" : "md:inline-flex"}`}
          >
            <span aria-hidden>{landing ? "Jetzt online anmelden" : "Zulassung starten"}</span>
            <ArrowRight className="btn-pfeil" aria-hidden />
          </Link>
          <button
            ref={menuButton}
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className={`h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-navy hover:bg-brand-50 min-[1180px]:hidden ${ohneMenue ? "hidden" : "flex"}`}
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? mobileId : undefined}
            aria-label={mobileOpen ? "Menü schließen" : "Menü öffnen"}
          >
            {mobileOpen ? <X className="h-6 w-6" aria-hidden /> : <Menu className="h-6 w-6" aria-hidden />}
          </button>
        </div>
      </div>

      {/* ── Mobiles Menü ── */}
      {mobileOpen && (
        <nav
          id={mobileId}
          aria-label="Mobile Navigation"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-line bg-white text-navy shadow-elevated lg:max-h-[calc(100dvh-4.75rem)] min-[1180px]:hidden"
        >
          <div className="container-page pb-6 pt-2">
            <h2 className="sr-only">Leistungen</h2>
            <ul className="liste">
              {services.map((s) => (
                <li key={s.slug} className="first:border-t-0">
                  <Link
                    href={s.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[3.25rem] items-baseline justify-between gap-4 py-3.5"
                  >
                    <span className="text-[1.0625rem] font-semibold text-navy">{s.label}</span>
                    <span className="whitespace-nowrap text-[15px] tabular-nums text-ink-600">
                      <Streichpreis betrag={s.streichpreis} />
                      {s.preis}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <ul className="mt-4 grid grid-cols-2 gap-x-6">
              {[...mehrLeistungen, ...nav, ...mobileExtra].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={istAktiv(pathname, item.href) ? "page" : undefined}
                    className="flex min-h-11 items-center text-base font-medium text-navy aria-[current=page]:text-brand-600"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            <Link
              href="/auftrag"
              onClick={() => {
                setMobileOpen(false);
                track("cta_click", { position: "mobile_menu" });
              }}
              className="btn btn-primary btn-lg btn-block mt-5"
            >
              Jetzt Zulassung starten
            </Link>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <a
                href={telHref}
                onClick={() => track("phone_click", { position: "mobile_menu" })}
                className="btn btn-secondary btn-sm"
              >
                Anrufen
              </a>
              <a
                href={`mailto:${site.contact.email}`}
                onClick={() => track("email_click", { position: "mobile_menu" })}
                className="btn btn-secondary btn-sm"
              >
                E-Mail
              </a>
            </div>
            <p className="mt-4 text-sm text-ink-600">Servicezeiten: <Erreichbar /></p>
          </div>
        </nav>
      )}
    </header>
  );
}
