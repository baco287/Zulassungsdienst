"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, FileText, ImageIcon, Loader2, Paperclip, Trash2 } from "lucide-react";
import { track } from "@/lib/analytics";
import {
  UPLOAD_LIMITS,
  dateiAngaben,
  fehlerText,
  formatBytes,
  imSpeicherHalten,
  validateFiles,
} from "@/lib/order";
import { DocHintToggle, getDocHint } from "./DocHint";

/**
 * Auswahl der Unterlagen (Fotos oder PDF).
 *
 * Bewusst ohne Vorschau-Thumbnails: Ausweis- und Fahrzeugpapiere sind sensibel,
 * eine dauerhaft sichtbare Vorschau auf dem Bildschirm ist im Zweifel
 * unangenehm (Blickschutz am Schreibtisch, Screenshots). Name, Typ und Größe
 * genügen zur Kontrolle, dass die richtige Datei gewählt wurde.
 *
 * Jede gewählte Datei wird sofort in den Arbeitsspeicher kopiert (imSpeicherHalten in
 * lib/order.ts): Der Versand hängt dann nicht mehr davon ab, ob das Gerät die Datei Minuten
 * später noch lesen kann, und eine nicht lesbare Datei fällt schon hier auf statt beim Absenden.
 */

interface Props {
  files: File[];
  onChange: (files: File[]) => void;
  /** Checkliste der gewählten Leistung – zeigt dem Kunden, was gebraucht wird. */
  checklist?: readonly string[];
  /** Fehlermeldung vom Server (z. B. abgelehntes Format). */
  serverError?: string;
  /** Beschriftung der Fläche, je nach Kontext. */
  label?: string;
  /** Meldet, solange gewählte Dateien noch eingelesen werden – so lange nicht weiter oder absenden. */
  onBusyChange?: (busy: boolean) => void;
  /** Schritt des Auftrags-Assistenten (1-basiert) für die Auswertung; ohne Assistent weglassen. */
  analyseSchritt?: number;
}

export default function DocumentUpload({
  files,
  onChange,
  checklist,
  serverError,
  label = "Unterlagen hinzufügen",
  onBusyChange,
  analyseSchritt,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const inputId = useId();
  const errorId = `${inputId}-error`;

  // Während des Einlesens kann der Kunde eine andere Datei entfernen – nach dem Einlesen
  // deshalb an den dann aktuellen Stand anhängen, nicht an den vom Beginn.
  const aktuell = useRef(files);
  useEffect(() => {
    aktuell.current = files;
  }, [files]);

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const shownError = error ?? serverError ?? null;

  function busy(wert: boolean) {
    setReading(wert);
    onBusyChange?.(wert);
  }

  async function addFiles(incoming: FileList | null) {
    if (!incoming || incoming.length === 0 || reading) return;

    // Sofort als Array festhalten: Das Eingabefeld wird direkt nach dem Aufruf geleert.
    // Doppelte Auswahl (gleicher Name + Größe) still überspringen – passiert
    // leicht, wenn jemand den Dialog zweimal öffnet.
    const known = new Set(files.map((f) => `${f.name}:${f.size}`));
    const neu: File[] = [];
    for (const file of Array.from(incoming)) {
      const key = `${file.name}:${file.size}`;
      if (known.has(key)) continue;
      known.add(key);
      neu.push(file);
    }
    if (neu.length === 0) return;

    const problem = validateFiles([...files, ...neu]);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);

    busy(true);
    const kopien: File[] = [];
    const unlesbar: File[] = [];
    let meldung = "";
    for (const file of neu) {
      try {
        kopien.push(await imSpeicherHalten(file));
      } catch (e) {
        unlesbar.push(file);
        meldung ||= fehlerText(e);
      }
    }
    busy(false);

    if (kopien.length > 0) onChange([...aktuell.current, ...kopien]);
    if (unlesbar.length > 0) {
      // Ohne Dateinamen – nur Anzahl, Größe und die Meldung des Browsers.
      track("order_step_error", {
        step: analyseSchritt,
        fields: "dateien",
        reason: "datei_unlesbar",
        ...dateiAngaben(unlesbar),
        msg: meldung,
      });
      setError(
        unlesbar.length === 1
          ? `„${unlesbar[0].name}“ konnte nicht geladen werden. Bitte wählen Sie die Datei noch einmal aus – oder senden Sie sie uns per WhatsApp.`
          : `${unlesbar.length} Dateien konnten nicht geladen werden. Bitte wählen Sie sie noch einmal aus – oder senden Sie sie uns per WhatsApp.`
      );
    }
  }

  function removeAt(index: number) {
    setError(null);
    onChange(files.filter((_, i) => i !== index));
  }

  return (
    <div>
      {checklist && checklist.length > 0 && (
        <div className="mb-4 rounded-2xl border border-brand-200 bg-brand-50 p-4 sm:p-5">
          <p className="font-display text-[15px] font-bold text-navy">Diese Unterlagen brauchen wir:</p>
          <ul className="mt-2.5 space-y-1.5 text-[15px] text-ink-800">
            {checklist.map((item) => {
              const hint = getDocHint(item);
              return (
                <li key={item}>
                  <span className="flex gap-2">
                    <span
                      className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                      aria-hidden
                    />
                    <span>
                      {item}
                      {hint && <DocHintToggle hint={hint} />}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-ink-600">
            Einfach mit dem Handy abfotografieren – Scans oder PDFs gehen genauso.
          </p>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={`rounded-lg border-2 px-5 py-6 transition-colors duration-150 ${
          dragging ? "border-navy bg-white" : "border-ink-300 bg-canvas"
        }`}
      >
        <p className="text-base font-semibold text-navy">{label}</p>
        <p className="mt-1 text-sm text-ink-600">
          PDF, JPG, PNG oder HEIC · max. 10 MB pro Datei · höchstens {UPLOAD_LIMITS.maxFiles} Dateien
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={reading}
          className="btn btn-secondary mt-4"
        >
          {reading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
              Dateien werden geladen …
            </>
          ) : (
            "Dateien auswählen"
          )}
        </button>
        <p className="mt-2 hidden text-sm text-ink-600 sm:block">
          oder Dateien hierher ziehen
        </p>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept={UPLOAD_LIMITS.accept}
          onChange={(e) => {
            void addFiles(e.target.files);
            // Zurücksetzen, damit dieselbe Datei nach dem Entfernen erneut
            // gewählt werden kann (sonst feuert change nicht noch einmal).
            e.target.value = "";
          }}
          aria-describedby={shownError ? errorId : undefined}
          // Bedient wird über die Schaltfläche „Dateien auswählen“ – das Feld selbst
          // bleibt aus der Tab-Reihenfolge, sonst gäbe es einen zweiten, unbenannten Stopp.
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        />
      </div>

      {shownError && (
        <p id={errorId} className="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {shownError}
        </p>
      )}

      {files.length > 0 && (
        <ul className="mt-4 space-y-2" aria-label="Ausgewählte Unterlagen">
          {files.map((file, i) => {
            const isPdf = file.name.toLowerCase().endsWith(".pdf");
            const Icon = isPdf ? FileText : ImageIcon;
            return (
              <li
                key={`${file.name}-${file.size}-${i}`}
                className="flex items-center gap-3 rounded-lg border border-line bg-white px-3.5 py-2.5"
              >
                <Icon className="h-5 w-5 shrink-0 text-ink-600" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink-900">{file.name}</span>
                  <span className="block text-sm text-ink-600">{formatBytes(file.size)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-600 transition-colors duration-200 hover:bg-danger-50 hover:text-danger"
                  aria-label={`${file.name} entfernen`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            );
          })}
          <li className="flex items-center gap-2 pt-1 text-sm text-ink-600">
            <Paperclip className="h-3.5 w-3.5" aria-hidden />
            {files.length} {files.length === 1 ? "Datei" : "Dateien"} · {formatBytes(totalBytes)} von{" "}
            {formatBytes(UPLOAD_LIMITS.maxTotalBytes)}
          </li>
        </ul>
      )}
    </div>
  );
}
