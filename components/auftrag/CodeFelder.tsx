"use client";

import { useState, type ReactNode } from "react";
import { Camera, Loader2 } from "lucide-react";
import { DocHintToggle, getDocHint } from "../DocHint";
import Haken from "../ui/Haken";
import { FieldError } from "./Felder";
import { codeFeldName, codeNormal, fotoVerkleinern, type CodeArt, type CodeEingabe, type CodeFeld, type CodeWerte } from "@/lib/codes";
import { UPLOAD_LIMITS, fehlerText, formatBytes, imSpeicherHalten, validateFiles } from "@/lib/order";

const scheinHinweis = getDocHint("Zulassungsbescheinigung Teil I");

interface Props {
  felder: CodeFeld[];
  werte: CodeWerte;
  onWert: (art: CodeArt, eingabe: CodeEingabe) => void;
  fehler: Partial<Record<CodeArt, string>>;
  /** Meldet, solange ein gewähltes Foto noch eingelesen wird. */
  onBusy: (art: CodeArt, busy: boolean) => void;
  /** Felder, die beim Fahrzeug entfallen: nur der Zusatz bleibt stehen. */
  ausgelassen?: CodeArt[];
  /** Ausnahme direkt unter dem Feld, zu dem sie gehört. */
  zusatz?: Partial<Record<CodeArt, ReactNode>>;
}

/**
 * Je Code ein Foto oder die eingetippten Zeichen (lib/codes.ts). Bewusst ohne Bildvorschau: Name und Größe genügen zur
 * Kontrolle, und Sicherheitscodes sollen nicht groß auf dem Bildschirm stehen.
 */
export default function CodeFelder({ felder, werte, onWert, fehler, onBusy, ausgelassen = [], zusatz = {} }: Props) {
  if (felder.length === 0) return null;
  return (
    <div className="mt-4 grid">
      {felder.map((feld) =>
        ausgelassen.includes(feld.art) ? (
          <div key={feld.art} className="border-t border-line py-2">
            {zusatz[feld.art]}
          </div>
        ) : (
          <CodeZeile
            key={feld.art}
            feld={feld}
            eingabe={werte[feld.art] ?? { text: "", datei: null }}
            onWert={(e) => onWert(feld.art, e)}
            fehler={fehler[feld.art]}
            onBusy={(b) => onBusy(feld.art, b)}
            zusatz={zusatz[feld.art]}
          />
        )
      )}
    </div>
  );
}

function CodeZeile({
  feld,
  eingabe,
  onWert,
  fehler,
  onBusy,
  zusatz,
}: {
  feld: CodeFeld;
  eingabe: CodeEingabe;
  onWert: (e: CodeEingabe) => void;
  fehler?: string;
  onBusy: (busy: boolean) => void;
  zusatz?: ReactNode;
}) {
  const [liest, setLiest] = useState(false);
  const [dateiFehler, setDateiFehler] = useState("");
  const id = codeFeldName(feld.art);
  const fin = feld.art === "fin";
  const meldung = dateiFehler || fehler;
  const stand = fin ? codeNormal("fin", eingabe.text).length : 0;

  async function waehle(datei: File | undefined) {
    setDateiFehler("");
    if (!datei) return;
    const ungueltig = validateFiles([datei]);
    if (ungueltig) {
      setDateiFehler(ungueltig);
      return;
    }
    setLiest(true);
    onBusy(true);
    try {
      const gelesen = await fotoVerkleinern(await imSpeicherHalten(datei));
      onWert({ ...eingabe, datei: gelesen });
    } catch (e) {
      setDateiFehler(`Das Foto ließ sich nicht lesen (${fehlerText(e)}). Bitte noch einmal wählen oder die Zeichen eintippen.`);
    } finally {
      setLiest(false);
      onBusy(false);
    }
  }

  return (
    <div
      role="group"
      aria-labelledby={`titel-${id}`}
      className={`code-zeile ${meldung ? "-mx-3 rounded-xl bg-danger-50 px-3" : ""}`}
    >
      <div className="min-w-0">
        <div className="text-base font-semibold text-navy">
          <span id={`titel-${id}`}>{feld.name}</span>
          {feld.art === "schein" && scheinHinweis && <DocHintToggle hint={scheinHinweis} />}
        </div>
        <p id={`hint-${id}`} className="mt-0.5 text-[0.875rem] leading-snug text-ink-600">
          {feld.hilfe}
        </p>
      </div>
      {/* Foto oder Eintippen in einer Zeile; nur auf sehr schmalen Handys bekommt die Fahrgestellnummer die ganze Breite. */}
      <div className="min-w-0">
        <div className={`grid gap-2 ${fin ? "min-[350px]:grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-[auto_minmax(0,1fr)]"}`}>
          <label
            className={`btn btn-secondary cursor-pointer gap-1.5 px-3 text-[15px] has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600 ${
              liest ? "pointer-events-none opacity-70" : ""
            }`}
          >
            {liest ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Camera className="h-5 w-5" aria-hidden />}
            {liest ? (
              "Liest …"
            ) : (
              "Foto"
            )}
            <input
              type="file"
              accept={UPLOAD_LIMITS.accept}
              className="sr-only"
              aria-label={`${feld.name}: Foto wählen`}
              aria-describedby={`hint-${id}`}
              disabled={liest}
              onChange={(e) => {
                const datei = e.target.files?.[0];
                e.target.value = "";
                void waehle(datei);
              }}
            />
          </label>
          <input
            id={id}
            name={id}
            type="text"
            className="field scroll-mt-28 px-3 font-mono tracking-wider placeholder:font-sans placeholder:tracking-normal"
            placeholder={`${feld.laenge} Zeichen`}
            aria-label={`${feld.name}: ${feld.laenge} Zeichen eintippen`}
            aria-invalid={!!meldung}
            aria-describedby={[`hint-${id}`, meldung && `err-${id}`, fin && stand > 0 && `stand-${id}`].filter(Boolean).join(" ")}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize={fin ? "characters" : "none"}
            spellCheck={false}
            maxLength={feld.laenge + (fin ? 6 : 2)}
            value={eingabe.text}
            onChange={(e) => onWert({ ...eingabe, text: e.target.value })}
          />
        </div>
        {fin && stand > 0 && (
          <p id={`stand-${id}`} className={`mt-1.5 text-sm tabular-nums ${stand === feld.laenge ? "font-semibold text-navy" : "text-ink-600"}`}>
            {stand} von {feld.laenge}
          </p>
        )}
        {eingabe.datei && (
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-800">
            <Haken className="h-5 w-5 translate-y-1" />
            <span className="min-w-0 break-all">
              Foto gewählt <span className="text-ink-600">({formatBytes(eingabe.datei.size)})</span>
            </span>
            <button type="button" className="link inline-flex min-h-11 items-center" onClick={() => onWert({ ...eingabe, datei: null })}>
              Entfernen
            </button>
          </p>
        )}
        <FieldError id={`err-${id}`} message={meldung} />
        {zusatz}
      </div>
    </div>
  );
}
