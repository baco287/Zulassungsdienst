"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { analyticsProvider, CONSENT_KEY, gadsId } from "@/lib/analytics";
import { seitenaufruf } from "@/lib/eigeneAnalyse";
import { adsOffeneMelden, gadsStartCode, klickErfassen } from "@/lib/googleAds";
import {
  DANKE_EVENT,
  EINWILLIGUNG_EVENT,
  META_PIXEL_ID,
  einwilligungSetzen,
  einwilligungStand,
  kontaktArt,
  metaBasisCode,
  metaEreignis,
  offeneMelden,
} from "@/lib/metaPixel";

/** Banner nur, wenn ein Werbe-Dienst eingerichtet ist (Google Ads oder Meta-Pixel). */
const werbeMessung = Boolean(gadsId || META_PIXEL_ID);

/** Seiten mit Formular: kein Fenster über den Feldern. Ohne Antwort wird nichts an Werbedienste gemeldet. */
const OHNE_FENSTER = /^\/(auftrag|unterlagen|widerruf|gewerbe|auto-anmelden)(\/|$)/;

/**
 * Ausnahme /auftrag/ und /auto-anmelden/: Dort landen die Meta- und Google-Anzeigen. Statt des großen Fensters eine schmale
 * Leiste am unteren Rand, die Seite bekommt unten so viel Platz, dass nichts dauerhaft verdeckt ist.
 */
const SCHMALE_LEISTE = /^\/(auftrag|auto-anmelden)\/?$/;

/**
 * Kam der Besucher mit diesem Seitenaufruf über eine Google-Anzeige? Dann bekommt er auf jeder Seite die schmale
 * Leiste: Das große Fenster verdeckt am Handy Preis und Bestellknopf der Zielseite. Gelesen wird nur die Adresse,
 * gespeichert wird nichts.
 */
function ueberGoogleAnzeige(): boolean {
  try {
    const qs = new URLSearchParams(window.location.search);
    return ["gclid", "gbraid", "wbraid"].some((k) => qs.has(k)) || (qs.get("utm_source") === "google" && qs.get("utm_medium") === "cpc");
  } catch {
    return false;
  }
}

const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? "";
const plausibleSrc = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC ?? "https://plausible.io/js/script.js";
const matomoUrl = process.env.NEXT_PUBLIC_MATOMO_URL ?? "";
const matomoSiteId = process.env.NEXT_PUBLIC_MATOMO_SITE_ID ?? "";

/**
 * Lädt die konfigurierte cookielose Webanalyse und – nur nach Einwilligung –
 * Google Ads und das Meta-Pixel. Ohne Umgebungsvariablen rendert die Komponente nichts.
 */
export default function Analytics() {
  const [consent, setConsent] = useState<"granted" | "denied" | null>(null);
  const [danke, setDanke] = useState(false);
  const [anzeige, setAnzeige] = useState(false);

  useEffect(() => {
    if (!werbeMessung) return;
    setConsent(einwilligungStand());
    setAnzeige(ueberGoogleAnzeige());
    // Klick-Kennung der Anzeige aus der Adresse lesen; gespeichert wird sie erst nach „Einverstanden“ (lib/googleAds.ts).
    klickErfassen();
    const neu = (e: Event) => setConsent((e as CustomEvent<"granted" | "denied">).detail);
    const dankeAnsicht = (e: Event) => setDanke(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener(EINWILLIGUNG_EVENT, neu);
    window.addEventListener(DANKE_EVENT, dankeAnsicht);
    return () => {
      window.removeEventListener(EINWILLIGUNG_EVENT, neu);
      window.removeEventListener(DANKE_EVENT, dankeAnsicht);
    };
  }, []);

  // Matomo zählt clientseitige Seitenwechsel nicht selbst. Nur der Pfad wird
  // gemeldet – Query-Parameter (z. B. Referenznummern) bleiben außen vor.
  // Automatisches Link-Tracking ist bewusst aus: WhatsApp-Links enthalten
  // vorbefüllte Nachrichten mit Kontaktdaten.
  const pathname = usePathname();

  // Eigene Webanalyse (lib/eigeneAnalyse.ts): Seitenaufruf je Pfad; beim Wechsel
  // meldet die Aufräumfunktion Verweildauer und Scrolltiefe der bisherigen Seite.
  useEffect(() => seitenaufruf(), [pathname]);

  // Meta-Pixel: Der Basiscode meldet den ersten Seitenaufruf selbst, danach jeder Wechsel.
  const ersteMetaSeite = useRef(true);
  useEffect(() => {
    if (consent !== "granted" || !META_PIXEL_ID) return;
    if (ersteMetaSeite.current) {
      ersteMetaSeite.current = false;
      return;
    }
    metaEreignis("PageView");
  }, [pathname, consent]);

  // Meta-Pixel: Tipp auf WhatsApp- oder Telefon-Link (alle Links der Seite, auch im Text).
  useEffect(() => {
    if (consent !== "granted" || !META_PIXEL_ID) return;
    const klick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const art = a ? kontaktArt(a.getAttribute("href") ?? "") : "";
      if (art) metaEreignis("Contact", { content_name: art });
    };
    document.addEventListener("click", klick, true);
    return () => document.removeEventListener("click", klick, true);
  }, [consent]);

  const firstView = useRef(true);
  useEffect(() => {
    if (analyticsProvider !== "matomo") return;
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    window._paq?.push(["setCustomUrl", window.location.origin + pathname]);
    window._paq?.push(["trackPageView"]);
  }, [pathname]);

  const decide = (value: "granted" | "denied") => {
    einwilligungSetzen(value);
    setConsent(value);
    // Vor der Antwort abgeschickte Bestellung/Zahlung jetzt melden (wartet auf den Basiscode).
    if (value === "granted") {
      offeneMelden();
      adsOffeneMelden();
    }
  };

  // Danke-Ansicht nach dem Absenden und /auftrag/bezahlt/, sobald bezahlt ist (dankeSeite in lib/metaPixel.ts). Bei offener
  // Zahlung fragt /auftrag/bezahlt/ nicht: Das Fenster läge sonst über dem Knopf „Jetzt sicher bezahlen“.
  const dankeFrage = danke;
  const fenster = werbeMessung && consent === null;
  const leiste = fenster && !dankeFrage && (SCHMALE_LEISTE.test(pathname) || (anzeige && !OHNE_FENSTER.test(pathname)));
  const grossesFenster = fenster && !leiste && (dankeFrage || !OHNE_FENSTER.test(pathname));

  // Platz unter der schmalen Leiste, damit das Ende der Seite erreichbar bleibt. --unten-frei hebt am Handy die
  // feste „Weiter“-Leiste des Auftragsformulars über die Einwilligungsleiste, sonst läge sie darunter.
  const leisteRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = leisteRef.current;
    if (!leiste || !el) return;
    const vorher = document.body.style.paddingBottom;
    const anpassen = () => {
      document.body.style.paddingBottom = `${el.offsetHeight}px`;
      document.documentElement.style.setProperty("--unten-frei", `${el.offsetHeight}px`);
    };
    anpassen();
    const ro = new ResizeObserver(anpassen);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.body.style.paddingBottom = vorher;
      document.documentElement.style.removeProperty("--unten-frei");
    };
  }, [leiste]);

  return (
    <>
      {analyticsProvider === "plausible" && plausibleDomain && (
        <>
          <Script defer data-domain={plausibleDomain} src={plausibleSrc} strategy="afterInteractive" />
          <Script id="plausible-queue" strategy="afterInteractive">
            {`window.plausible = window.plausible || function() { (window.plausible.q = window.plausible.q || []).push(arguments) }`}
          </Script>
        </>
      )}
      {analyticsProvider === "matomo" && matomoUrl && matomoSiteId && (
        <Script id="matomo" strategy="afterInteractive">
          {`var _paq = window._paq = window._paq || [];
_paq.push(['disableCookies']);
_paq.push(['setCustomUrl', location.origin + location.pathname]);
_paq.push(['trackPageView']);
(function() {
  var u=${JSON.stringify(matomoUrl)};
  _paq.push(['setTrackerUrl', u+'matomo.php']);
  _paq.push(['setSiteId', ${JSON.stringify(matomoSiteId)}]);
  var d=document, g=d.createElement('script'), s=d.getElementsByTagName('script')[0];
  g.async=true; g.src=u+'matomo.js'; s.parentNode.insertBefore(g,s);
})();`}
        </Script>
      )}

      {gadsId && consent === "granted" && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gadsId}`} strategy="afterInteractive" />
          <Script id="gads" strategy="afterInteractive">
            {gadsStartCode(gadsId)}
          </Script>
        </>
      )}

      {META_PIXEL_ID && consent === "granted" && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {metaBasisCode(META_PIXEL_ID)}
        </Script>
      )}

      {leiste && (
        <div
          ref={leisteRef}
          role="dialog"
          aria-labelledby="consent-leiste"
          className="fixed inset-x-0 bottom-0 z-[60] border-t border-ink-200 bg-white/95 px-3 py-2 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur sm:py-2.5"
        >
          <div className="mx-auto flex max-w-4xl flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
            <p id="consent-leiste" className="text-[12px] leading-snug text-ink-700 sm:flex-1 sm:text-[13px]">
              <span className="font-semibold text-ink-900">Dürfen wir messen, ob unsere Werbung hilft?</span> Dafür{" "}
              {werbeDienste()} Cookies, Daten gehen auch in die USA. Jederzeit änderbar in der{" "}
              <Link href="/datenschutz/" className="-my-1.5 inline-block py-1.5 font-semibold text-brand-700 underline">
                Datenschutzerklärung
              </Link>
              .
            </p>
            <div className="flex gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={() => decide("denied")}
                className="btn-band flex-1 cursor-pointer rounded-lg border-2 border-ink-300 px-3 py-1 font-display text-[13px] font-semibold text-ink-800 hover:bg-ink-50 sm:flex-none sm:px-4"
              >
                Ablehnen
              </button>
              <button
                type="button"
                onClick={() => decide("granted")}
                className="btn-band flex-1 cursor-pointer rounded-lg border-2 border-ink-300 px-3 py-1 font-display text-[13px] font-semibold text-ink-800 hover:bg-ink-50 sm:flex-none sm:px-4"
              >
                Einverstanden
              </button>
            </div>
          </div>
        </div>
      )}

      {grossesFenster && (
        <div
          role="dialog"
          aria-labelledby="consent-title"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-2xl border border-ink-200 bg-white p-4 sm:bottom-5 sm:p-5"
        >
          <p id="consent-title" className="font-display text-base font-bold text-ink-900">
            {dankeFrage ? "Danke für deine Bestellung! Eine kurze Frage noch:" : "Dürfen wir messen, ob unsere Werbung hilft?"}
          </p>
          {dankeFrage && (
            <p className="mt-1 font-display text-sm font-semibold text-ink-800">Dürfen wir messen, ob unsere Werbung hilft?</p>
          )}
          <p className="mt-1.5 text-[13px] leading-snug text-ink-600 sm:mt-2 sm:text-sm sm:leading-relaxed">
            Mit deiner Einwilligung {werbeDienste()} Cookies. Sie erfassen, ob du über eine Anzeige zu uns
            gekommen bist und uns danach kontaktiert oder bestellt hast. Dabei werden Daten auch in die USA
            übertragen. Ohne Einwilligung funktioniert die Website genauso. Du kannst deine Entscheidung jederzeit in
            der{" "}
            <Link href="/datenschutz/" className="-my-1.5 inline-block py-1.5 font-semibold text-brand-700 underline">
              Datenschutzerklärung
            </Link>{" "}
            ändern.
          </p>
          <div className="mt-3 flex gap-2 sm:mt-4">
            <button
              type="button"
              onClick={() => decide("denied")}
              className="btn-band flex-1 cursor-pointer rounded-xl border-2 border-ink-300 px-4 py-2.5 font-display text-sm font-semibold text-ink-800 hover:bg-ink-50"
            >
              Ablehnen
            </button>
            <button
              type="button"
              onClick={() => decide("granted")}
              className="btn-band flex-1 cursor-pointer rounded-xl border-2 border-ink-300 px-4 py-2.5 font-display text-sm font-semibold text-ink-800 hover:bg-ink-50"
            >
              Einverstanden
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** „setzt Meta (Facebook, Instagram)“ oder „setzen Meta (…) und Google“ – je nachdem, was eingerichtet ist. */
function werbeDienste(): string {
  const d = [META_PIXEL_ID ? "Meta (Facebook, Instagram)" : "", gadsId ? "Google" : ""].filter(Boolean);
  return `${d.length > 1 ? "setzen" : "setzt"} ${d.join(" und ")}`;
}

/** Button für die Datenschutzseite: Einwilligung zurücksetzen. */
export function ConsentReset() {
  if (!werbeMessung) return null;
  return (
    <button
      type="button"
      onClick={() => {
        try {
          window.localStorage.removeItem(CONSENT_KEY);
        } catch {
          /* nichts */
        }
        window.location.reload();
      }}
      className="cursor-pointer rounded-lg border border-ink-300 px-3 py-1.5 text-sm font-semibold text-ink-800 hover:bg-ink-50"
    >
      Einwilligung für Werbe-Messung ändern
    </button>
  );
}
