"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { analyticsProvider, CONSENT_KEY, gadsId } from "@/lib/analytics";
import { seitenaufruf } from "@/lib/eigeneAnalyse";
import { META_PIXEL_ID, kontaktArt, metaBasisCode, metaEreignis } from "@/lib/metaPixel";

/** Banner nur, wenn ein Werbe-Dienst eingerichtet ist (Google Ads oder Meta-Pixel). */
const werbeMessung = Boolean(gadsId || META_PIXEL_ID);

/** Seiten mit Formular: kein Fenster über den Feldern. Ohne Antwort wird nichts an Werbedienste gemeldet. */
const OHNE_FENSTER = /^\/(auftrag|unterlagen|widerruf|gewerbe)(\/|$)/;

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

  useEffect(() => {
    if (!werbeMessung) return;
    try {
      const v = window.localStorage.getItem(CONSENT_KEY);
      setConsent(v === "granted" || v === "denied" ? v : null);
    } catch {
      setConsent("denied");
    }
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
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // ohne Speicher gilt die Entscheidung nur für diesen Seitenaufruf
    }
    setConsent(value);
  };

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
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', ${JSON.stringify(gadsId)}, { 'anonymize_ip': true });`}
          </Script>
        </>
      )}

      {META_PIXEL_ID && consent === "granted" && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {metaBasisCode(META_PIXEL_ID)}
        </Script>
      )}

      {werbeMessung && consent === null && !OHNE_FENSTER.test(pathname) && (
        <div
          role="dialog"
          aria-labelledby="consent-title"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-2xl border border-ink-200 bg-white p-4 sm:bottom-5 sm:p-5"
        >
          <p id="consent-title" className="font-display text-base font-bold text-ink-900">
            Dürfen wir messen, ob unsere Werbung hilft?
          </p>
          <p className="mt-1.5 text-[13px] leading-snug text-ink-600 sm:mt-2 sm:text-sm sm:leading-relaxed">
            Mit deiner Einwilligung {werbeDienste()} Cookies. Sie erfassen, ob du über eine Anzeige zu uns
            gekommen bist und uns danach kontaktiert oder bestellt hast. Dabei werden Daten auch in die USA
            übertragen. Ohne Einwilligung funktioniert die Website genauso. Du kannst deine Entscheidung jederzeit in
            der{" "}
            <Link href="/datenschutz/" className="font-semibold text-brand-700 underline">
              Datenschutzerklärung
            </Link>{" "}
            ändern.
          </p>
          <div className="mt-3 flex gap-2 sm:mt-4">
            <button
              type="button"
              onClick={() => decide("denied")}
              className="flex-1 cursor-pointer rounded-xl border-2 border-ink-300 px-4 py-2.5 font-display text-sm font-semibold text-ink-800 hover:bg-ink-50"
            >
              Ablehnen
            </button>
            <button
              type="button"
              onClick={() => decide("granted")}
              className="flex-1 cursor-pointer rounded-xl border-2 border-ink-300 px-4 py-2.5 font-display text-sm font-semibold text-ink-800 hover:bg-ink-50"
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
