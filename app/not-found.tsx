import type { Metadata } from "next";
import Link from "next/link";
import Auftragskarte from "@/components/ui/Auftragskarte";

export const metadata: Metadata = {
  title: "Seite nicht gefunden",
  robots: { index: false, follow: true },
};

/** Häufigste Ziele, falls ein alter Link ins Leere führt. */
const ziele = [
  { href: "/leistungen/neuzulassung/", label: "Neuzulassung" },
  { href: "/leistungen/ummeldung/", label: "Ummeldung" },
  { href: "/leistungen/abmeldung/", label: "Abmeldung" },
  { href: "/preise/", label: "Preise" },
  { href: "/kontakt/", label: "Kontakt" },
];

export default function NotFound() {
  return (
    <section>
      <div className="container-page">
        <div className="aufruf content-start">
          <div>
            <h1 className="aufruf-titel">Seite nicht gefunden</h1>
            <p className="mt-5 max-w-[34em] text-[1.0625rem] leading-relaxed">
              Diese Adresse gibt es nicht (mehr). Vielleicht suchen Sie eines dieser Ziele:
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
              {ziele.map((z) => (
                <li key={z.href}>
                  <Link
                    href={z.href}
                    className="link inline-flex min-h-11 items-center text-[1.0625rem]"
                  >
                    {z.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="aufruf-karte">
            <Auftragskarte kennung="404">
              <p className="karte-zeile font-semibold">Fehler 404</p>
              <p className="karte-leistung mt-1">Hier geht es weiter</p>
              <hr className="karte-linie" />
              <Link href="/" className="btn btn-primary btn-lg btn-block">
                Zur Startseite
              </Link>
            </Auftragskarte>
          </div>
        </div>
      </div>
    </section>
  );
}
