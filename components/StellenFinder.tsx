"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import TrackedLink from "@/components/TrackedLink";
import { ladeBezirke } from "@/lib/kennzeichen/daten";
import { SEITE } from "@/lib/kennzeichen/inhalte";
import { gleichnamige, nurPostleitzahl, sucheStelle, type Treffer } from "@/lib/kennzeichen/suche";
import type { Bezirk } from "@/lib/kennzeichen/typen";
import { useToolUsed } from "@/lib/useToolUsed";

/**
 * Große Städte für den Start mit einem Tipp. Als Links ausgegeben, damit sie auch ohne JavaScript
 * und vor dem Laden der Bezirksliste zur Behördenseite führen.
 */
/** Unterpfad der Vorschau auf GitHub Pages – harte Links (ohne next/link) müssen ihn selbst voranstellen. */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const stellenPfad = (slug: string) => `${basePath}/zulassungsstelle/${slug}/`;

const SCHNELL = [
  { slug: "berlin", name: "Berlin" },
  { slug: "hamburg", name: "Hamburg" },
  { slug: "muenchen", name: "München" },
  { slug: "koeln", name: "Köln" },
  { slug: "frankfurt", name: "Frankfurt" },
  { slug: "stuttgart", name: "Stuttgart" },
  { slug: "duesseldorf", name: "Düsseldorf" },
  { slug: "leipzig", name: "Leipzig" },
];

interface Props {
  /** Beschriftung des Suchfelds – auf der Startseite zugleich die Frage des Abschnitts. */
  frage?: string;
  /** Slugs der Stadtseiten (/kfz-zulassung/<slug>/), auf die ein Treffer zusätzlich verlinkt. */
  stadtSeiten?: string[];
  /** Kennung für die Auswertung (Analytics-Feld „position“). */
  position: string;
  /** Beschriftung nur für Screenreader, wenn die Frage schon als Überschrift über dem Feld steht. */
  frageVersteckt?: boolean;
}

/**
 * Zulassungsstellen-Finder: ein Suchfeld für Stadt, Landkreis, Kennzeichenkürzel, Behördenstandort
 * oder eine ganze Suchanfrage („Zulassungsstelle Bremen“). Verzeiht Tippfehler, unterscheidet Stadt
 * und gleichnamigen Landkreis und führt vom Treffer zur Behördenseite und zum Auftrag.
 *
 * Die Bezirksliste (/kennzeichen-daten/bezirke.json) wird erst geladen, wenn jemand das Feld benutzt.
 * Gefunden wird nur, was in den geprüften Behördendaten steht – es wird nichts geraten. Eine
 * Postleitzahl findet Behördenstandorte, nicht den Zuständigkeitsbereich; das steht dabei.
 *
 * Bedienung wie ein Kombinationsfeld: Pfeiltasten, Enter, Escape.
 */
export default function StellenFinder({
  frage = "Wo möchten Sie Ihr Fahrzeug zulassen?",
  stadtSeiten = [],
  position,
  frageVersteckt = false,
}: Props) {
  const benutzt = useToolUsed("stellenfinder");
  const id = useId();
  const [bezirke, setBezirke] = useState<Bezirk[] | null>(null);
  const [ladefehler, setLadefehler] = useState(false);
  const [eingabe, setEingabe] = useState("");
  const [offen, setOffen] = useState(false);
  const [aktiv, setAktiv] = useState(0);
  const [wahl, setWahl] = useState<{ bezirk: Bezirk; ueber: string | null } | null>(null);
  const feld = useRef<HTMLInputElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  const ergebnis = useRef<HTMLDivElement>(null);
  const fokusMit = useRef(false);
  /** false nach dem Verlassen der Seite – dann nichts mehr setzen und nicht mehr weiterleiten. */
  const da = useRef(true);
  useEffect(() => {
    da.current = true;
    return () => {
      da.current = false;
    };
  }, []);

  const lade = useCallback(() => {
    setLadefehler(false);
    ladeBezirke()
      .then((alle) => {
        if (da.current) setBezirke(alle);
      })
      .catch(() => {
        if (da.current) setLadefehler(true);
      });
  }, []);

  const treffer: Treffer[] = useMemo(() => (bezirke ? sucheStelle(bezirke, eingabe, 7) : []), [bezirke, eingabe]);
  const nachbarn = useMemo(() => (bezirke && wahl ? gleichnamige(bezirke, wahl.bezirk) : []), [bezirke, wahl]);

  useEffect(() => setAktiv(0), [eingabe]);

  useEffect(() => {
    liste.current?.querySelector<HTMLElement>(`[data-index="${aktiv}"]`)?.scrollIntoView({ block: "nearest" });
  }, [aktiv]);

  // Nach der Wahl den Fokus aufs Ergebnis legen, nach „Andere suchen“ zurück ins Feld.
  useEffect(() => {
    if (!fokusMit.current) return;
    fokusMit.current = false;
    (wahl ? ergebnis.current : feld.current)?.focus({ preventScroll: false });
  }, [wahl]);

  /** Schnellwahl: Bezirksliste bei Bedarf erst laden; schlägt das fehl, folgt der Browser dem Link. */
  const nimmSchnell = (slug: string) => {
    const waehle = (alle: Bezirk[]) => {
      const b = alle.find((x) => x.slug === slug);
      if (b) nimm(b);
      else window.location.assign(stellenPfad(slug));
    };
    if (bezirke) return waehle(bezirke);
    ladeBezirke()
      .then((alle) => {
        if (!da.current) return;
        setBezirke(alle);
        waehle(alle);
      })
      .catch(() => {
        if (da.current) window.location.assign(stellenPfad(slug));
      });
  };

  const nimm = (bezirk: Bezirk, ueber: string | null = null) => {
    benutzt();
    setOffen(false);
    setEingabe("");
    fokusMit.current = true;
    setWahl({ bezirk, ueber });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOffen(true);
      setAktiv((i) => Math.max(0, Math.min(i + 1, treffer.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktiv((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (treffer[aktiv]) {
        e.preventDefault();
        nimm(treffer[aktiv].bezirk, treffer[aktiv].ueber);
      }
    } else if (e.key === "Escape") {
      setOffen(false);
    }
  };

  if (wahl) {
    const b = wahl.bezirk;
    const codes = b.kuerzel.map((k) => k.code);
    const hatStadtseite = stadtSeiten.includes(b.slug);
    return (
      <div
        ref={ergebnis}
        tabIndex={-1}
        role="group"
        aria-label={`Zulassungsstelle ${b.name}`}
        className="rounded-[var(--radius-control)] border border-line bg-white shadow-elevated p-5 outline-none sm:p-7"
      >
        <p className="text-[0.9375rem] text-ink-600">Ihre Zulassungsstelle</p>
        <h3 className="mt-1 font-display text-[1.3125rem] font-bold leading-tight text-navy sm:text-[1.75rem]">
          Zulassungsstelle {b.name}
        </h3>
        <p className="mt-1.5 text-[1.0625rem] text-ink-600">
          {b.bundesland !== b.name && <>{b.bundesland} · </>}
          Kennzeichen <strong className="font-semibold text-navy">{codes.slice(0, 6).join(", ")}</strong>
          {codes.length > 6 ? " …" : ""}
        </p>
        {wahl.ueber && (
          <p className="mt-1 text-[0.9375rem] text-ink-600">
            Gefunden über: {wahl.ueber}
            {wahl.ueber.startsWith("Standort in") && " – bitte prüfen Sie, ob dies die Behörde Ihres Wohnorts ist."}
          </p>
        )}

        <p className="mt-4 max-w-[38em] leading-relaxed text-ink-700">
          Wir übernehmen Ihren Vorgang bei dieser Behörde mit Ihrer Vollmacht – ohne dass Sie selbst einen Termin
          brauchen. Maßgeblich ist Ihr Hauptwohnsitz, bei Unternehmen der Sitz oder die Niederlassung.
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <TrackedLink
            href="/auftrag/"
            event="cta_click"
            props={{ position: `${position}_auftrag` }}
            className="btn btn-primary whitespace-nowrap"
          >
            Zulassung jetzt beauftragen
          </TrackedLink>
          <TrackedLink
            href={`/zulassungsstelle/${b.slug}/`}
            event="cta_click"
            props={{ position: `${position}_behoerde` }}
            className="btn btn-secondary"
          >
            Adresse, Öffnungszeiten und Termin
          </TrackedLink>
        </div>

        <ul className="mt-5 grid gap-2 text-[0.9375rem]">
          {hatStadtseite && (
            <li>
              <Link href={`/kfz-zulassung/${b.slug}/`} className="link">
                Zulassungsdienst für {b.name}: Ablauf und Preise
              </Link>
            </li>
          )}
          <li>
            <Link href="/rechner/zulassungs-check/" className="link">
              Zulassungs-Check: Vorgang, Unterlagen und ob es selbst online geht
            </Link>
          </li>
          <li>
            <Link href={`${SEITE.pfad}#ort=${encodeURIComponent(b.name)}`} className="link">
              Wunschkennzeichen für {codes[0]} finden
            </Link>
          </li>
        </ul>

        {nachbarn.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-[0.9375rem] text-ink-600">
              Stadt und Landkreis haben hier getrennte Behörden. Wohnen Sie dort, gilt:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {nachbarn.map((n) => (
                <button key={n.slug} type="button" className="kz-chip" onClick={() => nimm(n)}>
                  {n.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-5 text-[0.875rem] leading-relaxed text-ink-600">
          KFZ-Zulassungsprofis ist ein privater Zulassungsdienst und keine Behörde.{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              fokusMit.current = true;
              setWahl(null);
            }}
          >
            Andere Zulassungsstelle suchen
          </button>
        </p>
      </div>
    );
  }

  const q = eingabe.trim();
  const listeOffen = offen && q.length > 0 && bezirke !== null && treffer.length > 0;
  const istPlz = nurPostleitzahl(q);
  const nurUnscharf = treffer.length > 0 && treffer.every((t) => t.unscharf);
  const nichts = bezirke !== null && q.length >= 2 && treffer.length === 0;

  return (
    <div>
      <label htmlFor={`${id}-ort`} className={frageVersteckt ? "sr-only" : "field-label text-[1.0625rem]"}>
        {frage}
      </label>
      <div className="relative">
        <input
          ref={feld}
          id={`${id}-ort`}
          type="text"
          role="combobox"
          aria-expanded={listeOffen}
          aria-controls={`${id}-liste`}
          aria-autocomplete="list"
          aria-activedescendant={listeOffen && treffer[aktiv] ? `${id}-t-${aktiv}` : undefined}
          aria-describedby={`${id}-hilfe`}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="search"
          className="field"
          placeholder="Stadt, Landkreis, Kürzel oder Postleitzahl"
          value={eingabe}
          onChange={(e) => {
            if (!bezirke && !ladefehler) lade();
            benutzt();
            setEingabe(e.target.value.slice(0, 80));
            setOffen(true);
          }}
          onFocus={() => {
            if (!bezirke) lade();
            setOffen(true);
          }}
          onBlur={() => setTimeout(() => setOffen(false), 150)}
          onKeyDown={onKey}
        />
        {listeOffen && (
          <ul
            ref={liste}
            id={`${id}-liste`}
            role="listbox"
            aria-label="Gefundene Zulassungsstellen"
            className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-[21rem] overflow-auto rounded-[var(--radius-control)] border border-line bg-white shadow-elevated py-1"
          >
            {nurUnscharf && (
              <li role="presentation" className="px-4 pb-1 pt-2 text-sm font-medium text-ink-600">
                Meinten Sie …
              </li>
            )}
            {istPlz && (
              <li role="presentation" className="px-4 pb-1 pt-2 text-sm leading-snug text-ink-600">
                Behördenstandorte mit dieser Postleitzahl. Zuständig ist die Behörde Ihres Hauptwohnsitzes.
              </li>
            )}
            {treffer.map((t, i) => (
              <li
                key={t.bezirk.slug}
                id={`${id}-t-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === aktiv}
                className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 border-l-4 px-4 py-2 ${
                  i === aktiv ? "border-brand-600 bg-brand-50" : "border-transparent"
                }`}
                onMouseEnter={() => setAktiv(i)}
                // mousedown statt click: Der Klick käme erst nach dem blur des Felds an.
                onMouseDown={(e) => {
                  e.preventDefault();
                  nimm(t.bezirk, t.ueber);
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-navy">{t.bezirk.name}</span>
                  <span className="block truncate text-sm text-ink-600">
                    {t.ueber ? `${t.ueber} · ` : ""}
                    {t.bezirk.bundesland}
                  </span>
                </span>
                <span className="shrink-0 font-display text-[0.9375rem] font-bold tracking-wide text-navy">
                  {t.bezirk.kuerzel
                    .slice(0, 3)
                    .map((k) => k.code)
                    .join(" · ")}
                  {t.bezirk.kuerzel.length > 3 ? " …" : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Außerhalb der Liste, damit Screenreader die Meldung auch ohne geöffnete Liste hören. */}
      <p className="field-hint font-medium text-navy" role="status">
        {nichts
          ? istPlz
            ? "Zu dieser Postleitzahl kennen wir keinen Behördenstandort. Geben Sie bitte Ihren Wohnort oder Landkreis ein – zuständig ist die Behörde Ihres Hauptwohnsitzes."
            : "Dazu finden wir keine Zulassungsstelle. Versuchen Sie es mit Ihrem Landkreis oder dem Kürzel auf Ihren Kennzeichen."
          : istPlz && treffer.length > 0
            ? "Die Postleitzahl zeigt Behördenstandorte, nicht die Zuständigkeit. Zuständig ist die Behörde Ihres Hauptwohnsitzes."
            : nurUnscharf
              ? "Kein genauer Treffer – die Liste zeigt ähnlich geschriebene Orte. Passt keiner, versuchen Sie es mit Ihrem Landkreis oder dem Kürzel auf Ihren Kennzeichen."
              : ""}
      </p>
      <p id={`${id}-hilfe`} className="field-hint" aria-live="polite">
        {ladefehler ? (
          <>
            Die Liste der Zulassungsstellen konnte nicht geladen werden.{" "}
            <button type="button" className="link" onClick={lade}>
              Noch einmal versuchen
            </button>{" "}
            oder die{" "}
            <Link href="/zulassungsstelle/" className="link">
              Übersicht aller Zulassungsstellen
            </Link>{" "}
            öffnen.
          </>
        ) : (
          "Maßgeblich ist der Ort, an dem das Fahrzeug gemeldet wird – meist Ihr Hauptwohnsitz."
        )}
      </p>

      <ul className="mt-3.5 flex flex-wrap gap-2" aria-label="Häufig gesuchte Städte">
        {SCHNELL.map((b) => (
          <li key={b.slug}>
            <a
              href={stellenPfad(b.slug)}
              className="kz-chip"
              onClick={(e) => {
                e.preventDefault();
                nimmSchnell(b.slug);
              }}
            >
              {b.name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
