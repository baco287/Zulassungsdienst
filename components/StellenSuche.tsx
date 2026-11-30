import Link from "next/link";
import { MapPin } from "lucide-react";

export interface StellenEintrag {
  slug: string;
  stadt: string;
  bundesland: string;
  kuerzel: string[];
  behoerde: string;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");

/**
 * Übersicht aller Zulassungsstellen, nach Bundesland gegliedert. Reines HTML ohne
 * JavaScript – die Suche übernimmt der Zulassungsstellen-Finder darüber
 * (components/StellenFinder.tsx).
 */
export default function StellenSuche({ stellen }: { stellen: StellenEintrag[] }) {
  const map = new Map<string, StellenEintrag[]>();
  for (const z of stellen) {
    const list = map.get(z.bundesland) ?? [];
    list.push(z);
    map.set(z.bundesland, list);
  }
  const groups = [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "de"))
    .map(([land, list]) => [land, list.sort((a, b) => a.stadt.localeCompare(b.stadt, "de"))] as const);

  return (
    <div>
      <h2 className="font-display text-[1.375rem] font-bold leading-snug text-navy">
        Alle {stellen.length} Zulassungsstellen nach Bundesland
      </h2>
      <nav aria-label="Bundesländer" className="mt-5 flex flex-wrap gap-2">
        {groups.map(([land, list]) => (
          <a
            key={land}
            href={`#land-${norm(land).replace(/[^a-z0-9]+/g, "-")}`}
            className="rounded-md border border-ink-200 bg-white px-3 py-1 text-sm text-ink-700 hover:border-brand-400 hover:text-brand-800"
          >
            {land} <span className="text-ink-400">({list.length})</span>
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-10">
        {groups.map(([land, list]) => (
          <section key={land} id={`land-${norm(land).replace(/[^a-z0-9]+/g, "-")}`} className="scroll-mt-24">
            <h3 className="font-display text-xl font-bold text-ink-900">{land}</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((z) => (
                <li key={z.slug}>
                  <Link
                    href={`/zulassungsstelle/${z.slug}/`}
                    className="group flex h-full gap-3 border-t-2 border-navy pt-4 pb-2"
                  >
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
                    <span>
                      <span className="block font-display font-semibold text-ink-900 group-hover:text-brand-800">
                        Zulassungsstelle {z.stadt}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink-600">{z.kuerzel.join(", ")}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
