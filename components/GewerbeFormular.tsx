"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CircleCheck, Loader2 } from "lucide-react";
import { Auswahlzeile, FieldError, Textfeld, zeigeElement } from "./auftrag/Felder";
import { track } from "@/lib/analytics";
import { neueKennung } from "@/lib/auftragSpeicher";
import { submitGewerbe, type GewerbeAnfrage } from "@/lib/order";
import { site } from "@/lib/site";

const LEER: GewerbeAnfrage = {
  firma: "",
  name: "",
  phone: "",
  email: "",
  ort: "",
  anmeldungen: "",
  abmeldungen: "",
  message: "",
  consent: false,
};

type Fehler = Partial<Record<keyof GewerbeAnfrage, string>>;

/** Reihenfolge wie im Formular: Der erste Fehler bekommt den Fokus. */
const REIHENFOLGE: (keyof GewerbeAnfrage)[] = ["firma", "name", "phone", "email", "ort", "anmeldungen", "abmeldungen", "message", "consent"];

function pruefe(w: GewerbeAnfrage): Fehler {
  const f: Fehler = {};
  if (w.firma.trim().length < 2) f.firma = "Bitte geben Sie den Namen Ihres Betriebs an.";
  if (w.name.trim().length < 3) f.name = "Bitte geben Sie Ihren Namen an.";
  if (w.phone.replace(/\D/g, "").length < 6) f.phone = "Bitte geben Sie eine Telefonnummer an, unter der wir Sie erreichen.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(w.email.trim())) f.email = "Bitte geben Sie Ihre E-Mail-Adresse an. Dorthin schicken wir das Angebot.";
  for (const feld of ["anmeldungen", "abmeldungen"] as const) {
    if (w[feld].trim() !== "" && !/^\d{1,5}$/.test(w[feld].trim())) f[feld] = "Bitte geben Sie eine Zahl ein, zum Beispiel 10.";
  }
  if (!w.consent) f.consent = "Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.";
  return f;
}

/** Angebotsanfrage für Betriebe (/gewerbe/ und Branchenseiten), zugestellt über api/auftrag.php. */
export default function GewerbeFormular({ branche }: { branche?: string }) {
  const [w, setW] = useState(LEER);
  const [fehler, setFehler] = useState<Fehler>({});
  const [sendet, setSendet] = useState(false);
  const [meldung, setMeldung] = useState("");
  const [referenz, setReferenz] = useState("");
  const start = useRef(0);
  const vorgang = useRef("");
  const danke = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    start.current = Date.now();
  }, []);
  useEffect(() => {
    if (referenz) zeigeElement(danke.current);
  }, [referenz]);

  const setze = <K extends keyof GewerbeAnfrage>(feld: K, wert: GewerbeAnfrage[K]) => {
    setW((alt) => ({ ...alt, [feld]: wert }));
    if (fehler[feld]) setFehler((alt) => ({ ...alt, [feld]: undefined }));
  };

  const zeigeFehler = (f: Fehler) => {
    setFehler(f);
    const erstes = REIHENFOLGE.find((feld) => f[feld]);
    if (erstes) requestAnimationFrame(() => zeigeElement(document.getElementById(`gw-${erstes}`)));
  };

  const absenden = async (e: FormEvent) => {
    e.preventDefault();
    if (sendet) return;
    setMeldung("");
    const f = pruefe(w);
    if (Object.values(f).some(Boolean)) {
      zeigeFehler(f);
      return;
    }
    setSendet(true);
    vorgang.current ||= neueKennung();
    const a = await submitGewerbe({ ...w, message: [branche && `Branche: ${branche}`, w.message.trim()].filter(Boolean).join("\n") }, start.current, vorgang.current);
    setSendet(false);
    if (a.ok) {
      track("b2b_inquiry", { method: "formular", position: "gewerbe_cta" });
      setReferenz(a.reference ?? "");
      return;
    }
    const feld = REIHENFOLGE.find((x) => x === a.field);
    if (feld) zeigeFehler({ [feld]: a.error });
    else setMeldung(a.error ?? "Die Anfrage konnte nicht übermittelt werden.");
  };

  if (referenz) {
    return (
      <div role="status">
        <CircleCheck className="h-11 w-11 text-accent-600" strokeWidth={1.8} aria-hidden />
        <h3 ref={danke} tabIndex={-1} className="mt-3 text-[1.375rem] font-bold leading-tight text-navy focus:outline-none">
          Ihre Anfrage ist angekommen
        </h3>
        <p className="mt-2 leading-relaxed text-ink-600">
          Wir melden uns mit einem Angebot. Eine Bestätigung kommt per E-Mail. Ihre Vorgangsnummer:{" "}
          <strong className="whitespace-nowrap text-navy">{referenz}</strong>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={absenden} noValidate aria-labelledby="gewerbe-cta-title">
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <Textfeld id="gw-firma" label="Firma" required autoComplete="organization" maxLength={120} value={w.firma} fehler={fehler.firma} onWert={(x) => setze("firma", x)} />
        <Textfeld id="gw-name" label="Ansprechpartner" required autoComplete="name" maxLength={80} value={w.name} fehler={fehler.name} onWert={(x) => setze("name", x)} />
        <Textfeld id="gw-phone" label="Telefon" required type="tel" inputMode="tel" autoComplete="tel" maxLength={40} value={w.phone} fehler={fehler.phone} onWert={(x) => setze("phone", x)} />
        <Textfeld id="gw-email" label="E-Mail-Adresse" required type="email" inputMode="email" autoComplete="email" maxLength={120} value={w.email} fehler={fehler.email} onWert={(x) => setze("email", x)} />
        <Textfeld id="gw-anmeldungen" label="Anmeldungen im Monat" zusatz="etwa" inputMode="numeric" maxLength={5} value={w.anmeldungen} fehler={fehler.anmeldungen} onWert={(x) => setze("anmeldungen", x)} />
        <Textfeld id="gw-abmeldungen" label="Abmeldungen im Monat" zusatz="etwa" inputMode="numeric" maxLength={5} value={w.abmeldungen} fehler={fehler.abmeldungen} onWert={(x) => setze("abmeldungen", x)} />
        <Textfeld id="gw-ort" label="Standort" zusatz="freiwillig" autoComplete="address-level2" maxLength={80} className="sm:col-span-2" value={w.ort} fehler={fehler.ort} onWert={(x) => setze("ort", x)} />
        <div className="sm:col-span-2">
          <label htmlFor="gw-message" className="field-label">
            Was ist Ihnen wichtig? <span className="font-normal text-ink-600">(freiwillig)</span>
          </label>
          <textarea id="gw-message" className="field" rows={3} maxLength={1500} value={w.message} onChange={(e) => setze("message", e.target.value)} />
        </div>
      </div>
      <div className="mt-4">
        <Auswahlzeile
          typ="checkbox"
          name="gw-consent"
          id="gw-consent"
          checked={w.consent}
          onChange={(an) => setze("consent", an)}
          fehler={!!fehler.consent}
          beschriebenDurch={fehler.consent ? "err-gw-consent" : undefined}
          titel={
            <span className="font-normal">
              Meine Angaben dürfen zur Bearbeitung meiner Anfrage verarbeitet werden. Details in der{" "}
              <Link href="/datenschutz/" target="_blank" rel="noopener" className="link">
                Datenschutzerklärung
              </Link>
              . *
            </span>
          }
        />
        <FieldError id="err-gw-consent" message={fehler.consent} />
      </div>
      {meldung && (
        <p role="alert" className="mt-4 rounded-lg border border-danger bg-danger-50 px-4 py-3 text-[0.9375rem] text-ink-900">
          {meldung} Schreiben Sie uns bitte an{" "}
          <a href={`mailto:${site.contact.email}`} className="link">
            {site.contact.email}
          </a>{" "}
          oder rufen Sie an: {site.contact.phoneDisplay}.
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-lg btn-block mt-5" aria-disabled={sendet}>
        {sendet && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
        {sendet ? "Wird gesendet …" : "Angebot anfordern"}
      </button>
    </form>
  );
}
