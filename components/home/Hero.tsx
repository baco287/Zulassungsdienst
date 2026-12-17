import { ArrowRight, Check } from "lucide-react";
import TrackedLink from "@/components/TrackedLink";
import TrackView from "@/components/TrackView";
import SchildAuswahl, { type SchildOption } from "@/components/home/SchildAuswahl";
import { dauerKurz } from "@/lib/betrieb";
import { getCatalogEntry } from "@/lib/catalog";
import { hero, vorgaenge } from "@/lib/homepage";
import { euro } from "@/lib/pricing";

/** Glatte Beträge ohne „,00“ anzeigen (z. B. „… €“ statt „…,00 €“) */
const kurz = (preisText: string) => preisText.replace(/,00(?=\s*€)/, "");

/** „a, b und c“ */
const aufzaehlung = (teile: string[]) =>
  teile.length < 2 ? teile.join("") : `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;

const options: SchildOption[] = vorgaenge.flatMap((v) => {
  const e = getCatalogEntry(v.slug);
  if (!e) return [];
  const teile = [
    e.amtlicheGebuehren.enthalten ? "amtlicher Gebühren" : null,
    e.versand.enthalten ? "Versand" : null,
    "19 % MwSt.",
  ].filter((t): t is string => t !== null);
  const schilder = e.kennzeichen.moeglich && e.kennzeichen.preis !== null ? kurz(euro(e.kennzeichen.preis)) : null;
  return [
    {
      slug: v.slug,
      label: v.label,
      preis: kurz(e.preisText),
      streichpreis: e.streichpreisText ? kurz(e.streichpreisText) : null,
      enthalten: `Festpreis inklusive ${aufzaehlung(teile)}`,
      dauer: dauerKurz(v.slug),
      zusatz: schilder ? `Kennzeichenschilder auf Wunsch zzgl. ${schilder} pro Paar.` : null,
      schilder,
      href: e.ctaHref,
    },
  ];
});

/**
 * Bilder der 3D-Szene (public/images/startseite/): statisch, kein WebGL. Bühne ab 1280 px in
 * 1600/2200/3000 px Breite, Ausschnitt für Handy und Tablet in 480/720/936 px, je AVIF und WebP.
 * Die Originale liegen außerhalb des Repos.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const bild = (name: string) => `${basePath}/images/startseite/${name}`;
const srcset = (name: string, breiten: number[], typ: "avif" | "webp") =>
  breiten.map((w) => `${bild(`${name}-${w}.${typ}`)} ${w}w`).join(", ");
const BUEHNE = [1600, 2200, 3000];
const KOMPAKT = [480, 720, 936];
/** Breite der Bühne ab 1280 px: 4,2 × Mittelspalte (min(29vw, 26rem)), siehe .sp-hero in globals.css */
const BUEHNE_SIZES = "min(121.8vw, 109.2rem)";
const KOMPAKT_SIZES = "(min-width: 1024px) 32rem, (min-width: 640px) 34rem, 100vw";

/** Letztes Wort der Überschrift bekommt den mintgrünen Strich (wie in der Vorlage). */
function titelTeile(titel: string): [string, string] {
  const i = titel.lastIndexOf(" ");
  return i < 0 ? ["", titel] : [titel.slice(0, i + 1), titel.slice(i + 1)];
}

/**
 * Kopf der Startseite (Neugestaltung Dezember 2026 nach Bildvorlage): links Überschrift,
 * Einleitung und drei Zusagen, in der Mitte die 3D-Szene (Kennzeichen „KFZ·PROFIS“ auf
 * einem Podest im hellen Showroom, statisches Bild), rechts die Bestellkarte mit der
 * Leistungsauswahl. Texte aus lib/homepage.ts, Preise aus config/preise.json.
 *
 * Reihenfolge am Handy: Überschrift → Bestellkarte → Zusagen, Links und Pflichthinweis →
 * kompakte Szene. So sind Leistungen und Preise ohne Scrollen zu sehen. Der Textblock ist dort „display: contents“, seine
 * Teile ordnen sich über grid-template-areas ein (siehe .sp-hero in globals.css).
 */
export default function Hero() {
  const [vorne, letztes] = titelTeile(hero.title);
  return (
    <section className="sp-hero" aria-labelledby="hero-title">
      <div className="sp-hero-raster">
        <div className="sp-hero-text">
          <div className="sp-hero-kopf">
            <h1 id="hero-title" className="sp-h1">
              {vorne}
              <span className="sp-unterstrich">{letztes}</span>
            </h1>
            <p className="sp-lead">
              <span className="max-sm:hidden">{hero.leadAnfang} </span>
              {hero.lead}
            </p>
          </div>

          <div className="sp-hero-rest lg:mt-2 min-[1280px]:mt-7">
            <ul className="sp-vorteile">
              {hero.vorteile.map((v) => (
                <li key={v.title} className="sp-vorteil">
                  <span className="sp-haken" aria-hidden>
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  <span>
                    <strong className="font-semibold">{v.title}</strong>{" "}
                    {/* „E-Mail“ nicht am Bindestrich umbrechen */}
                    <span className="text-ink-500">– {v.text.replace("E-Mail", "E‑Mail")}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
              <TrackedLink
                href={hero.primary.href}
                event="cta_click"
                props={{ position: "hero" }}
                className="group inline-flex min-h-11 items-center gap-2 font-semibold text-brand-600 hover:text-brand-700"
              >
                {hero.primary.label}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </TrackedLink>
              <a href={hero.secondary.href} className="link inline-flex min-h-11 items-center">
                {hero.secondary.label}
              </a>
            </div>
            <p className="mt-3 max-w-[34em] text-[0.875rem] leading-normal text-ink-500">{hero.hinweis}</p>
          </div>
        </div>

        {/* Die Szene ist Dekoration (alt=""); Marke und Leistungen stehen als Text daneben. */}
        <picture className="sp-hero-bild">
          <source media="(min-width: 1280px)" type="image/avif" srcSet={srcset("hero-szene", BUEHNE, "avif")} sizes={BUEHNE_SIZES} width={3000} height={1700} />
          <source media="(min-width: 1280px)" type="image/webp" srcSet={srcset("hero-szene", BUEHNE, "webp")} sizes={BUEHNE_SIZES} width={3000} height={1700} />
          <source type="image/avif" srcSet={srcset("hero-szene-kompakt", KOMPAKT, "avif")} sizes={KOMPAKT_SIZES} width={936} height={520} />
          <source type="image/webp" srcSet={srcset("hero-szene-kompakt", KOMPAKT, "webp")} sizes={KOMPAKT_SIZES} width={936} height={520} />
          {/* Bewusst <picture>/<img> statt next/image: Bildvarianten (AVIF/WebP, Breiten) liegen fertig vor */}
          <img
            src={bild("hero-szene-kompakt-720.webp")}
            alt=""
            width={936}
            height={520}
            fetchPriority="high"
            decoding="async"
          />
        </picture>

        <TrackView event="price_box_view" props={{ position: "hero_schild" }} className="sp-hero-karte">
          <section id="leistungen" aria-label="Leistung wählen und bestellen" className="scroll-mt-24">
            <SchildAuswahl
              options={options}
              title="Leistung wählen"
              ueberschrift={hero.auswahl.title.replace(" – ", " ")}
              untertitel={hero.auswahl.untertitel}
              alle={hero.auswahl.alle}
            />
          </section>
        </TrackView>
      </div>
    </section>
  );
}
