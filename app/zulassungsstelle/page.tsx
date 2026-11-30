import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import CTASection from "@/components/CTASection";
import StellenFinder from "@/components/StellenFinder";
import StellenSuche from "@/components/StellenSuche";
import { finderStadtSeiten } from "@/components/home/StellenFinderSection";
import { publishedStellen } from "@/lib/zulassungsstellen";
import { fitTitle } from "@/lib/seo";

export const metadata: Metadata = {
  title: fitTitle("Zulassungsstelle finden: Adresse & Öffnungszeiten"),
  description:
    "Zulassungsstelle finden: Suche nach Stadt, Landkreis oder Kennzeichen. Zuständige Behörde, Anschrift, Öffnungszeiten, Termin und i-Kfz – mit offizieller Quelle.",
  alternates: { canonical: "/zulassungsstelle/" },
};

export default function ZulassungsstellenPage() {
  return (
    <>
      <section className="seitenkopf">
        <div className="container-page *:max-w-5xl">
          <Breadcrumbs items={[{ name: "Zulassungsstellen" }]} />
          <h1 className="mt-6 h-seite text-navy">Zulassungsstellen in Deutschland</h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink-600">
            Welche Behörde ist für Sie zuständig, wo sitzt sie und wie buchen Sie einen Termin? Für jede Stadt haben wir
            die Angaben auf den offiziellen Behördenseiten geprüft und mit Quelle verlinkt. Für Landkreise mit
            gleichem Kürzel wie die Stadt finden Sie beide Behörden getrennt.
          </p>
          <p className="mt-3 max-w-3xl text-sm text-ink-500">
            KFZ-Zulassungsprofis ist ein privater Zulassungsdienst und keine Behörde. Ohne eigenen Termin übernehmen wir den
            Vorgang mit Ihrer Vollmacht.
          </p>
        </div>
      </section>

      <div className="container-page *:max-w-5xl space-y-10 py-12">
        <section aria-labelledby="finder-titel" className="rounded-[var(--radius-control)] bg-canvas p-5 sm:p-7">
          <h2 id="finder-titel" className="font-display text-[1.375rem] font-bold leading-snug text-navy">
            Wo möchten Sie Ihr Fahrzeug zulassen?
          </h2>
          <div className="mt-4 max-w-[40rem]">
            <StellenFinder frageVersteckt stadtSeiten={finderStadtSeiten} position="stellen_finder" />
          </div>
        </section>
        <StellenSuche
          stellen={publishedStellen.map((z) => ({
            slug: z.slug,
            stadt: z.stadt,
            bundesland: z.bundesland,
            kuerzel: z.kuerzel.map((k) => k.code),
            behoerde: z.behoerde.wert,
          }))}
        />
        <p className="text-sm text-ink-600">
          Ihre Stadt fehlt?{" "}
          <Link href="/kfz-zulassung/" className="font-semibold text-brand-700 underline underline-offset-2">
            Wir arbeiten bundesweit mit allen Zulassungsbehörden
          </Link>{" "}
          ·{" "}
          <Link href="/kennzeichen/" className="font-semibold text-brand-700 underline underline-offset-2">
            Kennzeichenkürzel nachschlagen
          </Link>
        </p>
      </div>

      <CTASection />
    </>
  );
}
