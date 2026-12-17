import type { InputHTMLAttributes, ReactNode } from "react";
import { AlertCircle } from "lucide-react";

/** Bausteine des Auftragsformulars: Feld mit Beschriftung, Fehlermeldung und Auswahlzeile. */

/** Bringt ein Element sofort in die Bildmitte und setzt den Fokus darauf (die Seite scrollt sonst weich). */
export function zeigeElement(el: HTMLElement | null) {
  el?.scrollIntoView({ block: "center", behavior: "instant" });
  el?.focus({ preventScroll: true });
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {message}
    </p>
  );
}

interface TextfeldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  id: string;
  label: string;
  /** Zusatz hinter der Beschriftung, z. B. „freiwillig“. */
  zusatz?: string;
  hinweis?: ReactNode;
  fehler?: string;
  onWert: (wert: string) => void;
}

/** Textfeld, dessen Fehlermeldung direkt darunter steht und für Screenreader verknüpft ist. */
export function Textfeld({ id, label, zusatz, hinweis, fehler, onWert, className = "", ...rest }: TextfeldProps) {
  const beschreibung = [hinweis && `hint-${id}`, fehler && `err-${id}`].filter(Boolean).join(" ");
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
        {rest.required && " *"}
        {zusatz && <span className="font-normal text-ink-600"> ({zusatz})</span>}
      </label>
      <input
        id={id}
        name={id}
        className="field scroll-mt-28"
        onChange={(e) => onWert(e.target.value)}
        aria-invalid={!!fehler}
        aria-describedby={beschreibung || undefined}
        {...rest}
      />
      {hinweis && (
        <p id={`hint-${id}`} className="field-hint">
          {hinweis}
        </p>
      )}
      <FieldError id={`err-${id}`} message={fehler} />
    </div>
  );
}

/** Große Auswahlzeile mit Radio- oder Ankreuzfeld; die ganze Fläche ist antippbar. */
export function Auswahlzeile({
  typ,
  name,
  id,
  checked,
  onChange,
  titel,
  preis,
  children,
  fehler = false,
  beschriebenDurch,
}: {
  typ: "radio" | "checkbox";
  name: string;
  id: string;
  checked: boolean;
  onChange: (an: boolean) => void;
  titel: ReactNode;
  /** Aufpreis, fertig formatiert mit Pluszeichen. */
  preis?: string;
  children?: ReactNode;
  fehler?: boolean;
  beschriebenDurch?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-[3.25rem] cursor-pointer items-start gap-3 rounded-lg border px-4 py-3.5 transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600 ${
        fehler ? "border-danger bg-danger-50" : "border-ink-300 bg-white hover:border-navy has-[:checked]:border-navy has-[:checked]:bg-canvas"
      }`}
    >
      <input
        id={id}
        name={name}
        type={typ}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-invalid={fehler || undefined}
        aria-describedby={beschriebenDurch}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer scroll-mt-28 accent-navy"
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-[15px] font-semibold text-navy">{titel}</span>
          {preis && <span className="text-[15px] font-bold tabular-nums text-navy">{preis}</span>}
        </span>
        {children && <span className="mt-0.5 block text-sm leading-snug text-ink-600">{children}</span>}
      </span>
    </label>
  );
}
