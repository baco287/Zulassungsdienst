import type { Metadata } from "next";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  BadgeEuro,
  CalendarX,
  CarFront,
  Check,
  KeyRound,
  Mailbox,
  MapPinned,
  MousePointerClick,
  RotateCcw,
  Smartphone,
  Upload,
} from "lucide-react";
import FaqAccordion from "@/components/FaqAccordion";
import TrackView from "@/components/TrackView";
import TrackedLink from "@/components/TrackedLink";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import Streichpreis from "@/components/ui/Streichpreis";
import { ZEIT } from "@/lib/betrieb";
import { getCatalogEntry } from "@/lib/catalog";
import { STRIPE_ENABLED } from "@/lib/payment";
import { AKTION, aktionBisText, P } from "@/lib/pricing";
import { site, whatsAppLink } from "@/lib/site";
import s from "./seite.module.css";

/**
 * Landingpage für Google Ads „Auto online anmelden, ohne Behördentermin“
 * (Vorgabe Mehmet, Gruppe 17.12.2026: eine einfache Seite mit dem aktuellen Kennenlernrabatt samt Streichpreis).
 *
 * Bewusst schlicht: eine Botschaft, ein Preis, ein Knopf. Du-Form (Vorgabe für alle Firmen).
 * Optik: Showroom-Bild der Startseite, Glas und Ton (seite.module.css). Keine Gedankenstriche (Wunsch Mariam).
 * Nicht im Index und nicht in der Sitemap: Die Suchmaschinenseite zum Thema ist /auto-online-anmelden/,
 * diese Seite ist nur Ziel der Anzeigen (sonst zwei fast gleiche Seiten im Index).
 *
 * Preise und Streichpreis kommen aus config/preise.json. Endet die Aktion (Block `aktion` entfernt),
 * verschwinden Streichpreis und Rabatt-Hinweis hier von selbst; der Text bleibt richtig.
 */

const PFAD = "/auto-anmelden/";

export const metadata: Metadata = {
  title: "Auto online anmelden ohne Behördentermin",
  description: `Dein Auto online anmelden, ohne Termin bei der Zulassungsstelle. Festpreis ${P.zulassung} inklusive amtlicher Gebühren und Versand.`,
  alternates: { canonical: PFAD },
  robots: { index: false, follow: true },
};

const LEISTUNGEN = [
  { slug: "neuzulassung", label: "Neuwagen anmelden", text: "Erstzulassung, z. B. Neuwagen oder Import", Symbol: CarFront },
  { slug: "halterwechsel", label: "Gebrauchtwagen anmelden", text: "Auto gekauft, auf dich umschreiben", Symbol: KeyRound },
  { slug: "wiederzulassung", label: "Abgemeldetes Auto anmelden", text: "Fahrzeug wieder zulassen", Symbol: RotateCcw },
  { slug: "ummeldung", label: "Nach Umzug ummelden", text: "Neuer Zulassungsbezirk", Symbol: MapPinned },
] as const;

/** Keine Striche auf dieser Seite (Wunsch Mariam): Spannen mit „bis“ statt Halbgeviertstrich */
const bis = (t: string) => t.replace(/\s*–\s*/g, " bis ");
const ZEIT_AUFTRAG = bis(ZEIT.auftrag);
const ZEIT_ZULASSUNG = bis(ZEIT.zulassung);
const SERVICEZEIT = bis(site.contact.hours);

/** Glatte Beträge ohne „,00“ */
const kurz = (t: string) => t.replace(/,00(?=\s*€)/, "");

const angebote = LEISTUNGEN.flatMap((l) => {
  const e = getCatalogEntry(l.slug);
  if (!e) return [];
  return [
    {
      ...l,
      preis: kurz(e.preisText),
      streichpreis: e.streichpreisText ? kurz(e.streichpreisText) : null,
      href: e.ctaHref,
    },
  ];
});

const haupt = angebote[0];

const vorteile = [
  { title: "Kein Behördentermin", Symbol: CalendarX },
  { title: "Festpreis inkl. Gebühren", Symbol: BadgeEuro },
  { title: "Bequem vom Handy", Symbol: Smartphone },
];

const schritte = [
  {
    title: "Auftrag erteilen",
    text: STRIPE_ENABLED
      ? `Leistung wählen, Angaben eintragen, online bezahlen. Dauert ${ZEIT_AUFTRAG}.`
      : `Leistung wählen und Angaben eintragen. Dauert ${ZEIT_AUFTRAG}.`,
    Symbol: MousePointerClick,
  },
  {
    title: "Unterlagen schicken",
    text: "Fotos vom Handy hochladen oder per WhatsApp senden. Fehlt etwas, melden wir uns.",
    Symbol: Upload,
  },
  {
    title: "Papiere kommen per Post",
    text: `Wir reichen bei deiner Zulassungsbehörde ein. Meist ${ZEIT_ZULASSUNG} ab vollständigen Unterlagen, dann versicherter Versand.`,
    Symbol: Mailbox,
  },
];

const unterlagen = [
  "Personalausweis oder Reisepass",
  "eVB-Nummer deiner Kfz-Versicherung",
  "IBAN für die Kfz-Steuer",
  "Fahrzeugbrief (Teil II), bei Gebrauchtwagen auch Fahrzeugschein (Teil I) und gültige HU",
];

const fragen = [
  {
    question: "Muss ich wirklich nicht zur Zulassungsstelle?",
    answer:
      "Nein. Du gibst uns eine Vollmacht, wir stellen den Antrag bei deiner zuständigen Zulassungsbehörde. Für die Vollmacht bestätigst du einmal digital deine Identität.",
  },
  {
    question: `Was ist im Preis von ${P.zulassung} enthalten?`,
    answer: `Unsere Leistung, die amtlichen Gebühren, der versicherte Versand der Papiere und die MwSt. Neue Kennzeichenschilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit, du kannst sie aber auch selbst beim Schildermacher holen.`,
  },
  {
    question: "Wie schnell geht das?",
    answer: `Meist ${ZEIT_ZULASSUNG} ab vollständigen Unterlagen, innerhalb unserer Servicezeiten (${SERVICEZEIT}). Dazu kommt der Versand. Über die Zulassung entscheidet die Behörde.`,
  },
  {
    question: "Seid ihr eine Behörde?",
    answer:
      "Nein. KFZ-Zulassungsprofis ist ein privater Zulassungsdienst. Wir kümmern uns um Unterlagen und Antrag, entschieden wird bei deiner Zulassungsbehörde.",
  },
];

const whatsApp = whatsAppLink("Hallo KFZ-Zulassungsprofis, ich möchte mein Auto online anmelden.");

/** Showroom-Szene der Startseite (public/images/startseite/), statisch */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const bild = (name: string) => `${basePath}/images/startseite/${name}`;
const srcset = (name: string, breiten: number[], typ: "avif" | "webp") =>
  breiten.map((w) => `${bild(`${name}-${w}.${typ}`)} ${w}w`).join(", ");

/** Verzögerung für das gestaffelte Einblenden */
const v = (ms: number) => ({ "--v": `${ms}ms` }) as CSSProperties;

const h2 = "font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-[-0.022em] text-navy";

export default function AutoAnmeldenPage() {
  return (
    <>
      {/* ── Kopf: Botschaft links, Preis rechts, dazwischen das Schild der Szene ── */}
      <section className={s.kopf} aria-labelledby="titel">

        <div className="container-page grid gap-x-10 gap-y-7 py-10 lg:min-h-[38rem] lg:grid-cols-[minmax(0,1fr)_10rem_23rem] xl:grid-cols-[34rem_minmax(12rem,1fr)_23rem] 2xl:grid-cols-[34rem_minmax(16rem,1fr)_25rem] lg:items-center lg:py-16">
          <div className={`${s.auftauchen} lg:col-start-1 lg:row-start-1`}>
            <h1 id="titel" className={`sp-h1 ${s.titel}`}>
              Dein Auto online anmelden. <span className="sp-unterstrich">Ohne Behördentermin.</span>
            </h1>
            <p className="sp-lead mt-5 max-w-[30em] lg:max-w-[26em]">
              Du schickst uns deine Unterlagen, wir erledigen den Rest bei der Zulassungsstelle. Deine Papiere kommen
              per Post.
            </p>
            <ul className="mt-7 hidden flex-wrap gap-3 lg:flex">
              {vorteile.map(({ title, Symbol }) => (
                <li key={title} className={`${s.glasPille} inline-flex items-center gap-2 rounded-full py-2 pl-2 pr-4 font-semibold text-navy`}>
                  <span className={s.tonHaken} aria-hidden>
                    <Symbol className="h-4 w-4" strokeWidth={2.4} />
                  </span>
                  {title}
                </li>
              ))}
            </ul>
          </div>


          {/* Showroom-Szene mit Schild, nur Dekoration (alt=""); am Handy wird nichts geladen */}
          <picture className={`${s.szene} lg:col-start-2 lg:row-start-1`}>
            <source media="(min-width: 1024px)" type="image/avif" srcSet={srcset("hero-szene", [1600, 2200, 3000], "avif")} sizes="(min-width: 1280px) 76rem, 52rem" />
            <source media="(min-width: 1024px)" type="image/webp" srcSet={srcset("hero-szene", [1600, 2200, 3000], "webp")} sizes="(min-width: 1280px) 76rem, 52rem" />
            <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="" width={3000} height={1700} decoding="async" />
          </picture>

          {haupt && (
            <div className={`${s.auftauchen} lg:col-start-3 lg:row-start-1`} style={v(150)}>
              <TrackView event="price_box_view" props={{ position: "ads_auto_anmelden" }} className={`${s.glas} ${s.schweben} block p-6 sm:p-8`}>
                <section aria-labelledby="angebot-titel">
                  {AKTION && (
                    <p className={`${s.leuchten} inline-flex items-center gap-2 rounded-full bg-mint-50 px-3 py-1 text-sm font-semibold text-mint-700`}>
                      <span className="h-2 w-2 rounded-full bg-mint" aria-hidden />
                      {AKTION.name} bis {aktionBisText}
                    </p>
                  )}
                  <h2 id="angebot-titel" className="mt-4 text-lg font-semibold text-navy">
                    Auto anmelden zum Festpreis
                  </h2>
                  <p className="mt-1 flex items-baseline gap-3">
                    <Streichpreis betrag={haupt.streichpreis} className="text-2xl" />
                    <span className="font-display text-6xl font-bold tracking-tight text-navy">{haupt.preis}</span>
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-500">
                    inkl. amtlicher Gebühren, versichertem Versand und 19 % MwSt.
                    <br />
                    Schilder optional, {kurz(P.kennzeichen)} pro Paar.
                  </p>
                  <TrackedLink
                    href="/auftrag/"
                    event="cta_click"
                    props={{ position: "ads_auto_anmelden_hero" }}
                    className="btn btn-primary btn-lg btn-block mt-6"
                  >
                    Jetzt online anmelden
                    <ArrowRight className="h-5 w-5" aria-hidden />
                  </TrackedLink>
                  <TrackedLink
                    href={whatsApp}
                    event="whatsapp_click"
                    props={{ position: "ads_auto_anmelden_hero" }}
                    external
                    className="btn btn-wa btn-block mt-3"
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                    Frage per WhatsApp
                  </TrackedLink>
                  {STRIPE_ENABLED && (
                    <p className="mt-4 text-[0.8125rem] leading-snug text-ink-500">
                      Klappt die Zulassung nicht, bekommst du dein Geld zurück (ausgenommen bereits erhobene amtliche
                      Gebühren).
                    </p>
                  )}
                </section>
              </TrackView>
            </div>
          )}

          {/* Am Handy unter der Preiskarte */}
          <ul className="flex flex-wrap gap-2.5 lg:hidden">
            {vorteile.map(({ title, Symbol }) => (
              <li key={title} className={`${s.glasPille} inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-sm font-semibold text-navy`}>
                <span className={s.tonHaken} aria-hidden>
                  <Symbol className="h-4 w-4" strokeWidth={2.4} />
                </span>
                {title}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Leistungen, alle zum selben Preis ── */}
      <section className={`${s.flaeche} py-14 lg:py-20`} aria-labelledby="leistungen-titel">
        <div className="container-page">
          <h2 id="leistungen-titel" className={h2}>
            Was möchtest du anmelden?
          </h2>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {angebote.map((a, i) => (
              <li key={a.slug} className={s.auftauchen} style={v(80 * i)}>
                <TrackedLink
                  href={a.href}
                  event="service_selected"
                  props={{ position: "ads_auto_anmelden", service: a.slug }}
                  className={`${s.ton} group flex h-full flex-col p-6`}
                >
                  <span className={s.tonSymbol} aria-hidden>
                    <a.Symbol className="h-6 w-6" strokeWidth={2} />
                  </span>
                  <strong className="mt-5 text-lg font-semibold text-navy">{a.label}</strong>
                  <span className="mt-1 text-sm text-ink-500">{a.text}</span>
                  <span className="mt-auto flex items-end justify-between pt-6">
                    <span className="flex items-baseline gap-2">
                      <Streichpreis betrag={a.streichpreis} className="text-sm" />
                      <span className="font-display text-2xl font-bold text-navy">{a.preis}</span>
                    </span>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white shadow-[0_8px_18px_-8px_rgb(0_88_248/0.8)] transition-transform group-hover:translate-x-1">
                      <ArrowRight className="h-5 w-5" aria-hidden />
                      <span className="sr-only">Auswählen</span>
                    </span>
                  </span>
                </TrackedLink>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── So einfach geht's ── */}
      <section className="bg-white py-14 lg:py-20" aria-labelledby="ablauf-titel">
        <div className="container-page">
          <h2 id="ablauf-titel" className={h2}>
            So einfach geht&apos;s
          </h2>
          <ol className="mt-8 grid gap-5 lg:grid-cols-3">
            {schritte.map((st, i) => (
              <li key={st.title} className={`${s.ton} ${s.auftauchen} relative p-6`} style={v(100 * i)}>
                <div className="flex items-center justify-between">
                  <span className={s.tonZahl} aria-hidden>
                    {i + 1}
                  </span>
                  <st.Symbol className="h-7 w-7 text-brand-600/70" strokeWidth={1.8} aria-hidden />
                </div>
                <strong className="mt-5 block text-lg font-semibold text-navy">{st.title}</strong>
                <span className="mt-1 block leading-relaxed text-ink-500">{st.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Unterlagen und Fragen ── */}
      <section className={`${s.flaeche} py-14 lg:py-20`}>
        <div className="container-page grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
          <div className={`${s.glas} p-6 sm:p-8`}>
            <h2 className={h2}>Das brauchst du</h2>
            <ul className="mt-6 space-y-4">
              {unterlagen.map((u) => (
                <li key={u} className="flex items-start gap-3">
                  <span className={s.tonHaken} aria-hidden>
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                  <span className="pt-0.5 text-ink-700">{u}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-ink-500">Fotos vom Handy reichen. Unsicher? Schreib uns, wir sagen dir, was fehlt.</p>
          </div>
          <div className={`${s.glas} p-6 sm:p-8`}>
            <h2 id="fragen-titel" className={h2}>
              Kurz gefragt
            </h2>
            <div className="mt-4">
              <FaqAccordion items={fragen} initialOpen={null} />
            </div>
          </div>
        </div>
      </section>

      {/* ── Abschluss ── */}
      <section className="bg-white py-14 lg:py-20">
        <div className="container-page">
          <div className={`${s.abschluss} flex flex-col items-start gap-6 px-7 py-10 text-white sm:px-12 lg:flex-row lg:items-center lg:justify-between lg:py-14`}>
            <div>
              <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-[-0.022em]">
                Spar dir den Weg zur Zulassungsstelle.
              </h2>
              <p className="mt-3 text-white/80">
                Festpreis {haupt?.preis ?? P.zulassung}
                {AKTION ? ` bis ${aktionBisText}` : ""}. Fragen? {SERVICEZEIT} per WhatsApp oder Telefon.
              </p>
            </div>
            <TrackedLink
              href="/auftrag/"
              event="cta_click"
              props={{ position: "ads_auto_anmelden_ende" }}
              className="btn btn-on-dark btn-lg shrink-0"
            >
              Jetzt online anmelden
              <ArrowRight className="h-5 w-5" aria-hidden />
            </TrackedLink>
          </div>
        </div>
      </section>
    </>
  );
}
