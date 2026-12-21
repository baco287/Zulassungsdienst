import type { Metadata } from "next";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  BadgeEuro,
  CalendarX,
  CarFront,
  Clock,
  FileCheck2,
  Check,
  KeyRound,
  Mailbox,
  MapPinned,
  MousePointerClick,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Star,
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
import { averageRating, BEWERTUNGEN_PRUEFHINWEIS, reviews } from "@/lib/reviews";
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
    question: `Was ist im Preis von ${kurz(P.zulassung)} enthalten?`,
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

/**
 * Gründe am Ende der Seite (Mehmet, Gruppe 21.12.2026). Jede Aussage ist auf der Website belegt:
 * Erstattung lib/payment.ts (ohne Zahlungs- und Servicegebühren), 24/7 nur für Auftrag, Upload und
 * Nachrichten (app/kfz-zulassung-24-7), Prüfung vor Einreichung (lib/homepage.ts), Festpreis config/preise.json.
 * Bewertungen aus lib/reviews.ts, mit Prüfhinweis (§ 5b Abs. 3 UWG). Keine Bewertungs-Auszeichnung
 * (JSON-LD): Google zeigt eigene Bewertungen eines Unternehmens ohnehin nicht als Sterne an.
 */
const gruende = [
  ...(STRIPE_ENABLED
    ? [{ title: "Geld zurück, wenn es nicht klappt", text: "Ohne Abzug von Service- oder Zahlungsgebühren.", Symbol: ShieldCheck }]
    : []),
  {
    title: "Rund um die Uhr beauftragen",
    text: "Auftrag, Unterlagen und WhatsApp Nachricht jederzeit, auch abends und am Wochenende.",
    Symbol: Clock,
  },
  {
    title: "Persönlich geprüft",
    text: "Wir prüfen deine Unterlagen vor der Einreichung. Fehlt etwas, melden wir uns.",
    Symbol: FileCheck2,
  },
  {
    title: "Festpreis ohne Überraschungen",
    text: `${kurz(P.zulassung)} inkl. amtlicher Gebühren und Versand. Du weißt vorher, was es kostet.`,
    Symbol: BadgeEuro,
  },
];

const wertung = averageRating();
const wertungText = wertung ? wertung.value.toLocaleString("de-DE", { minimumFractionDigits: 1 }) : "";

/** Sterne einer einzelnen Bewertung, in Markenblau */
function Sterne({ anzahl, gross = false }: { anzahl: number; gross?: boolean }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`${anzahl} von 5 Sternen`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${gross ? "h-5 w-5" : "h-4 w-4"} ${n <= anzahl ? "fill-brand-600 text-brand-600" : "fill-ink-200 text-ink-200"}`}
          aria-hidden
        />
      ))}
    </span>
  );
}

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
          <div className={`${s.anheben} lg:col-start-1 lg:row-start-1`}>
            <h1 id="titel" className={`sp-h1 ${s.titel}`}>
              Dein Auto online anmelden. <span className="sp-unterstrich">Ohne Behördentermin.</span>
            </h1>
            <p className="sp-lead mt-5 max-w-[30em] lg:max-w-[26em]">
              Du schickst uns deine Unterlagen, wir erledigen den Rest bei der Zulassungsstelle. Deine Papiere kommen
              per Post.
            </p>
            {wertung && (
              <a href="#bewertungen" className="mt-4 inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-semibold text-navy hover:underline">
                <Star className="h-5 w-5 fill-brand-600 text-brand-600" aria-hidden />
                {wertungText} von 5
                <span className="font-normal text-ink-500">aus {wertung.count} Kundenbewertungen</span>
              </a>
            )}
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
            <div className={`${s.anheben} lg:col-start-3 lg:row-start-1`} style={v(150)}>
              <TrackView event="price_box_view" props={{ position: "ads_auto_anmelden" }} className={`${s.glas} ${s.schweben} block p-6 sm:p-8`}>
                <section aria-labelledby="angebot-titel">
                  <h2 id="angebot-titel" className="text-lg font-semibold text-navy">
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
                    <p className="mt-4 flex items-start gap-2.5 text-[0.8125rem] leading-snug text-ink-600">
                      <ShieldCheck className="mt-px h-5 w-5 shrink-0 text-mint-700" strokeWidth={2} aria-hidden />
                      <strong className="font-semibold text-navy">Klappt die Zulassung nicht, bekommst du dein Geld zurück.</strong>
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

      {/* ── So einfach geht's ── */}
      <section className={`${s.flaeche} py-10 sm:py-14 lg:py-20`} aria-labelledby="ablauf-titel">
        <div className="container-page">
          <h2 id="ablauf-titel" className={h2}>
            So einfach geht&apos;s
          </h2>
          <ol className="mt-6 grid gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3">
            {schritte.map((st, i) => (
              <li key={st.title} className={`${s.ton} ${s.auftauchen} relative flex items-start gap-4 p-5 sm:block sm:p-6`} style={v(100 * i)}>
                <div className="flex shrink-0 items-center justify-between">
                  <span className={s.tonZahl} aria-hidden>
                    {i + 1}
                  </span>
                  <st.Symbol className="hidden h-7 w-7 text-brand-600/70 sm:block" strokeWidth={1.8} aria-hidden />
                </div>
                <div>
                  <strong className="block font-semibold text-navy sm:mt-5 sm:text-lg">{st.title}</strong>
                  <span className="mt-1 block text-[0.9375rem] leading-relaxed text-ink-500 sm:text-base">{st.text}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Warum wir: gleich nach dem Ablauf, damit Unsichere früh Gründe und Stimmen sehen ── */}
      <section className="bg-white py-10 sm:py-14 lg:py-20" aria-labelledby="warum-titel">
        <div className="container-page">
          <h2 id="warum-titel" className={h2}>
            Warum <span className="whitespace-nowrap">KFZ-Zulassungsprofis?</span>
          </h2>
          <ul className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {gruende.map((g, i) => (
              <li
                key={g.title}
                className={`${s.ton} ${s.auftauchen} flex items-start gap-4 p-5 sm:flex-col sm:gap-0 sm:p-6`}
                style={v(80 * i)}
              >
                <span className={`${s.tonSymbol} shrink-0`} aria-hidden>
                  <g.Symbol className="h-6 w-6" strokeWidth={2} />
                </span>
                <span>
                  <strong className="block font-semibold leading-snug text-navy sm:mt-5 sm:text-lg">{g.title}</strong>
                  <span className="mt-1 block text-[0.9375rem] leading-relaxed text-ink-500">{g.text}</span>
                </span>
              </li>
            ))}
          </ul>

          {wertung && (
            <div id="bewertungen" className="mt-12 scroll-mt-24 sm:mt-16">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h3 className="font-display text-2xl font-bold tracking-[-0.015em] text-navy sm:text-[1.75rem]">
                  Das sagen unsere Kunden
                </h3>
                <p className="flex items-center gap-2 font-semibold text-navy">
                  <Sterne anzahl={Math.round(wertung.value)} gross />
                  {wertungText} von 5
                  <span className="font-normal text-ink-500">({wertung.count} Bewertungen)</span>
                </p>
              </div>
              {/* Am Handy zum Wischen, ab Desktop alle fünf nebeneinander */}
              <ul className="-mx-4 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
                {reviews.map((b) => (
                  <li key={b.author} className={`${s.glas} flex w-[82%] shrink-0 snap-start flex-col p-5 sm:w-[46%] lg:w-auto`}>
                    <Sterne anzahl={b.rating} />
                    <blockquote className="mt-3 flex-1 text-[0.9375rem] leading-relaxed text-ink-700">„{b.text}“</blockquote>
                    <p className="mt-4 font-semibold text-navy">{b.author}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 max-w-[60em] text-[0.8125rem] leading-snug text-ink-500">{BEWERTUNGEN_PRUEFHINWEIS}</p>
            </div>
          )}
        </div>
      </section>

      {/* ── Leistungen, alle zum selben Preis ── */}
      <section className={`${s.flaeche} py-10 sm:py-14 lg:py-20`} aria-labelledby="leistungen-titel">
        <div className="container-page">
          <h2 id="leistungen-titel" className={h2}>
            Was möchtest du anmelden?
          </h2>
          <ul className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {angebote.map((a, i) => (
              <li key={a.slug} className={s.auftauchen} style={v(80 * i)}>
                <TrackedLink
                  href={a.href}
                  event="service_selected"
                  props={{ position: "ads_auto_anmelden", service: a.slug }}
                  className={`${s.ton} group flex h-full items-center gap-4 p-4 sm:flex-col sm:items-stretch sm:gap-0 sm:p-6`}
                >
                  {/* Am Handy eine kompakte Zeile: Symbol, Leistung, Preis */}
                  <span className={`${s.tonSymbol} shrink-0`} aria-hidden>
                    <a.Symbol className="h-6 w-6" strokeWidth={2} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col sm:flex-none">
                    <strong className="font-semibold leading-snug text-navy sm:mt-5 sm:text-lg">{a.label}</strong>
                    <span className="mt-0.5 text-sm leading-snug text-ink-500 sm:mt-1">{a.text}</span>
                  </span>
                  <span className="flex shrink-0 items-end justify-between sm:mt-auto sm:pt-6">
                    <span className="flex flex-col items-end sm:flex-row sm:items-baseline sm:gap-2">
                      <Streichpreis betrag={a.streichpreis} className="text-xs sm:text-sm" />
                      <span className="font-display text-xl font-bold text-navy sm:text-2xl">{a.preis}</span>
                    </span>
                    <span className="hidden h-10 w-10 sm:inline-flex items-center justify-center rounded-full bg-brand-600 text-white shadow-[0_8px_18px_-8px_rgb(0_88_248/0.8)] transition-transform group-hover:translate-x-1">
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

      {/* ── Unterlagen und Fragen ── */}
      <section className="bg-white py-10 sm:py-14 lg:py-20">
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

      {/* ── Abschluss (direkt unter den Fragen, gleiche weiße Fläche) ── */}
      <section className="bg-white pb-10 sm:pb-14 lg:pb-20">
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
