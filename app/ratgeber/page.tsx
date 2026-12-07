import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, FileText, MessageCircle, ArrowRight } from "lucide-react";
import CTASection from "@/components/CTASection";
import Reveal from "@/components/Reveal";
import { sortedGuides } from "@/lib/ratgeber";
import { landingPages } from "@/lib/landingpages";
import Breadcrumbs from "@/components/Breadcrumbs";
import { fitTitle } from "@/lib/seo";

export const metadata: Metadata = {
  title: fitTitle("Ratgeber – Wissen rund um die Kfz-Zulassung"),
  description:
    "Kosten, Unterlagen, Fristen und Online-Zulassung: Unser Ratgeber beantwortet die wichtigsten Fragen rund um Anmeldung, Ummeldung und Abmeldung Ihres Fahrzeugs.",
};

export default function RatgeberPage() {
  return (
    <>
      <section className="seitenkopf">
        <div className="container-page">
          <div className="mb-5">
            <Breadcrumbs items={[{ name: "Ratgeber" }]} />
          </div>
          <h1 className="h-seite text-navy">
            Wissen rund um die Kfz-Zulassung
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-600">
            Kosten, Unterlagen, Fristen und die Online-Zulassung: Hier finden Sie
            verständliche Antworten auf die häufigsten Fragen – unabhängig davon,
            ob Sie selbst zur Behörde gehen oder uns beauftragen.
          </p>
        </div>
      </section>

      {landingPages.length > 0 && (
        <section className="pt-12">
          <div className="container-page">
            <h2 className="font-display text-2xl font-bold text-ink-900">Häufige Anliegen</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {landingPages.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/${p.slug}/`}
                    className="group flex h-full items-start justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/60 p-4 transition-colors duration-200 hover:border-brand-400 hover:bg-brand-50"
                  >
                    <span>
                      <span className="block font-display font-semibold text-ink-900 group-hover:text-brand-800">
                        {p.navTitle}
                      </span>
                      <span className="mt-1 block text-sm text-ink-600">{p.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="py-14">
        <div className="container-page">
          <h2 className="mb-6 font-display text-2xl font-bold text-ink-900">Alle Ratgeber-Artikel</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {sortedGuides.map((guide, i) => (
              <Reveal key={guide.slug} delay={Math.min((i % 3) * 0.05, 0.3)} className="h-full">
                <Link
                  href={`/ratgeber/${guide.slug}/`}
                  className="karte-link group flex h-full flex-col border-t-2 border-navy pt-4 pb-2"
                >
                  <h3 className="font-display text-lg font-bold text-ink-900 group-hover:text-brand-800">
                    {guide.title}
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-600">
                    {guide.description}
                  </p>
                  <span className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-brand-700">
                    Artikel lesen
                    <ArrowRight className="karte-pfeil h-4 w-4" aria-hidden />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>

          <h2 className="mt-14 font-display text-2xl font-bold text-ink-900">Werkzeuge &amp; Vorlagen</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-3">
            {[
              { href: "/rechner/", icon: Calculator, title: "Rechner", text: "Kfz-Steuer und die wahren Kosten des Behördengangs berechnen." },
              { href: "/vorlagen/", icon: FileText, title: "Vorlagen", text: "Vollmacht und Unterlagen-Checkliste kostenlos zum Ausdrucken." },
              { href: "/maxx/", icon: MessageCircle, title: "Schnellstart mit Maxx", text: "Zulassung in drei Schritten per WhatsApp erledigen." },
            ].map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  className="group flex h-full gap-3 border-t-2 border-navy pt-4 pb-2"
                >
                  <t.icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
                  <span>
                    <span className="block font-display font-semibold text-ink-900 group-hover:text-brand-800">{t.title}</span>
                    <span className="mt-1 block text-sm text-ink-600">{t.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CTASection />
    </>
  );
}
