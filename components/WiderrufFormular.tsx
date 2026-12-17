"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck, Loader2 } from "lucide-react";
import { Textfeld, zeigeElement } from "./auftrag/Felder";
import { neueKennung } from "@/lib/auftragSpeicher";
import { submitWiderruf } from "@/lib/order";
import { site } from "@/lib/site";

type Feld = "name" | "vertrag" | "email";
const REIHENFOLGE: Feld[] = ["name", "vertrag", "email"];

/**
 * Widerruf ohne Kundenkonto: nur die Angaben, die § 356a Abs. 2 BGB vorsieht (Name, Vertrag,
 * Weg für die Bestätigung). Gründe werden bewusst nicht abgefragt.
 */
export default function WiderrufFormular() {
  const [w, setW] = useState<Record<Feld, string>>({ name: "", vertrag: "", email: "" });
  const [fehler, setFehler] = useState<Partial<Record<Feld, string>>>({});
  const [meldung, setMeldung] = useState("");
  const [sendet, setSendet] = useState(false);
  const [fertig, setFertig] = useState<string | null>(null);
  const start = useRef(0);
  const vorgang = useRef("");
  const danke = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    start.current = Date.now();
    const ref = new URLSearchParams(window.location.search).get("ref") ?? "";
    if (/^[A-Z]{2,3}-\d{8}-[A-Z0-9]{4}$/.test(ref)) setW((alt) => ({ ...alt, vertrag: ref }));
  }, []);
  useEffect(() => {
    if (fertig !== null) zeigeElement(danke.current);
  }, [fertig]);

  const setze = (feld: Feld) => (wert: string) => {
    setW((alt) => ({ ...alt, [feld]: wert }));
    if (fehler[feld]) setFehler((alt) => ({ ...alt, [feld]: undefined }));
  };
  const zeige = (f: Partial<Record<Feld, string>>) => {
    setFehler(f);
    const erstes = REIHENFOLGE.find((x) => f[x]);
    if (erstes) requestAnimationFrame(() => zeigeElement(document.getElementById(`wr-${erstes}`)));
  };

  const absenden = async (e: FormEvent) => {
    e.preventDefault();
    if (sendet) return;
    setMeldung("");
    const f: Partial<Record<Feld, string>> = {};
    if (w.name.trim().length < 3) f.name = "Bitte geben Sie Ihren Namen an.";
    if (w.vertrag.trim().length < 3) f.vertrag = "Bitte geben Sie die Auftragsnummer, das Kennzeichen oder das Bestelldatum an.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(w.email.trim())) f.email = "Bitte geben Sie Ihre E-Mail-Adresse an. Dorthin schicken wir die Bestätigung.";
    if (Object.keys(f).length > 0) {
      zeige(f);
      return;
    }
    setSendet(true);
    vorgang.current ||= neueKennung();
    const a = await submitWiderruf(w, start.current, vorgang.current);
    setSendet(false);
    if (a.ok) {
      setFertig(a.reference ?? "");
      return;
    }
    const feld = REIHENFOLGE.find((x) => x === a.field);
    if (feld) zeige({ [feld]: a.error });
    else setMeldung(a.error ?? "Der Widerruf konnte nicht übermittelt werden.");
  };

  if (fertig !== null) {
    return (
      <div role="status">
        <CircleCheck className="h-11 w-11 text-accent-600" strokeWidth={1.8} aria-hidden />
        <h2 ref={danke} tabIndex={-1} className="mt-3 text-[1.375rem] font-bold leading-tight text-navy focus:outline-none">
          Ihr Widerruf ist eingegangen
        </h2>
        <p className="mt-2 leading-relaxed text-ink-700">
          Die Bestätigung mit Datum und Uhrzeit ist auf dem Weg an {w.email.trim()}. Vorgangsnummer:{" "}
          <strong className="whitespace-nowrap text-navy">{fertig}</strong>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={absenden} noValidate>
      <p className="font-semibold text-navy">Hiermit widerrufe ich meinen Vertrag mit {site.name}.</p>
      <div className="mt-5 grid gap-5">
        <Textfeld id="wr-name" label="Vor- und Nachname" required autoComplete="name" maxLength={80} value={w.name} fehler={fehler.name} onWert={setze("name")} />
        <Textfeld
          id="wr-vertrag"
          label="Welcher Auftrag?"
          required
          maxLength={60}
          autoCapitalize="characters"
          hinweis="Auftragsnummer aus Ihrer Bestellbestätigung, sonst Kennzeichen oder Bestelldatum."
          value={w.vertrag}
          fehler={fehler.vertrag}
          onWert={setze("vertrag")}
        />
        <Textfeld
          id="wr-email"
          label="E-Mail-Adresse für die Bestätigung"
          required
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={120}
          value={w.email}
          fehler={fehler.email}
          onWert={setze("email")}
        />
      </div>
      {meldung && (
        <p role="alert" className="mt-5 rounded-lg border border-danger bg-danger-50 px-4 py-3 text-[0.9375rem] text-ink-900">
          {meldung} Damit die Frist gewahrt bleibt, schicken Sie Ihren Widerruf bitte per E-Mail an{" "}
          <a href={`mailto:${site.contact.email}?subject=Widerruf`} className="link">
            {site.contact.email}
          </a>
          .
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-lg btn-block mt-6" aria-disabled={sendet}>
        {sendet && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
        {sendet ? "Wird gesendet …" : "Widerruf bestätigen"}
      </button>
    </form>
  );
}
