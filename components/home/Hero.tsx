import TrackView from "@/components/TrackView";
import LeistungsAuswahl, { type LeistungsOption } from "@/components/home/LeistungsAuswahl";
import Haken from "@/components/ui/Haken";
import { dauerKurz } from "@/lib/betrieb";
import { getCatalogEntry } from "@/lib/catalog";
import { hero, vorgaenge } from "@/lib/homepage";
import { euro } from "@/lib/pricing";

/** Glatte Beträge ohne „,00“ anzeigen (z. B. „… €“ statt „…,00 €“) */
const kurz = (preisText: string) => preisText.replace(/,00(?=\s*€)/, "");

/** „a, b und c“ */
const aufzaehlung = (teile: string[]) =>
  teile.length < 2 ? teile.join("") : `${teile.slice(0, -1).join(", ")} und ${teile[teile.length - 1]}`;

const options: LeistungsOption[] = vorgaenge.flatMap((v) => {
  const e = getCatalogEntry(v.slug);
  if (!e) return [];
  const teile = [
    e.amtlicheGebuehren.enthalten ? "amtlicher Gebühren" : null,
    e.versand.enthalten ? "Versand" : null,
    "19 % MwSt.",
  ].filter((t): t is string => t !== null);
  return [
    {
      slug: v.slug,
      label: v.label,
      kurz: v.kurz,
      preis: kurz(e.preisText),
      streichpreis: e.streichpreisText ? kurz(e.streichpreisText) : null,
      enthalten: `Festpreis inklusive ${aufzaehlung(teile)}`,
      dauer: dauerKurz(v.slug),
      schilder: e.kennzeichen.moeglich && e.kennzeichen.preis !== null ? kurz(euro(e.kennzeichen.preis)) : null,
      href: e.ctaHref,
    },
  ];
});

/** Letztes Wort der Überschrift bekommt den mintgrünen Strich. */
function titelTeile(titel: string): [string, string] {
  const i = titel.lastIndexOf(" ");
  return i < 0 ? ["", titel] : [titel.slice(0, i + 1), titel.slice(i + 1)];
}

/** 3D-Kennzeichen, freigestellt (public/images/startseite/). Die Originale liegen außerhalb des Repos. */
const bild = (datei: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/startseite/${datei}`;
const srcset = (typ: string) => `${bild(`schild-620.${typ}`)} 620w, ${bild(`schild-1040.${typ}`)} 1040w`;
const SIZES = "(min-width: 1280px) 34rem, (min-width: 1024px) 21rem, min(100vw, 26rem)";

/**
 * Kopf der Startseite nach der Bildvorlage des Betreibers: links Überschrift, Einleitung und drei
 * Zusagen, in der Mitte das 3D-Kennzeichen im hellen Raum, rechts die weiße Bestellkarte.
 * Texte aus lib/homepage.ts, Preise aus config/preise.json. Gestaltung: .hero in app/karte.css.
 *
 * Reihenfolge am Handy: Überschrift → Bestellkarte mit Preisen → Zusagen → Bild.
 */
export default function Hero() {
  const [vorne, letztes] = titelTeile(hero.title);
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container-page hero-raster">
        <div className="hero-text">
          <div className="hero-kopf">
            <h1 id="hero-title" className="hero-titel">
              {vorne}
              <span className="sp-unterstrich">{letztes}</span>
            </h1>
            <p className="hero-lead mt-4 lg:mt-6">
              <span className="max-sm:hidden">{hero.leadAnfang} </span>
              {hero.lead}
            </p>
          </div>

          <div className="hero-rest">
            <ul className="hero-vorteile">
              {hero.vorteile.map((v) => (
                <li key={v.title}>
                  <Haken className="mt-px h-[1.375rem] w-[1.375rem]" />
                  <span>
                    <strong className="font-semibold">{v.title}</strong>{" "}
                    {/* „E-Mail“ nicht am Bindestrich umbrechen */}
                    <span className="text-ink-600">– {v.text.replace("E-Mail", "E‑Mail")}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[0.875rem] leading-normal text-ink-600">
              {hero.hinweis}{" "}
              <a href={hero.secondary.href} className="link whitespace-nowrap">
                {hero.secondary.label}
              </a>
            </p>
          </div>
        </div>

        {/* Das Bild ist Dekoration (alt=""); Marke und Leistungen stehen als Text daneben. */}
        <picture className="hero-bild">
          <source type="image/avif" srcSet={srcset("avif")} sizes={SIZES} />
          {/* Bewusst <picture>/<img> statt next/image: Bildvarianten (AVIF/WebP, Breiten) liegen fertig vor */}
          <img src={bild("schild-1040.webp")} srcSet={srcset("webp")} sizes={SIZES} alt="" width={1040} height={680} decoding="async" />
        </picture>

        <TrackView event="price_box_view" props={{ position: "hero_schild" }} className="hero-karte">
          <LeistungsAuswahl
            options={options}
            title="Leistung wählen"
            ueberschrift={hero.auswahl.title.replace(" – ", " ")}
            untertitel={hero.auswahl.untertitel}
            alle={hero.auswahl.alle}
          />
        </TrackView>
      </div>
    </section>
  );
}
