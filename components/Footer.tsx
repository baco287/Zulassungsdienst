import { Erreichbar } from "./feiertage/Sonderzeit";
import Link from "next/link";
import { site, whatsAppLink } from "@/lib/site";
import { sortedServices } from "@/lib/services";
import { cities } from "@/lib/staedte";
import { cityIndexable, PRIORITAETSSTAEDTE } from "@/lib/indexGate";
import { SERVICEBEDINGUNGEN_FREIGEGEBEN, WIDERRUFSFUNKTION_AN } from "@/lib/features";
import TrackedLink from "./TrackedLink";
import Logo from "./Logo";
import { AusserhalbLanding } from "./LandingWeiche";

type FooterLink = { href: string; label: string };

const service: FooterLink[] = [
  { href: "/preise", label: "Preise" },
  { href: "/ablauf", label: "So funktioniert’s" },
  { href: "/kfz-zulassung-ohne-eid", label: "Zulassung ohne eID" },
  { href: "/kfz-zulassung-24-7", label: "Zulassung 24/7" },
  { href: "/zulassung-per-whatsapp", label: "Zulassung per WhatsApp" },
  { href: "/schnelle-kfz-zulassung", label: "Schnelle Zulassung" },
  { href: "/guenstiger-zulassungsdienst", label: "Günstig zulassen" },
  { href: "/bester-zulassungsdienst", label: "Zulassungsdienste vergleichen" },
  { href: "/unterlagen", label: "Unterlagen hochladen" },
  { href: "/datensicherheit", label: "Datensicherheit" },
  { href: "/gewerbe", label: "Für Gewerbe" },
];

/* Wissensbereich bewusst vollständig: Ratgeber, Städte und Zulassungsstellen tragen den Großteil der Suchmaschinen-Besucher. */
const wissen: FooterLink[] = [
  { href: "/ratgeber", label: "Ratgeber" },
  { href: "/anleitung", label: "Anleitung mit Bildern" },
  { href: "/faq", label: "Häufige Fragen" },
  { href: "/zulassungsstelle", label: "Zulassungsstellen" },
  { href: "/kennzeichen", label: "Kennzeichenkürzel" },
  { href: "/wunschkennzeichen-generator", label: "Wunschkennzeichen-Generator" },
  { href: "/rechner", label: "Rechner & Tools" },
  { href: "/vorlagen", label: "Vorlagen & Downloads" },
];

const unternehmen: FooterLink[] = [
  { href: "/ueber-uns", label: "Über uns" },
  { href: "/kontakt", label: "Kontakt" },
];

/** Standorte: nur Stadtseiten, die laut Index-Gate belegte Behördendaten haben. */
const standorte: FooterLink[] = PRIORITAETSSTAEDTE.map((slug) => cities.find((c) => c.slug === slug))
  .filter((c): c is NonNullable<typeof c> => Boolean(c) && cityIndexable(c!))
  .slice(0, 7)
  .map((c) => ({ href: `/kfz-zulassung/${c.slug}/`, label: c.name }));

function Col({ title, links, more }: { title: string; links: FooterLink[]; more?: FooterLink }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-[1.0625rem] font-bold tracking-normal text-navy">{title}</h2>
      <ul className="mt-2 text-[0.9375rem]">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="inline-flex min-h-9 items-center decoration-1 underline-offset-4 hover:text-brand-700 hover:underline"
            >
              {l.label}
            </Link>
          </li>
        ))}
        {more && (
          <li>
            <Link
              href={more.href}
              className="inline-flex min-h-9 items-center font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4 hover:decoration-current"
            >
              {more.label}
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}

export default function Footer() {
  const leistungen = sortedServices
    .filter((s) => s.category === "zulassung")
    .slice(0, 6)
    .map((s) => ({ href: `/leistungen/${s.slug}/`, label: s.shortName ?? s.name }));

  return (
    <footer className="border-t border-line bg-canvas text-ink-700">
      {/* Auf dem Handy zwei Linkspalten nebeneinander statt drei Bildschirme Linkliste */}
      {/* Auf Anzeigen-Landingpages nur die Pflichtlinks: keine Wege weg vom Auftrag. */}
      <AusserhalbLanding>
      <div className="container-page grid grid-cols-2 gap-x-5 gap-y-10 py-12 sm:gap-x-8 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] lg:py-16">
        {/* Marke und Kontakt */}
        <div className="col-span-2 lg:col-span-1 lg:pr-6">
          <Logo />
          <p className="mt-5 max-w-xs text-[0.9375rem] leading-relaxed">
            Kfz-Zulassung ohne eID-PIN und ohne Behördentermin – bundesweit, persönlich geprüft.
          </p>
          <p className="mt-3 max-w-xs text-[0.9375rem] font-semibold leading-relaxed text-navy">
            Privater Zulassungsdienst, keine Behörde.
          </p>

          <ul className="mt-5 text-[0.9375rem]">
            <li>
              <TrackedLink
                href={whatsAppLink()}
                event="whatsapp_click"
                props={{ position: "footer" }}
                external
                className="inline-flex min-h-10 items-center decoration-1 underline-offset-4 hover:text-brand-700 hover:underline"
              >
                WhatsApp-Chat
              </TrackedLink>
            </li>
            <li>
              <TrackedLink
                href={`mailto:${site.contact.email}`}
                event="email_click"
                props={{ position: "footer" }}
                className="inline-flex min-h-10 items-center decoration-1 underline-offset-4 hover:text-brand-700 hover:underline"
              >
                {site.contact.email}
              </TrackedLink>
            </li>
            <li>
              <TrackedLink
                href={`tel:${site.contact.phone.replace(/\s/g, "")}`}
                event="phone_click"
                props={{ position: "footer" }}
                className="inline-flex min-h-10 items-center decoration-1 underline-offset-4 hover:text-brand-700 hover:underline"
              >
                {site.contact.phoneDisplay}
              </TrackedLink>
            </li>
            <li className="py-2.5 leading-snug"><Erreichbar /></li>
          </ul>
        </div>

        <Col title="Leistungen" links={leistungen} more={{ href: "/leistungen", label: "Alle Leistungen" }} />
        <Col title="Service" links={service} />
        <Col title="Ratgeber & Wissen" links={wissen} />
        <Col title="Standorte" links={standorte} more={{ href: "/kfz-zulassung", label: "Alle Standorte" }} />
      </div>

      </AusserhalbLanding>

      {/* Betreiber und Rechtliches */}
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-4 py-7 text-sm lg:flex-row lg:items-center lg:justify-between">
          <p className="flex max-w-[60em] flex-wrap items-center leading-relaxed">
            © {new Date().getFullYear()} {site.name}
            <span aria-hidden className="mx-2.5">
              |
            </span>
            <Link
              href="/qontex/"
              className="inline-flex min-h-9 items-center underline decoration-ink-300 decoration-1 underline-offset-4 hover:text-brand-700 hover:decoration-current"
            >
              Website von QonteX
            </Link>
          </p>
          {/* „Über uns“ und „Kontakt“ stehen hier statt als eigene Spalte: Eine sechste Spalte
              rutschte am Desktop allein in eine zweite Reihe unter „Standorte“. */}
          <nav aria-label="Unternehmen und Rechtliches" className="flex flex-wrap gap-x-5 gap-y-1">
            {[
              ...unternehmen,
              { href: "/impressum", label: "Impressum" },
              { href: "/datenschutz", label: "Datenschutz" },
              { href: "/widerruf", label: "Widerruf" },
              ...(WIDERRUFSFUNKTION_AN ? [{ href: "/widerruf/erklaeren", label: "Vertrag widerrufen" }] : []),
              ...(SERVICEBEDINGUNGEN_FREIGEGEBEN
                ? [{ href: "/servicebedingungen", label: "Servicebedingungen" }]
                : []),
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex min-h-9 items-center underline decoration-ink-300 decoration-1 underline-offset-4 hover:text-brand-700 hover:decoration-current"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
