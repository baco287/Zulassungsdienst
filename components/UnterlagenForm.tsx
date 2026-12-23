"use client";

import { useEffect, useRef, useState } from "react";
import Haken from "./ui/Haken";
import { AlertCircle, Loader2, ShieldCheck, UploadCloud } from "lucide-react";
import { site } from "@/lib/site";
import { followUpWhatsAppLink, REFERENZ, submitOrder, type SubmitResult } from "@/lib/order";
import type { OrderRequest } from "@/lib/types";
import DocumentUpload from "./DocumentUpload";
import WhatsAppIcon from "./WhatsAppIcon";
import { track } from "@/lib/analytics";
import Link from "next/link";
import { leseBestellung } from "@/lib/auftragSpeicher";
import { getService } from "@/lib/services";

/**
 * Nachreichen von Unterlagen zu einem bestehenden Vorgang.
 *
 * Aufruf wahlweise direkt oder über einen Link mit Referenz, den das Team
 * im Chat verschickt: /unterlagen/?ref=KZP-20261120-A7F3
 * Die Referenz landet im Betreff der E-Mail an unser Postfach (site.contact.email),
 * sodass die Dateien ohne Rückfrage dem richtigen Vorgang zugeordnet sind.
 */

const empty: OrderRequest = {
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

export default function UnterlagenForm() {
  const [values, setValues] = useState<OrderRequest>(empty);
  const [reference, setReference] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{ field?: string; message?: string }>({});
  const [sending, setSending] = useState(false);
  /** Gewählte Dateien werden noch eingelesen – so lange nicht absenden. */
  const [uploadBusy, setUploadBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  /** Leistung der Bestellung aus diesem Tab – für die passende Checkliste. */
  const [leistung, setLeistung] = useState("");
  /** Name und Kontakt kommen aus der Bestellung in diesem Tab: Felder bleiben zu, bis jemand „Ändern“ drückt. */
  const [bekannt, setBekannt] = useState(false);
  const startedAt = useRef(0);

  useEffect(() => {
    startedAt.current = Date.now();
    const ref = new URLSearchParams(window.location.search).get("ref");
    // Referenzformat aus auftrag.php: KZP-JJJJMMTT-XXXX. Referenzen aus der Zeit
    // vor der Umbenennung (DZ-…) bleiben gültig – Kunden haben sie noch im Chat.
    if (ref && REFERENZ.test(ref)) {
      setReference(ref.toUpperCase());
      // Direkt nach der Bestellung: Name und Kontakt sind schon bekannt, nicht noch einmal abfragen.
      const bestellung = leseBestellung();
      if (bestellung?.reference === ref.toUpperCase()) {
        setValues((v) => ({ ...v, name: bestellung.name, email: bestellung.email, phone: bestellung.phone }));
        setLeistung(bestellung.leistung);
        setBekannt(bestellung.name.trim().length >= 3 && Boolean(bestellung.email || bestellung.phone));
      }
    }
  }, []);

  async function send() {
    setError(null);
    setFieldError({});

    if (values.name.trim().length < 3) {
      setFieldError({ field: "name", message: "Bitte geben Sie Ihren Namen an." });
      return;
    }
    const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim());
    const hasPhone = values.phone.replace(/\D/g, "").length >= 6;
    if (!hasEmail && !hasPhone) {
      setFieldError({
        field: "contact",
        message: "Bitte hinterlassen Sie eine E-Mail-Adresse oder eine Telefonnummer.",
      });
      return;
    }
    if (files.length === 0) {
      setFieldError({ field: "dateien", message: "Bitte wählen Sie mindestens eine Datei aus." });
      return;
    }
    if (!values.consent) {
      setFieldError({
        field: "consent",
        message: "Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.",
      });
      return;
    }

    setSending(true);
    const outcome = await submitOrder({
      kind: "unterlagen",
      values,
      files,
      startedAt: startedAt.current,
      reference: reference || undefined,
    });
    setSending(false);
    setResult(outcome);
    if (outcome.ok) track("documents_uploaded", { method: "unterlagen_seite" });

    if (!outcome.ok) {
      // Gescheiterte Nachreichung mit denselben technischen Angaben erfassen wie im Assistenten
      // (Dateien, Dauer, Meldung des Browsers) – bisher blieb sie in der Auswertung unsichtbar.
      track("order_error", {
        reason: outcome.reason ?? "server",
        fields: outcome.field ?? "",
        method: "unterlagen_seite",
        ...outcome.diagnose,
      });
      if (outcome.field) {
        // Der Server beanstandet ein Feld: Dann müssen die Kontaktfelder sichtbar sein.
        setBekannt(false);
        setFieldError({ field: outcome.field, message: outcome.error });
      } else {
        setError(outcome.error ?? "Die Übertragung ist fehlgeschlagen.");
      }
    }
  }

  const inputClass = (hasError: boolean) =>
    `field ${hasError ? "border-danger bg-danger-50" : ""}`;

  if (result?.ok) {
    return (
      <div>
        <Haken className="h-11 w-11" />
        <h2 className="mt-4 text-navy">
          Unterlagen angekommen
        </h2>
        <p className="mt-3 max-w-[38em] text-ink-700">
          Wir haben {files.length} {files.length === 1 ? "Datei" : "Dateien"} erhalten und prüfen
          sie auf Vollständigkeit. Sollte etwas fehlen, melden wir uns bei Ihnen.
        </p>
        {result.reference && (
          <p className="nummer-streifen mt-5">
            <span>Referenz</span>
            <span className="text-[1.125rem] font-bold tabular-nums">{result.reference}</span>
          </p>
        )}
        <a
          href={followUpWhatsAppLink(result.reference ?? reference)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary btn-lg btn-block mt-7"
        >
          <WhatsAppIcon className="h-5 w-5" />
          Zurück in den WhatsApp-Chat
        </a>
      </div>
    );
  }

  return (
    <div>
      {reference ? (
        <p className="nummer-streifen mb-6 lg:hidden">
          <span>Ihr Vorgang</span>
          <span className="text-[1.125rem] font-bold tabular-nums">{reference}</span>
        </p>
      ) : (
        <div className="mb-6">
          <label htmlFor="ref" className="field-label">
            Referenznummer <span className="font-normal text-ink-600">(falls vorhanden)</span>
          </label>
          <input
            id="ref" name="reference" autoComplete="off" spellCheck={false}
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase())}
            className={inputClass(false)}
            placeholder={`${site.referencePrefix}-20261120-A7F3`}
          />
          <p className="field-hint">
            Steht in unserer Bestätigung. Ohne Referenz ordnen wir die Unterlagen
            anhand Ihres Namens zu.
          </p>
        </div>
      )}

      <div>
        <DocumentUpload
          files={files}
          onChange={setFiles}
          serverError={fieldError.field === "dateien" ? fieldError.message : undefined}
          checklist={getService(leistung)?.checklist}
          label="Fotos oder PDF auswählen"
          onBusyChange={setUploadBusy}
        />
      </div>

      <div className="mt-8 space-y-5">
        {bekannt ? (
          <p className="flex flex-wrap items-center justify-between gap-x-6 border-y border-line py-1 text-ink-700">
            <span className="min-w-0 break-words">
              Von <strong className="font-semibold text-navy">{values.name}</strong>, {values.email || values.phone}
            </span>
            <button type="button" onClick={() => setBekannt(false)} className="link min-h-11 cursor-pointer">
              Ändern
            </button>
          </p>
        ) : (
          <>
        <div>
          <label htmlFor="u-name" className="field-label">
            Vor- und Nachname *
          </label>
          <input
            id="u-name" name="name"
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
            className={inputClass(fieldError.field === "name")}
            placeholder="Max Mustermann"
          />
          {fieldError.field === "name" && (
            <p className="mt-1.5 flex items-center gap-1 text-sm text-danger" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden /> {fieldError.message}
            </p>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="u-email" className="field-label">
              E-Mail
            </label>
            <input
              id="u-email" name="email" spellCheck={false}
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
              className={inputClass(fieldError.field === "email")}
              placeholder="max@beispiel.de"
            />
          </div>
          <div>
            <label htmlFor="u-phone" className="field-label">
              Telefon / WhatsApp
            </label>
            <input
              id="u-phone" name="phone"
              type="tel"
              autoComplete="tel"
              value={values.phone}
              onChange={(e) => setValues((v) => ({ ...v, phone: e.target.value }))}
              className={inputClass(fieldError.field === "phone")}
              placeholder="0151 23456789"
            />
          </div>
        </div>
        {fieldError.field === "contact" && (
          <p className="flex items-center gap-1 text-sm text-danger" role="alert">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden /> {fieldError.message}
          </p>
        )}
          </>
        )}

        <div>
          <label htmlFor="u-message" className="field-label">
            Anmerkung <span className="font-normal text-ink-600">(optional)</span>
          </label>
          <textarea
            id="u-message" name="message"
            rows={2}
            value={values.message}
            onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
            className={inputClass(false)}
            placeholder="z. B. „Rückseite reiche ich morgen nach“"
          />
        </div>
      </div>

      <label className="mt-6 flex cursor-pointer items-start gap-3 text-sm text-ink-700">
        <input
          type="checkbox"
          checked={values.consent}
          onChange={(e) => setValues((v) => ({ ...v, consent: e.target.checked }))}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-ink-300 accent-brand-600"
        />
        <span>
          Ich willige ein, dass die übermittelten Unterlagen zur Bearbeitung meines
          Vorgangs verarbeitet werden. Details in der{" "}
          <Link href="/datenschutz/" className="font-medium text-brand-700 underline underline-offset-2">
            Datenschutzerklärung
          </Link>
          . *
        </span>
      </label>
      {fieldError.field === "consent" && (
        <p className="mt-1.5 flex items-center gap-1 text-sm text-danger" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden /> {fieldError.message}
        </p>
      )}

      <button
        type="button"
        onClick={send}
        disabled={sending || uploadBusy}
        className="btn btn-primary btn-lg btn-block mt-6"
      >
        {sending ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            Unterlagen werden übertragen …
          </>
        ) : (
          <>
            <UploadCloud className="h-5 w-5" aria-hidden />
            Unterlagen senden
          </>
        )}
      </button>

      <p className="mt-3 flex items-center justify-center gap-2 text-sm text-ink-600">
        <ShieldCheck className="h-4 w-4 shrink-0 text-ink-600" aria-hidden />
        Verschlüsselte Übertragung · Dateien werden nicht auf dem Webserver gespeichert
      </p>

      {error && (
        <div className="mt-5 border-l-4 border-hinweis-300 bg-hinweis-50 p-4" role="alert">
          <p className="flex items-start gap-2 text-sm font-semibold text-hinweis-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {error}
          </p>
          <p className="mt-2 text-sm text-hinweis-900">
            Bitte schicken Sie uns die Unterlagen stattdessen direkt per WhatsApp oder an{" "}
            <a
              href={`mailto:${site.contact.email}`}
              className="font-semibold underline underline-offset-2"
            >
              {site.contact.email}
            </a>
            .
          </p>
        </div>
      )}
    </div>
  );
}
