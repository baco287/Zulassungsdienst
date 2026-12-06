import type { Metadata } from "next";
import Link from "next/link";
import KennzeichenSchild from "@/components/kennzeichen/KennzeichenSchild";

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
    <section className="flex min-h-[50vh] items-center justify-center px-4 py-20">
      <div className="flex max-w-xl flex-col items-center text-center">
        {/* Das Schild-Motiv der Seite: OH = Ostholstein, hier als „Oh je“ */}
        <KennzeichenSchild kuerzel="OH" buchstaben="JE" ziffern="404" dekorativ className="w-[16rem] max-w-full" />
        <h1 className="mt-8 h-seite text-navy">Seite nicht gefunden</h1>
        <p className="mt-3 text-ink-600">
          Diese Adresse gibt es nicht (mehr). Vielleicht suchen Sie eines dieser Ziele:
        </p>
        <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1">
          {ziele.map((z) => (
            <li key={z.href}>
              <Link href={z.href} className="link inline-flex min-h-11 items-center">
                {z.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/" className="btn btn-primary mt-6">
          Zur Startseite
        </Link>
      </div>
    </section>
  );
}
