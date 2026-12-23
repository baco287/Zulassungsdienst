"use client";

import { brauchtVollmacht, unserTeil } from "@/lib/naechsteSchritte";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, ArrowRight, Copy, Loader2, Mail, Phone } from "lucide-react";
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
import { onlineZahlungAktiv, STRIPE_ENABLED } from "@/lib/payment";
import { zahlungSeite } from "@/lib/zahlungsstand";
import { metaEreignis, zahlungMerken } from "@/lib/metaPixel";
import AuftragErfolg from "./auftrag/AuftragErfolg";
import Bestelluebersicht from "./auftrag/Bestelluebersicht";
import { zeigeElement } from "./auftrag/Felder";
import SchrittAbschluss, { type BestellFehler } from "./auftrag/SchrittAbschluss";
import SchrittDetails, { detailsAntwort, detailsTitel, hatDetails } from "./auftrag/SchrittDetails";
import SchrittKontakt from "./auftrag/SchrittKontakt";
import SchrittLeistung from "./auftrag/SchrittLeistung";
import UnterlagenSpaeter from "./auftrag/UnterlagenSpaeter";
import Wegpunkt from "./auftrag/Wegpunkt";
import PaymentMethods from "./checkout/PaymentMethods";
import Auftragskarte from "./ui/Auftragskarte";
import WhatsAppIcon from "./WhatsAppIcon";

/**
 * Auftragsformular als Liste aus vier kurzen Schritten: Leistung, Kennzeichen (oder Codes), Kontakt,
 * Prüfen und bezahlen. Offen ist immer nur einer. Erledigte klappen zu einer Zeile mit der Antwort
 * und „Ändern“ zusammen, kommende stehen grau darunter. So passt jeder Schritt am Handy auf rund
 * einen Bildschirm, und der Kunde sieht jederzeit, was er angegeben hat und was noch kommt.
 *
 *   1. Ein Tipp auf die Leistung führt direkt weiter; alle sechs Preise sind am Handy sofort zu sehen.
 *   2. Nur die Fragen zur Leistung. Gibt es keine (Adressänderung), entfällt der Schritt.
 *      Nichts Kostenpflichtiges ist vorausgewählt.
 *   3. Name, Telefon und E-Mail genügen.
 *   4. Einwilligungen, dann Leistung und Gesamtpreis direkt über dem Bestellknopf.
 * Wer später etwas ändert, kommt mit „Weiter“ direkt zum nächsten offenen Schritt zurück.
 *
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

const LEISTUNG = 0;
const DETAILS = 1;
const KONTAKT = 2;
const ABSCHLUSS = 3;

/** Schrittnummern für die Auswertung; die 4 ist der letzte Schritt (KZP_LETZTER_SCHRITT in public/api/analytics-lib.php). */
const ANALYSE_SCHRITT = [1, 2, 3, 4] as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const leistungsNamen: Record<string, string> = Object.fromEntries(sortedServices.map((s) => [s.slug, s.shortName ?? s.name]));

const CODE_ARTEN: CodeArt[] = ["vorne", "hinten", "schein", "brief", "fin"];
/** Schritt, in dem ein Feld steht. */
const FELD_SCHRITT: Record<string, number> = {
  service: LEISTUNG,
  serviceSlug: LEISTUNG,
  ...Object.fromEntries(CODE_ARTEN.map((art) => [codeFeldName(art), DETAILS])),
  ...Object.fromEntries(["name", "phone", "contact", "email", "firma", "zip", "city"].map((feld) => [feld, KONTAKT])),
  consent: ABSCHLUSS,
  sofortbeginn: ABSCHLUSS,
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

function pruefeKontakt(v: OrderRequest, a: Auswahl, online: boolean): BestellFehler {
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
  return e;
}

function pruefeAbschluss(v: OrderRequest, online: boolean, sofortbeginn: boolean): BestellFehler {
  const e: BestellFehler = {};
  if (!v.consent) e.consent = "Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.";
  if (online && !sofortbeginn) e.sofortbeginn = "Bitte bestätigen Sie, dass wir sofort mit der Bearbeitung beginnen sollen.";
  return e;
}

/** Fehlende Pflichtangaben in Kurzform, in der Reihenfolge des Formulars. */
const KURZ_NAMEN: Partial<Record<keyof BestellFehler, string>> = {
  name: "Name",
  phone: "Telefon",
  email: "E-Mail",
  firma: "Firma",
  zip: "Postleitzahl",
  consent: "Datenschutz",
  sofortbeginn: "Sofortbeginn",
};
const fehlendeAngaben = (f: BestellFehler): string[] => FELDER.filter((x) => f[x]).flatMap((x) => KURZ_NAMEN[x] ?? []);

const leer = (f: BestellFehler): boolean => Object.keys(f).length === 0;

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

export default function AuftragForm({
  kopf,
  hilfe,
}: {
  /** Überschrift und Einleitung der Seite. */
  kopf: ReactNode;
  /** Hilfe unter der Karte (am Computer, bis zum letzten Schritt). */
  hilfe: ReactNode;
}) {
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

  /** Schritte, die schon mit „Weiter“ abgeschlossen wurden. */
  const [bestanden, setBestanden] = useState<Record<number, boolean>>({});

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
  const mitDetails = hatDetails(values.serviceSlug);
  const step = !service ? LEISTUNG : schritt === DETAILS && !mitDetails ? KONTAKT : schritt;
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

    // Der erste Schritt nach der Leistung; Codes liegen nie im Entwurf und müssen nach dem Neuladen noch einmal angegeben werden.
    const erster = hatDetails(leistung) ? DETAILS : KONTAKT;
    const start = leistung ? (gleiche ? Math.max(entwurf.step, direkt ? erster : LEISTUNG) : erster) : LEISTUNG;
    const ziel = codesPflicht(leistung) && !a.ohneCodes ? Math.min(start, DETAILS) : Math.min(start, ABSCHLUSS);
    setStep(ziel);
    setBestanden({ [DETAILS]: ziel > DETAILS, [KONTAKT]: ziel > KONTAKT });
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
      const n = Number(window.location.hash.match(/^#schritt-([2-4])$/)?.[1] ?? 1) - 1;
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
    // Am Computer das ganze Blatt, am Handy ab der zuletzt erledigten Zeile: Sie zeigt, was gerade übernommen wurde.
    const aktiv = rahmen.current?.querySelector(".wegpunkt[data-stand=aktiv]");
    const ziel = window.matchMedia("(min-width: 1024px)").matches ? aktiv?.closest(".auftrag-blatt") : (aktiv?.previousElementSibling ?? aktiv);
    (ziel ?? rahmen.current)?.scrollIntoView({ block: "start", behavior: "instant" });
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
    const ziel = naechster(LEISTUNG, slug);
    track("order_step", { step: ANALYSE_SCHRITT[ziel], service: slug });
    gehe(ziel);
  }

  /** Der nächste Schritt, der noch offen ist. Schon abgeschlossene, gültige werden übersprungen. */
  function naechster(von: number, slug = values.serviceSlug): number {
    const gleich = slug === values.serviceSlug;
    if (von < DETAILS && hatDetails(slug) && !(gleich && bestanden[DETAILS] && leer(pruefeDetails(values, auswahl, codes)))) return DETAILS;
    if (von < KONTAKT && !(bestanden[KONTAKT] && leer(pruefeKontakt(values, auswahl, values.audience === "privat")))) return KONTAKT;
    return ABSCHLUSS;
  }

  /** Schließt den offenen Schritt ab oder zeigt, was darin fehlt. */
  function weiter(f: BestellFehler) {
    if (!leer(f)) {
      track("order_step_error", { step: ANALYSE_SCHRITT[step], fields: Object.keys(f).join(","), service: values.serviceSlug });
      zeigeFehler(f);
      return;
    }
    setBestanden((b) => ({ ...b, [step]: true }));
    const ziel = naechster(step);
    track("order_step", { step: ANALYSE_SCHRITT[ziel], service: values.serviceSlug });
    gehe(ziel);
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
    if (step === LEISTUNG) {
      if (service) gehe(naechster(LEISTUNG));
      return;
    }
    if (step === DETAILS) {
      const liest = CODE_ARTEN.find((art) => codesLesen.current.has(art));
      if (liest) {
        zeigeFehler({ [codeFeldName(liest)]: "Das Foto wird noch eingelesen. Einen Moment bitte, dann noch einmal auf „Weiter“." });
        return;
      }
      weiter(pruefeDetails(values, auswahl, codes));
      return;
    }
    if (step === KONTAKT) {
      weiter(pruefeKontakt(values, auswahl, online));
      return;
    }
    void bestellen();
  }

  const alleFehler = (): BestellFehler => ({
    ...pruefeDetails(values, auswahl, codes),
    ...pruefeKontakt(values, auswahl, online),
    ...pruefeAbschluss(values, online, sofortbeginn),
  });

  /** Öffnet den Schritt mit der ersten fehlenden Angabe und zeigt die Meldungen dort. */
  function fuehreZu(f: BestellFehler) {
    const erstes = FELDER.find((feld) => f[feld]);
    const ziel = erstes ? FELD_SCHRITT[erstes] : undefined;
    if (ziel !== undefined && ziel !== step) gehe(ziel);
    zeigeFehler(f);
  }

  async function bestellen() {
    track("order_submit_attempt", { step: ANALYSE_SCHRITT[ABSCHLUSS], service: values.serviceSlug });
    const f = alleFehler();
    if (!leer(f)) {
      track("order_error", { step: ANALYSE_SCHRITT[ABSCHLUSS], reason: "validierung", fields: Object.keys(f).join(",") });
      fuehreZu(f);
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
        step: ANALYSE_SCHRITT[ABSCHLUSS],
        reason: ergebnis.reason ?? "server",
        fields: ergebnis.field ?? "",
        service: values.serviceSlug,
        ...ergebnis.diagnose,
      });
      if (ergebnis.field) fuehreZu({ [ergebnis.field]: ergebnis.error });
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
      track("order_error", { step: ANALYSE_SCHRITT[ABSCHLUSS], reason: "zahlung", service: values.serviceSlug });
    }
  }

  // Am Bestellknopf steht, was noch fehlt. Ein Tipp führt hin.
  const fehlt = step === ABSCHLUSS ? alleFehler() : {};
  const fehltText = fehlendeAngaben(fehlt);
  const zumFehlenden = () => {
    const erstes = FELDER.find((f) => fehlt[f]);
    if (!erstes) return;
    if (FELD_SCHRITT[erstes] !== step) fuehreZu(fehlt);
    else zeigeElement(document.getElementById(FELD_ID[erstes] ?? erstes));
  };
  const summe = price && !ohneCodes ? centsToEuro(price.totalCents).replace(/\s/g, "\u202f") : "";
  // Vor dem Laden im Browser steht der Normalfall da, damit nichts umspringt.
  const mitZahlung = !geladen ? STRIPE_ENABLED : service ? online : zahlungMoeglich;

  if (result?.ok && result.reference) {
    return (
      <div ref={rahmen} className="scroll-mt-24">
        <AuftragErfolg ergebnis={result} leistung={service?.name} slug={values.serviceSlug} />
      </div>
    );
  }

  // Meldungen zu Feldern stehen am Feld; alles andere hier am Knopf.
  const amFeld = result?.field && (FELD_SCHRITT[result.field] !== undefined || result.field === "summe");
  const scheitern = result && !result.ok && !amFeld && (
    <div className="mt-4 rounded-xl border border-line bg-white p-4" role="alert">
      <p className="flex items-start gap-2 text-[15px] font-semibold text-hinweis-900">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <span>
          {result.error}
          {result.fallback && " Ihre Eingaben sind noch da. Bitte versuchen Sie es noch einmal oder schreiben Sie uns direkt:"}
        </span>
      </p>
      {result.fallback && (
        <>
          <div className="mt-4 grid gap-3">
            <a href={whatsAppLink(nachricht)} target="_blank" rel="noopener noreferrer" className="btn btn-wa">
              <WhatsAppIcon className="h-5 w-5" />
              Per WhatsApp senden
            </a>
            <a href={mailtoLink(sendValues)} className="btn btn-secondary">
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

  const uebersicht = service && (
    <Bestelluebersicht service={service} price={price} schilder={Boolean(cfg?.schilderMoeglich && auswahl.schilder)} online={online} ohnePreis={ohneCodes} />
  );

  const kasse = (
    <div className="kasse">
      {uebersicht}
      <button id="bestellen" type="submit" disabled={sendet} className="btn btn-primary btn-lg btn-block mt-4 px-3">
        {sendet ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            {online ? "Zahlung wird vorbereitet…" : "Wird gesendet…"}
          </>
        ) : online ? (
          "Zahlungspflichtig bestellen"
        ) : (
          "Anfrage kostenlos absenden"
        )}
      </button>
      {fehler.summe ? (
        <p className="mt-3 flex items-start gap-2 text-[0.9375rem] font-semibold text-danger" role="alert">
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
      )}
      {fehltText.length > 0 && !fehler.summe && (
        <button type="button" onClick={zumFehlenden} className="fehlt-noch">
          Fehlt noch: <span>{fehltText.join(", ")}</span>
        </button>
      )}
      <PaymentMethods online={online} />
    </div>
  );

  /** „Weiter“ steht unter den Fragen; am Handy bleibt es mit dem Preis am unteren Rand stehen, solange der Schritt länger ist. */
  const fuss = (
    <div className="weg-fuss">
      <p className="lg:hidden" aria-live="polite">
        <span className="block text-[0.8125rem] font-semibold leading-tight text-ink-600">{summe ? "Gesamtpreis" : "Anfrage"}</span>
        <span className="weg-fuss-preis">{summe || "kostenlos"}</span>
      </p>
      <button type="submit" className="btn btn-primary min-w-[9.5rem] px-6 lg:min-h-14 lg:min-w-[13rem]">
        Weiter
        <ArrowRight className="btn-pfeil" aria-hidden />
      </button>
    </div>
  );

  const titel = service ? detailsTitel(service.slug) : { name: "Details", frage: "" };
  const abschluss = mitZahlung ? "Prüfen und bezahlen" : "Prüfen und absenden";
  const schritte: { id: number; name: string; frage: string; antwort?: string; inhalt: ReactNode }[] = [
    {
      id: LEISTUNG,
      name: "Leistung",
      frage: "Was möchten Sie erledigen?",
      antwort: service?.shortName ?? service?.name,
      inhalt: <SchrittLeistung gewaehlt={values.serviceSlug} onWahl={waehleLeistung} />,
    },
    ...(service && !mitDetails
      ? []
      : [
          {
            id: DETAILS,
            ...titel,
            antwort: detailsAntwort(values.serviceSlug, auswahl, cfg?.wunschkennzeichenMoeglich ? wunsch : null),
            inhalt: service && (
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
            ),
          },
        ]),
    {
      id: KONTAKT,
      name: "Kontakt",
      frage: "Wie erreichen wir Sie?",
      antwort: [values.audience === "gewerblich" ? auswahl.firma : "", values.name, values.phone.replace(/\s+/g, "\u00a0"), values.email]
        .map((x) => x.trim())
        .filter(Boolean)
        .join(", "),
      inhalt: <SchrittKontakt values={values} auswahl={auswahl} fehler={fehler} setze={setze} onAuswahl={aendereAuswahl} online={online} />,
    },
    {
      id: ABSCHLUSS,
      name: abschluss,
      frage: abschluss,
      inhalt: (
        <SchrittAbschluss
          consent={values.consent}
          onConsent={(an) => setze("consent", an)}
          sofortbeginn={sofortbeginn}
          onSofortbeginn={(an) => {
            setSofortbeginn(an);
            setFehler((x) => ({ ...x, sofortbeginn: undefined }));
          }}
          fehler={fehler}
          online={online}
          kasse={kasse}
        />
      ),
    },
  ];

  return (
    <div ref={rahmen}>
      <form
        className="auftrag"
        onSubmit={absenden}
        noValidate
        onFocus={(e) => {
          const id = (e.target as HTMLElement).id;
          if (/^[a-z][a-z0-9_-]{0,39}$/i.test(id)) letztesFeld.current = id;
        }}
      >
        <div className="auftrag-kopf">{kopf}</div>

        <div className="auftrag-blatt">
          {offen && (
            <div className="auftrag-offen" role="status">
              <p className="text-[0.9375rem] leading-relaxed">
                <strong className="font-semibold">Ihre Bestellung {offen.reference} ist bei uns, aber noch nicht bezahlt.</strong> Sie müssen
                nicht noch einmal bestellen.
              </p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                <a href={zahlungSeite(offen.reference, offen.zahlungslink)} className="btn btn-primary">
                  Jetzt bezahlen
                </a>
                <button type="button" onClick={() => setOffen(null)} className="link inline-flex min-h-11 cursor-pointer items-center">
                  Etwas anderes bestellen
                </button>
              </div>
            </div>
          )}

          <ol className="weg" data-geladen={geladen || undefined} aria-label="Fortschritt">
            {schritte.map((s, i) => (
              <Wegpunkt
                key={s.id}
                nummer={i + 1}
                anzahl={schritte.length}
                stand={s.id === step ? "aktiv" : s.id < step ? "fertig" : "offen"}
                name={s.name}
                frage={s.frage}
                antwort={s.antwort}
                onAendern={() => gehe(s.id)}
                gesperrt={sendet}
              >
                {s.id === step && s.inhalt}
                {s.id === step && (step === DETAILS || step === KONTAKT) && fuss}
              </Wegpunkt>
            ))}
          </ol>
        </div>

        <aside className="auftrag-seitenspalte" aria-label={step === ABSCHLUSS ? "So geht es weiter" : "Ihre Bestellung"}>
          {step !== ABSCHLUSS ? (
            <div className="hidden lg:block">
              <Auftragskarte kennung={service?.slug ?? "leer"}>
                {service ? (
                  uebersicht
                ) : (
                  <>
                    <h3 className="karte-ueber">Ihre Bestellung</h3>
                    <p className="karte-leistung mt-1">Noch keine Leistung gewählt</p>
                    <p className="karte-zeile mt-2">Wählen Sie eine Leistung. Preis, Dauer und alles, was enthalten ist, stehen dann hier.</p>
                  </>
                )}
              </Auftragskarte>
              <div className="px-1 pt-6">{hilfe}</div>
            </div>
          ) : (
            service && (
              <Auftragskarte kennung="danach">
                <h3 className="frage-titel">So geht es weiter</h3>
                <ol className="folge">
                  {[
                    online
                      ? "Sie bezahlen sicher über Stripe und bekommen die Bestätigung per E\u2011Mail."
                      : "Wir schicken Ihnen eine verbindliche Festpreis-Bestätigung.",
                    "Ihre Unterlagen schicken Sie danach als Handyfotos, per WhatsApp oder über die Upload-Seite.",
                    unserTeil(brauchtVollmacht(service.slug)),
                  ].map((text, i) => (
                    <li key={text}>
                      <span className="nummer" aria-hidden>
                        {i + 1}
                      </span>
                      <span className="min-w-0">{text}</span>
                    </li>
                  ))}
                </ol>
                {!mitDetails && (
                  <div className="mehr-liste">
                    <UnterlagenSpaeter service={service} online={online} />
                  </div>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-x-4 border-t border-line pt-3 text-[0.9375rem]">
                  <span className="w-full pt-1 font-semibold text-navy">Noch eine Frage?</span>
                  <a
                    href={whatsAppLink("Hallo, ich habe eine Frage zur Bestellung.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link inline-flex min-h-11 items-center gap-1.5"
                    aria-label="Frage per WhatsApp"
                  >
                    <WhatsAppIcon className="h-4 w-4" />
                    WhatsApp
                  </a>
                  <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="link inline-flex min-h-11 items-center gap-1.5" aria-label="Anrufen">
                    <Phone className="h-4 w-4" aria-hidden />
                    Anrufen
                  </a>
                </div>
              </Auftragskarte>
            )
          )}
        </aside>
      </form>
    </div>
  );
}
