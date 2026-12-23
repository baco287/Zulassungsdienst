import { papiere, PAPIERE_JE_VORGANG, type Ausschnitt, type PapierBlatt, type PapierId } from "@/lib/papiere";

/**
 * Erkennungshilfe: Fahrzeugschein und Fahrzeugbrief als Muster, mit Zahlen auf dem Blatt und
 * vergrößerten Ausschnitten daneben. Beide Papiere sind 21 cm breit; stehen sie nebeneinander,
 * haben sie deshalb denselben Maßstab.
 *
 * Die Aufteilung richtet sich nach der Breite des Behälters, nicht des Fensters (Klassen .papiere-*
 * in app/globals.css). Texte und Lagen: lib/papiere.ts.
 */

const basis = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/papiere/`;
const quellen = (b: PapierBlatt, art: "avif" | "webp") =>
  `${basis}${b.bild}-klein.${art} ${b.stufen[0]}w, ${basis}${b.bild}-gross.${art} ${b.stufen[1]}w`;

/** Dasselbe Bild, so vergrößert und verschoben, dass nur der Ausschnitt zu sehen ist. */
function Lupe({ blatt, a }: { blatt: PapierBlatt; a: Ausschnitt }) {
  const seiten = (a.b * blatt.breite) / (a.h * blatt.hoehe);
  return (
    <span className={`papiere-lupe${seiten < 1 ? " papiere-lupe-hoch" : ""}`} style={{ aspectRatio: seiten.toFixed(3) }} aria-hidden>
      <picture>
        <source type="image/avif" srcSet={`${basis}${blatt.bild}-gross.avif`} />
        <img
          src={`${basis}${blatt.bild}-gross.webp`}
          alt=""
          width={blatt.breite}
          height={blatt.hoehe}
          loading="lazy"
          decoding="async"
          style={{
            width: `${(10000 / a.b).toFixed(2)}%`,
            left: `${((-a.x / a.b) * 100).toFixed(2)}%`,
            top: `${((-a.y / a.h) * 100).toFixed(2)}%`,
          }}
        />
      </picture>
    </span>
  );
}

const ALLE: { id: PapierId; marke?: string; noetig?: boolean }[] = [{ id: "schein" }, { id: "brief" }];

export default function PapiereErkennen({
  vorgang,
  titel = "So erkennen Sie Ihre Papiere",
  text,
  id = "papiere-erkennen",
}: {
  /** Leistung (slug): zeigt, welches Papier dieser Vorgang braucht. */
  vorgang?: string;
  titel?: string;
  text?: string;
  id?: string;
}) {
  const jeVorgang = vorgang ? PAPIERE_JE_VORGANG[vorgang] : undefined;
  const auswahl = jeVorgang?.papiere ?? ALLE;
  const einleitung = text ?? jeVorgang?.text;

  return (
    <div className="papiere scroll-mt-24" id={id}>
      <div className={`papiere-raster${auswahl.length === 1 ? " papiere-raster-eins" : ""}`}>
        <div className="papiere-kopf">
          <h2 className="font-display text-2xl font-bold text-ink-900">{titel}</h2>
          {einleitung && <p className="mt-3 leading-relaxed text-ink-700">{einleitung}</p>}
        </div>
        {auswahl.map(({ id: papierId, marke, noetig }) => {
          const p = papiere[papierId];
          let nummer = 0;
          return (
            <section key={p.id} className={`papiere-papier papiere-papier-${p.id}`} aria-label={p.titel}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h3 className="font-display text-xl font-bold text-ink-900">{p.titel}</h3>
                {marke && (
                  <p
                    className={`rounded-md px-2.5 py-1 font-display text-sm font-semibold leading-tight ${
                      noetig ? "bg-brand-600 text-white" : "border border-ink-300 text-ink-700"
                    }`}
                  >
                    {marke}
                  </p>
                )}
                <p className="basis-full leading-relaxed text-ink-700">{p.text}</p>
              </div>
              {p.blaetter.map((b) => {
                const merkmale = b.merkmale.map((m) => ({ ...m, nr: ++nummer }));
                return (
                  <div key={b.bild} className="papiere-blatt">
                    <figure>
                      <div className="relative" style={{ aspectRatio: `${b.breite} / ${b.hoehe}` }}>
                        <picture>
                          <source type="image/avif" srcSet={quellen(b, "avif")} sizes="(min-width: 1024px) 39rem, 94vw" />
                          <img
                            src={`${basis}${b.bild}-gross.webp`}
                            srcSet={quellen(b, "webp")}
                            sizes="(min-width: 1024px) 39rem, 94vw"
                            width={b.breite}
                            height={b.hoehe}
                            alt={b.alt}
                            loading="lazy"
                            decoding="async"
                            className="papiere-bild"
                          />
                        </picture>
                        {merkmale.map((m) => (
                          <span key={m.nr} className="papiere-nr papiere-nr-bild" style={{ left: `${m.x.toFixed(2)}%`, top: `${m.y.toFixed(2)}%` }} aria-hidden>
                            {m.nr}
                          </span>
                        ))}
                      </div>
                      {p.blaetter.length > 1 && <figcaption className="mt-2 text-sm text-ink-600">{b.name}</figcaption>}
                    </figure>
                    <ol className="papiere-merkmale" start={merkmale[0].nr}>
                      {merkmale.map((m) => (
                        <li key={m.nr}>
                          <span className="papiere-nr" aria-hidden>
                            {m.nr}
                          </span>
                          <p className="leading-relaxed text-ink-700">
                            <strong className="block font-display text-ink-900">{m.titel}</strong> {m.text}
                          </p>
                          <Lupe blatt={b} a={m.lupe} />
                        </li>
                      ))}
                    </ol>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      <p className="mt-8 max-w-[62ch] text-sm leading-relaxed text-ink-600">
        Gezeichnet nach den Mustern der Fahrzeug-Zulassungsverordnung (Anlage 6 und 8). Namen, Nummern und Codes sind erfunden.
      </p>
    </div>
  );
}
