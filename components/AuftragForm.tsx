"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, Copy, Mail } from "lucide-react";
import { getService, sortedServices } from "@/lib/services";
import { calculateOrderPrice, centsToEuro, leistungsPreis, P } from "@/lib/pricing";
import { site, whatsAppLink } from "@/lib/site";
import { buildMessage, mailtoLink, submitOrder, UPLOAD_LIMITS, type SubmitResult } from "@/lib/order";
import { codeFehler, codeFeldName, codeFelder, codesPflicht, type CodeArt, type CodeEingabe, type CodeWerte } from "@/lib/codes";
import type { OrderRequest } from "@/lib/types";
import { track } from "@/lib/analytics";
import { leseUebergabe, schreibeUebergabe, uebergabeZeile, type Uebergabe } from "@/lib/kennzeichen/merkliste";
import {
  LEERE_AUSWAHL,
  leseBestellung,
  leseEntwurf,
  neueKennung,
  schreibeBestellung,
  schreibeEntwurf,
  type Auswahl,
  type LetzteBestellung,
} from "@/lib/auftragSpeicher";
import { onlineZahlungAktiv } from "@/lib/payment";
import { zahlungSeite } from "@/lib/zahlungsstand";
import { metaEreignis, zahlungMerken } from "@/lib/metaPixel";
import AuftragErfolg from "./auftrag/AuftragErfolg";
import Bestelluebersicht from "./auftrag/Bestelluebersicht";
import { zeigeElement } from "./auftrag/Felder";
import SchrittBestellung, { type BestellFehler } from "./auftrag/SchrittBestellung";
import SchrittDetails from "./auftrag/SchrittDetails";
import SchrittLeistung from "./auftrag/SchrittLeistung";
import WhatsAppIcon from "./WhatsAppIcon";

/**
 * Auftragsformular in drei Schritten: Leistung → Details → Bestellen.
 *
 * Aufbau nach den Abbrüchen im alten Formular (vier Schritte, 29 von 312 kamen bis zum letzten):
 *   1. Ein Tipp auf die Leistung führt direkt weiter; alle sechs Preise sind am Handy sofort zu sehen.
 *   2. Voraussetzungen, Unterlagen und Zusätze passend zur Leistung. Nichts Kostenpflichtiges vorausgewählt.
 *   3. Name, Telefon und E-Mail genügen. Leistung und Gesamtpreis stehen direkt über dem Bestellknopf.
 * Unterlagen kommen erst nach der Bestellung (/unterlagen/?ref=…): Der Upload mitten im Formular war
 * eine der größten Abbruchstellen und ließ den Versand am Handy scheitern.
 *
 * Die Bestellung wird immer zuerst an unser Postfach zugestellt (api/auftrag.php), dann folgt die
 * Zahlung bei Stripe. Preise stammen ausschließlich aus config/preise.json; den Betrag rechnet der
 * Server selbst und lehnt ab, wenn er nicht zum angezeigten passt.
 *
 * Auswahl und Zusätze gehen als Klartextzeilen mit der Anmerkung ans Team.
 */

const LEER: OrderRequest = {
  serviceSlug: "",
  audience: "privat",
  name: "",
  email: "",
  phone: "",
  zip: "",
  city: "",
  vehicle: "",
  message: "",
  consent: false,
};

const SCHRITTE = ["Leistung", "Details", "Bestellen"] as const;
const LETZTER = SCHRITTE.length - 1;

/**
 * Schrittnummern für die Auswertung. Der letzte Schritt bleibt die 4 wie im früheren Formular mit
 * vier Schritten, damit „bis zum letzten Schritt gekommen“ über die Umstellung hinweg vergleichbar
 * bleibt (KZP_LETZTER_SCHRITT in public/api/analytics-lib.php). Schritt 3 gibt es nicht mehr.
 */
const ANALYSE_SCHRITT = [1, 2, 4] as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const leistungsNamen: Record<string, string> = Object.fromEntries(sortedServices.map((s) => [s.slug, s.shortName ?? s.name]));

/** Schritt, in dem ein Feld steht – für Fehler, die erst der Server meldet. */
const CODE_ARTEN: CodeArt[] = ["vorne", "hinten", "schein", "brief", "fin"];
const FELD_SCHRITT: Record<string, number> = {
  service: 0,
  serviceSlug: 0,
  ...Object.fromEntries(CODE_ARTEN.map((art) => [codeFeldName(art), 1])),
};
/** Reihenfolge der Felder im Formular; das erste fehlerhafte bekommt den Fokus. */
const FELDER: (keyof BestellFehler)[] = [
  ...CODE_ARTEN.map(codeFeldName),
  "name",
  "phone",
  "contact",
  "email",
  "firma",
  "zip",
  "city",
  "consent",
  "sofortbeginn",
];
const FELD_ID: Partial<Record<keyof BestellFehler, string>> = { contact: "phone" };

/** Felder für Codes und Fahrgestellnummer, die bei dieser Auswahl gelten (bei „nur hinten ein Schild“ ohne Siegel vorne). */
function geltendeCodeFelder(v: OrderRequest, a: Auswahl) {
  const pflicht = codesPflicht(v.serviceSlug);
  if (pflicht && a.ohneCodes) return [];
  return (codeFelder(v.serviceSlug) ?? []).filter((f) => !(pflicht && a.einSchild && f.art === "vorne"));
}

function pruefeDetails(v: OrderRequest, a: Auswahl, codes: CodeWerte): BestellFehler {
  const pflicht = codesPflicht(v.serviceSlug);
  const e: BestellFehler = {};
  let bytes = 0;
  let mitFoto: CodeArt | null = null;
  for (const feld of geltendeCodeFelder(v, a)) {
    const meldung = codeFehler(feld, codes[feld.art], pflicht);
    if (meldung) e[codeFeldName(feld.art)] = meldung;
    const datei = codes[feld.art]?.datei;
    if (datei) {
      bytes += datei.size;
      mitFoto ??= feld.art;
    }
  }
  if (mitFoto && bytes > UPLOAD_LIMITS.maxTotalBytes) {
    e[codeFeldName(mitFoto)] = "Die Fotos sind zusammen größer als 25 MB. Bitte tippen Sie einzelne Codes ein, statt sie zu fotografieren.";
  }
  return e;
}

function pruefeBestellung(v: OrderRequest, a: Auswahl, online: boolean, sofortbeginn: boolean): BestellFehler {
  const e: BestellFehler = {};
  if (v.name.trim().length < 3) e.name = "Bitte geben Sie Ihren Vor- und Nachnamen an.";
  // Telefon ist Pflicht (Vorgabe des Betreibers, 24.11.2026).
  if (v.phone.replace(/\D/g, "").length < 6) {
    e.phone =
      v.phone.trim() === ""
        ? "Bitte geben Sie eine Telefonnummer an, unter der wir Sie erreichen."
        : "Diese Telefonnummer ist zu kurz. Beispiel: 0151 23456789";
  }
  // Wer online bestellt, muss eine Bestätigung bekommen können (§ 312i Abs. 1 Nr. 3 BGB).
  if (v.email.trim() === "") {
    if (online) e.email = "Bitte geben Sie Ihre E-Mail-Adresse an. Dorthin schicken wir die Bestellbestätigung.";
  } else if (!EMAIL.test(v.email.trim())) {
    e.email = "Diese E-Mail-Adresse sieht nicht gültig aus. Beispiel: name@beispiel.de";
  }
  if (v.audience === "gewerblich" && a.firma.trim().length < 2) e.firma = "Bitte geben Sie den Namen Ihrer Firma an.";
  if (v.zip.trim() !== "" && !/^\d{5}$/.test(v.zip.trim())) {
    e.zip = "Eine Postleitzahl hat fünf Ziffern. Sie können das Feld auch leer lassen.";
  }
  if (!v.consent) e.consent = "Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.";
  if (online && !sofortbeginn) e.sofortbeginn = "Bitte bestätigen Sie, dass wir sofort mit der Bearbeitung beginnen sollen.";
  return e;
}

/** Hängt die Auswahl aus Schritt 2 als Klartext an die Anmerkung an – so kommt sie beim Team an. */
function mitAuswahl(v: OrderRequest, a: Auswahl, wunsch: Uebergabe | null): OrderRequest {
  const cfg = leistungsPreis(v.serviceSlug);
  const zeilen: string[] = [];
  if (v.audience === "gewerblich" && a.firma.trim()) zeilen.push(`Firma: ${a.firma.trim()}`);
  if (cfg?.schilderMoeglich) {
    zeilen.push(a.schilder ? `Kennzeichenschilder: mitbestellen (${P.kennzeichen})` : "Kennzeichenschilder: nicht mitbestellen");
  }
  if (cfg?.wunschkennzeichenMoeglich) {
    const angabe = a.kennzeichenText.trim();
    if (a.kennzeichen === "service") {
      zeilen.push(`Wunschkennzeichen-Service: ja (${P.wunschkennzeichen})${angabe ? `, Wunsch: ${angabe}` : ""}`);
    }
    if (a.kennzeichen === "reserviert") zeilen.push(`Kennzeichen: vom Kunden bereits reserviert${angabe ? `: ${angabe}` : ""}`);
    if (wunsch) zeilen.push(uebergabeZeile(wunsch));
  }
  return zeilen.length === 0 ? v : { ...v, message: [v.message.trim(), ...zeilen].filter(Boolean).join("\n") };
}

export default function AuftragForm({ children }: { children?: ReactNode }) {
  const [schritt, setStep] = useState(0);
  const [values, setValues] = useState<OrderRequest>(LEER);
  const [auswahl, setAuswahl] = useState<Auswahl>(LEERE_AUSWAHL);
  const [sofortbeginn, setSofortbeginn] = useState(false);
  /** Gewähltes Kennzeichen aus dem Kennzeichenassistenten. */
  const [wunsch, setWunsch] = useState<Uebergabe | null>(null);
  const [fehler, setFehler] = useState<BestellFehler>({});
  /** Sicherheitscodes und Fahrgestellnummer: nur hier im Arbeitsspeicher, nie im Entwurf (sessionStorage). */
  const [codes, setCodes] = useState<CodeWerte>({});
  /** Codefelder, deren Foto gerade noch eingelesen wird. */
  const codesLesen = useRef(new Set<CodeArt>());
  const [sendet, setSendet] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [zahlungMoeglich, setZahlungMoeglich] = useState(false);
  const [kopiert, setKopiert] = useState(false);
  /** Bestellung aus diesem Tab, deren Zahlung noch aussteht (z. B. über „Zurück“ von Stripe gekommen). */
  const [offen, setOffen] = useState<LetzteBestellung | null>(null);
  /** true, sobald ein gespeicherter Entwurf gelesen wurde – vorher nichts überschreiben. */
  const [geladen, setGeladen] = useState(false);

  const rahmen = useRef<HTMLDivElement>(null);
  const schrittGewechselt = useRef(false);
  const startedAt = useRef(0);
  const vorgang = useRef<{ id: string; inhalt: string } | undefined>(undefined);
  // Auswertung: Beginn, Schritt und Abschluss anonym zählen (lib/analytics.ts).
  const zaehlung = useRef({ begonnen: false, abgeschickt: false, abgebrochen: false, step: 0 });
  /** Kennung (id) des zuletzt angetippten Felds, für die Abbruch-Auswertung. Nie der Inhalt. */
  const letztesFeld = useRef("");

  const service = getService(values.serviceSlug);
  // Ohne gewählte Leistung gibt es nur Schritt 1 (z. B. Lesezeichen auf #schritt-3).
  const step = service ? schritt : 0;
  const cfg = leistungsPreis(values.serviceSlug);
  const price = useMemo(
    () =>
      calculateOrderPrice(
        {
          leistung: values.serviceSlug,
          schilder: auswahl.schilder ? "lieferung" : "behalten",
          wunschkennzeichen: auswahl.kennzeichen === "service",
        },
        leistungsNamen
      ),
    [values.serviceSlug, auswahl.schilder, auswahl.kennzeichen]
  );
  // Online bezahlt wird nur von Privatkunden mit Festpreis. Gewerbe zahlt auf Rechnung, und eine
  // Abmeldung ohne Sicherheitscodes geht online nicht – dafür nehmen wir kein Geld entgegen.
  const ohneCodes = codesPflicht(values.serviceSlug) && auswahl.ohneCodes;
  const online = zahlungMoeglich && price !== null && values.audience === "privat" && !ohneCodes;
  const sendValues = useMemo(() => mitAuswahl(values, auswahl, wunsch), [values, auswahl, wunsch]);
  const nachricht = useMemo(() => buildMessage(sendValues, result?.reference), [sendValues, result?.reference]);

  const begonnen = useCallback((slug?: string) => {
    if (zaehlung.current.begonnen) return;
    zaehlung.current.begonnen = true;
    track("order_start", { service: slug });
  }, []);

  useEffect(() => {
    zaehlung.current.step = step;
  }, [step]);

  // Abbruch: Die Seite wird wirklich verlassen. Bewusst nicht „visibilitychange“ – das feuert auch
  // beim Wechsel in eine andere App.
  useEffect(() => {
    startedAt.current = Date.now();
    const verlassen = () => {
      const z = zaehlung.current;
      if (z.begonnen && !z.abgeschickt && !z.abgebrochen) {
        z.abgebrochen = true;
        track("order_abandon", { step: ANALYSE_SCHRITT[z.step], ...(letztesFeld.current ? { fields: letztesFeld.current } : {}) });
      }
    };
    window.addEventListener("pagehide", verlassen);
    return () => window.removeEventListener("pagehide", verlassen);
  }, []);

  // Entwurf aus diesem Tab übernehmen; ?leistung=slug hat Vorrang und führt direkt zu Schritt 2.
  useEffect(() => {
    setZahlungMoeglich(onlineZahlungAktiv());
    const letzte = leseBestellung();
    if (letzte && !letzte.erledigt) setOffen(letzte);

    const entwurf = leseEntwurf();
    const slug = new URLSearchParams(window.location.search).get("leistung");
    const direkt = slug && getService(slug) ? slug : null;
    const leistung = direkt ?? entwurf?.values.serviceSlug ?? "";
    const gleiche = entwurf !== null && leistung === entwurf.values.serviceSlug;
    if (entwurf) setValues((v) => ({ ...v, ...entwurf.values, serviceSlug: leistung }));
    else if (direkt) setValues((v) => ({ ...v, serviceSlug: direkt }));
    if (gleiche) vorgang.current = entwurf.vorgang;

    // Kennzeichen aus dem Assistenten. Den kostenpflichtigen Service nur übernehmen, wenn er dort
    // ausdrücklich gewählt wurde und die Leistung ihn anbietet.
    const uebergabe = leseUebergabe();
    setWunsch(uebergabe);
    const a = gleiche ? entwurf.auswahl : LEERE_AUSWAHL;
    const mitService = uebergabe?.serviceGewaehlt && leistungsPreis(leistung)?.wunschkennzeichenMoeglich;
    setAuswahl(mitService ? { ...a, kennzeichen: "service" } : a);

    const start = leistung ? (gleiche ? Math.max(entwurf.step, direkt ? 1 : 0) : 1) : 0;
    const ziel = Math.min(Math.max(start, 0), LETZTER);
    setStep(ziel);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${ziel > 0 ? `#schritt-${ziel + 1}` : ""}`);
    if (direkt) {
      begonnen(direkt);
      track("service_selected", { service: direkt, position: "deeplink" });
    }
    setGeladen(true);
  }, [begonnen]);

  useEffect(() => {
    if (!geladen || result?.ok) return;
    const { consent: _einwilligung, ...rest } = values;
    void _einwilligung;
    const leer = !rest.serviceSlug && !rest.name && !rest.email && !rest.phone;
    schreibeEntwurf(leer ? null : { values: rest, auswahl, step, vorgang: vorgang.current });
  }, [geladen, values, auswahl, step, result?.ok]);

  // Die Zurück-Taste des Browsers führt einen Schritt zurück statt aus dem Formular hinaus.
  useEffect(() => {
    const zurueckTaste = () => {
      const n = Number(window.location.hash.match(/^#schritt-([23])$/)?.[1] ?? 1) - 1;
      schrittGewechselt.current = true;
      setFehler({});
      setStep(n);
    };
    window.addEventListener("popstate", zurueckTaste);
    return () => window.removeEventListener("popstate", zurueckTaste);
  }, []);

  // Nach jedem Schrittwechsel: Formularanfang ins Bild, Fokus auf die neue Überschrift (Screenreader).
  useEffect(() => {
    if (!schrittGewechselt.current) return;
    rahmen.current?.scrollIntoView({ block: "start", behavior: "instant" });
    rahmen.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [step, result?.ok]);

  function gehe(ziel: number) {
    schrittGewechselt.current = true;
    setFehler({});
    setStep(ziel);
    const url = `${window.location.pathname}${window.location.search}${ziel > 0 ? `#schritt-${ziel + 1}` : ""}`;
    window.history.pushState(null, "", url);
  }

  function setze<K extends keyof OrderRequest>(feld: K, wert: OrderRequest[K]) {
    setValues((v) => ({ ...v, [feld]: wert }));
    setFehler((e) => ({ ...e, [feld]: undefined, contact: undefined }));
  }

  function aendereAuswahl(teil: Partial<Auswahl>) {
    setAuswahl((a) => ({ ...a, ...teil }));
    setFehler((e) => ({
      ...e,
      firma: undefined,
      ...(teil.ohneCodes !== undefined || teil.einSchild !== undefined
        ? Object.fromEntries(CODE_ARTEN.map((art) => [codeFeldName(art), undefined]))
        : {}),
    }));
    // Die Entscheidung hier gilt: Sonst würde Neuladen den im Kennzeichenassistenten gewählten
    // kostenpflichtigen Service wieder anhaken.
    const an = teil.kennzeichen === "service";
    if (teil.kennzeichen && wunsch && wunsch.serviceGewaehlt !== an) {
      const neu = { ...wunsch, serviceGewaehlt: an };
      setWunsch(neu);
      schreibeUebergabe(neu);
    }
  }

  function waehleLeistung(slug: string) {
    begonnen(slug);
    track("service_selected", { service: slug, position: "formular" });
    if (slug !== values.serviceSlug) {
      // Zusätze gehören zur gewählten Leistung. Nur der im Assistenten gewählte Service bleibt.
      const mitService = wunsch?.serviceGewaehlt && leistungsPreis(slug)?.wunschkennzeichenMoeglich;
      setAuswahl((a) => ({ ...LEERE_AUSWAHL, firma: a.firma, kennzeichen: mitService ? "service" : "zuteilen" }));
      setCodes({});
      setValues((v) => ({ ...v, serviceSlug: slug }));
    }
    track("order_step", { step: ANALYSE_SCHRITT[1], service: slug });
    gehe(1);
  }

  /** Zeigt Fehler an und bringt das erste betroffene Feld mit Fokus ins Bild. */
  function zeigeFehler(e: BestellFehler) {
    setFehler(e);
    const erstes = FELDER.find((f) => e[f]);
    if (!erstes) return;
    // Nach dem Rendern: aufgeklappte Bereiche und Fehlermeldungen verschieben das Feld noch.
    requestAnimationFrame(() => {
      zeigeElement(document.getElementById(FELD_ID[erstes] ?? erstes));
    });
  }

  function absenden(e: FormEvent) {
    e.preventDefault();
    if (sendet) return;
    if (step === 0) {
      if (service) gehe(1);
      return;
    }
    if (step === 1) {
      const liest = CODE_ARTEN.find((art) => codesLesen.current.has(art));
      if (liest) {
        zeigeFehler({ [codeFeldName(liest)]: "Das Foto wird noch eingelesen. Einen Moment bitte, dann noch einmal auf „Weiter“." });
        return;
      }
      const f = pruefeDetails(values, auswahl, codes);
      if (Object.keys(f).length > 0) {
        track("order_step_error", { step: ANALYSE_SCHRITT[1], fields: Object.keys(f).join(","), service: values.serviceSlug });
        zeigeFehler(f);
        return;
      }
      track("order_step", { step: ANALYSE_SCHRITT[2], service: values.serviceSlug });
      gehe(2);
      return;
    }
    void bestellen();
  }

  async function bestellen() {
    track("order_submit_attempt", { step: ANALYSE_SCHRITT[LETZTER], service: values.serviceSlug });
    const f = { ...pruefeDetails(values, auswahl, codes), ...pruefeBestellung(values, auswahl, online, sofortbeginn) };
    if (Object.keys(f).length > 0) {
      track("order_error", { step: ANALYSE_SCHRITT[LETZTER], reason: "validierung", fields: Object.keys(f).join(",") });
      if (Object.keys(f).some((feld) => FELD_SCHRITT[feld] === 1)) gehe(1);
      zeigeFehler(f);
      return;
    }
    setFehler({});
    setSendet(true);

    // Dieselbe Bestellung noch einmal abgeschickt behält ihre Kennung, eine geänderte bekommt eine neue.
    // Von den Codes nur, ob etwas da ist – die Kennung samt Inhalt liegt im Entwurf (sessionStorage).
    const codeFelderJetzt = geltendeCodeFelder(values, auswahl);
    const codeStand = codeFelderJetzt.map((f) => [f.art, Boolean(codes[f.art]?.text.trim()), codes[f.art]?.datei?.size ?? 0]);
    const inhalt = JSON.stringify([sendValues, online, price?.totalCents, codeStand, auswahl.ohneCodes, auswahl.einSchild]);
    if (vorgang.current?.inhalt !== inhalt) vorgang.current = { id: neueKennung(), inhalt };

    const ergebnis = await submitOrder({
      kind: "auftrag",
      values: sendValues,
      files: [],
      startedAt: startedAt.current,
      vorgang: vorgang.current.id,
      codes: codeFelder(values.serviceSlug)
        ? {
            fuer: codesPflicht(values.serviceSlug) ? "abmeldung" : "zulassung",
            fehlen: ohneCodes,
            einSchild: codesPflicht(values.serviceSlug) && auswahl.einSchild,
            werte: Object.fromEntries(codeFelderJetzt.map((f) => [f.art, codes[f.art]]).filter(([, c]) => c)) as CodeWerte,
          }
        : undefined,
      zahlung:
        online && price
          ? {
              leistung: values.serviceSlug,
              schilder: auswahl.schilder,
              wunschkennzeichen: auswahl.kennzeichen === "service",
              sofortbeginn,
              anzeigeCent: price.totalCents,
            }
          : undefined,
    });
    // Bei der Weiterleitung bleibt der Knopf im Ladezustand, bis die Zahlungsseite offen ist.
    if (!ergebnis.checkoutUrl) setSendet(false);
    setResult(ergebnis);

    if (!ergebnis.ok) {
      track("order_error", {
        step: ANALYSE_SCHRITT[LETZTER],
        reason: ergebnis.reason ?? "server",
        fields: ergebnis.field ?? "",
        service: values.serviceSlug,
        ...ergebnis.diagnose,
      });
      if (ergebnis.field) {
        const ziel = FELD_SCHRITT[ergebnis.field];
        if (ziel !== undefined && ziel !== step) gehe(ziel);
        zeigeFehler({ [ergebnis.field]: ergebnis.error });
      }
      return;
    }

    schreibeEntwurf(null);
    schreibeUebergabe(null);
    schreibeBestellung({
      reference: ergebnis.reference ?? "",
      leistung: values.serviceSlug,
      zahlungslink: ergebnis.zahlungslink ?? "",
      erledigt: !online,
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      zeit: Date.now(),
    });
    schrittGewechselt.current = true;
    zaehlung.current.abgeschickt = true;
    track("order_submitted", { service: values.serviceSlug, method: "formular" });
    metaEreignis("Lead", { content_name: values.serviceSlug || "anfrage" }, ergebnis.reference);
    if (values.audience === "gewerblich") track("b2b_inquiry", { method: "formular", service: values.serviceSlug });
    if (ergebnis.checkoutUrl) {
      track("payment_redirect", { service: values.serviceSlug });
      if (online && price && ergebnis.reference) zahlungMerken(ergebnis.reference, price.totalCents / 100);
      window.location.assign(ergebnis.checkoutUrl);
    } else if (ergebnis.zahlungFehler) {
      track("order_error", { step: ANALYSE_SCHRITT[LETZTER], reason: "zahlung", service: values.serviceSlug });
    }
  }

  if (result?.ok && result.reference) {
    return (
      <div ref={rahmen} className="scroll-mt-24">
        <AuftragErfolg ergebnis={result} leistung={service?.name} slug={values.serviceSlug} />
      </div>
    );
  }

  const uebersicht = (aendern: boolean) => (
    <Bestelluebersicht
      service={service}
      price={price}
      schilder={Boolean(cfg?.schilderMoeglich && auswahl.schilder)}
      online={online}
      aendern={
        aendern && (
          <button type="button" onClick={() => gehe(1)} disabled={sendet} className="link -my-2 inline-flex min-h-11 cursor-pointer items-center text-sm">
            Ändern
          </button>
        )
      }
    />
  );

  const scheitern = result && !result.ok && !result.field && (
    <div className="mt-4 rounded-lg border-2 border-hinweis-300 bg-hinweis-50 p-4" role="alert">
      <p className="flex items-start gap-2 text-[15px] font-semibold text-hinweis-900">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <span>
          {result.error}
          {result.fallback && " Ihre Eingaben sind noch da. Bitte versuchen Sie es noch einmal oder schreiben Sie uns direkt:"}
        </span>
      </p>
      {result.fallback && (
        <>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <a href={whatsAppLink(nachricht)} target="_blank" rel="noopener noreferrer" className="btn btn-wa flex-1">
              <WhatsAppIcon className="h-5 w-5" />
              Per WhatsApp senden
            </a>
            <a href={mailtoLink(sendValues)} className="btn btn-secondary flex-1">
              <Mail className="h-5 w-5" aria-hidden />
              Per E-Mail senden
            </a>
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(nachricht);
                setKopiert(true);
                setTimeout(() => setKopiert(false), 3000);
              } catch {
                /* Zwischenablage gesperrt – die beiden Wege darüber funktionieren trotzdem */
              }
            }}
            className="btn btn-ghost btn-sm btn-block mt-3"
          >
            <Copy className="h-4 w-4" aria-hidden />
            {kopiert ? `Kopiert! Senden Sie die Nachricht an ${site.contact.email}` : "Falls sich nichts öffnet: Nachricht kopieren"}
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_21.5rem] lg:items-start">
      <div>
        {offen && (
          <div className="mb-4 rounded-lg border-2 border-hinweis-300 bg-hinweis-50 p-4 text-hinweis-900" role="status">
            <p className="text-[15px] leading-relaxed">
              <strong className="font-semibold">Ihre Bestellung {offen.reference} ist bei uns, aber noch nicht bezahlt.</strong> Sie müssen
              nicht noch einmal bestellen.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              <a href={zahlungSeite(offen.reference, offen.zahlungslink)} className="btn btn-primary btn-sm">
                Jetzt bezahlen
              </a>
              <button type="button" onClick={() => setOffen(null)} className="link inline-flex min-h-11 cursor-pointer items-center text-[15px]">
                Etwas anderes bestellen
              </button>
            </div>
          </div>
        )}

        <div ref={rahmen} className="card scroll-mt-24 px-4 pb-4 pt-3.5 sm:p-8">
          <ol className="mb-4 grid grid-cols-3 gap-2 sm:mb-7 sm:gap-4" aria-label="Fortschritt">
            {SCHRITTE.map((label, i) => {
              const erreicht = i <= step;
              const text = (
                <>
                  <span className="sr-only">{`Schritt ${i + 1} von ${SCHRITTE.length}: `}</span>
                  {label}
                </>
              );
              return (
                <li
                  key={label}
                  aria-current={i === step ? "step" : undefined}
                  className={`border-t-[3px] text-[13px] leading-tight sm:text-sm ${
                    erreicht ? "border-brand-600 text-navy" : "border-ink-200 text-ink-600"
                  } ${i === step ? "font-semibold" : "font-medium"}`}
                >
                  {i < step ? (
                    <button
                      type="button"
                      onClick={() => gehe(i)}
                      disabled={sendet}
                      className="-mb-3 flex min-h-11 w-full cursor-pointer items-start pb-3 pt-1.5 text-left underline decoration-ink-300 underline-offset-4 hover:decoration-navy"
                    >
                      {text}
                    </button>
                  ) : (
                    <span className="block pt-1.5">{text}</span>
                  )}
                </li>
              );
            })}
          </ol>

          <form
            onSubmit={absenden}
            noValidate
            onFocus={(e) => {
              const id = (e.target as HTMLElement).id;
              if (/^[a-z][a-z0-9_-]{0,39}$/i.test(id)) letztesFeld.current = id;
            }}
          >
            {step === 0 && <SchrittLeistung gewaehlt={values.serviceSlug} onWahl={waehleLeistung} />}

            {step === 1 && service && (
              <>
                <SchrittDetails
                  service={service}
                  auswahl={auswahl}
                  onAuswahl={aendereAuswahl}
                  codes={codes}
                  onCode={(art: CodeArt, eingabe: CodeEingabe) => {
                    setCodes((c) => ({ ...c, [art]: eingabe }));
                    setFehler((x) => ({ ...x, [codeFeldName(art)]: undefined }));
                  }}
                  codeFehler={Object.fromEntries(CODE_ARTEN.map((art) => [art, fehler[codeFeldName(art)]]).filter(([, m]) => m))}
                  onCodeBusy={(art: CodeArt, busy: boolean) => {
                    if (busy) codesLesen.current.add(art);
                    else codesLesen.current.delete(art);
                  }}
                  wunsch={cfg?.wunschkennzeichenMoeglich ? wunsch : null}
                  onWunschEntfernen={() => {
                    setWunsch(null);
                    schreibeUebergabe(null);
                  }}
                  online={online}
                />
                {/* Am Handy fest am unteren Rand: Gesamtpreis und „Weiter“ sind immer erreichbar. */}
                <div className="sticky bottom-[var(--unten-frei,0px)] z-20 -mx-4 -mb-4 mt-7 flex items-center gap-3 rounded-b-[inherit] border-t border-line bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:-mx-8 sm:-mb-8 sm:px-8 lg:static lg:mx-0 lg:mb-0 lg:px-0 lg:pb-0 lg:pt-5">
                  <button type="button" onClick={() => gehe(0)} className="btn btn-ghost btn-sm -ml-2 px-2">
                    Zurück
                  </button>
                  <div className="ml-auto flex items-center gap-4">
                    {price && !ohneCodes && (
                      <p className="text-right text-sm leading-tight text-ink-600 lg:hidden">
                        Gesamt
                        <span className="block font-display text-base font-bold tabular-nums text-navy">{centsToEuro(price.totalCents)}</span>
                      </p>
                    )}
                    <button type="submit" className="btn btn-primary px-5 min-[360px]:min-w-[8.5rem]">
                      Weiter
                    </button>
                  </div>
                </div>
              </>
            )}

            {step === LETZTER && (
              <SchrittBestellung
                values={values}
                auswahl={auswahl}
                fehler={fehler}
                setze={setze}
                onAuswahl={aendereAuswahl}
                sofortbeginn={sofortbeginn}
                onSofortbeginn={(an) => {
                  setSofortbeginn(an);
                  setFehler((x) => ({ ...x, sofortbeginn: undefined }));
                }}
                online={online}
                sendet={sendet}
                uebersicht={uebersicht(true)}
                meldung={
                  fehler.summe ? (
                    <p className="mt-3 flex items-start gap-2 text-[15px] font-medium text-danger" role="alert">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <span>
                        {fehler.summe}{" "}
                        <button type="button" className="link cursor-pointer" onClick={() => window.location.reload()}>
                          Seite neu laden
                        </button>
                      </span>
                    </p>
                  ) : (
                    scheitern
                  )
                }
                mitVollmacht={Boolean(service?.checklist.some((punkt) => /Vollmacht/.test(punkt)))}
                onZurueck={() => gehe(1)}
              />
            )}
          </form>
        </div>
      </div>

      {/* Seitenleiste: Zusammenfassung ab Desktop; im letzten Schritt steht sie über dem Bestellknopf. */}
      <aside className="grid gap-5 lg:sticky lg:top-24">
        {step !== LETZTER && <div className="hidden lg:block">{uebersicht(false)}</div>}
        {children}
      </aside>
    </div>
  );
}
