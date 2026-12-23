import Titel from "@/components/ui/Titel";
import Image from "next/image";
import Link from "next/link";
import PapiereErkennen from "./PapiereErkennen";
import Reveal from "./Reveal";
import type { ContentSection } from "@/lib/serviceContent";
import Haken from "@/components/ui/Haken";

/** Erzeugt stabile Anker-IDs aus Abschnittsüberschriften. */
export function headingId(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function TableOfContents({ sections }: { sections: ContentSection[] }) {
  if (sections.length < 3) return null;
  return (
    <nav aria-label="Inhaltsverzeichnis" className="kasten">
      <p className="font-display text-sm font-bold text-ink-600">Inhalt</p>
      <ol className="mt-3 space-y-0.5 text-sm">
        {sections.map((section, i) => (
          <li key={section.heading}>
            <a
              href={`#${headingId(section.heading)}`}
              className="flex gap-2 py-1 text-ink-700 transition-colors duration-200 hover:text-brand-700 hover:underline"
            >
              <span className="font-semibold text-brand-700">{i + 1}.</span>
              {section.heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Rendert Inhaltsabschnitte (H2, Absätze, Liste, Tabelle, Bild). */
export default function ContentSections({ sections }: { sections: ContentSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <Reveal key={section.heading}>
          <section id={headingId(section.heading)} className="scroll-mt-24">
            <h2 className="font-display text-2xl font-bold text-ink-900"><Titel text={section.heading} /></h2>
            {section.paragraphs.map((para) => (
              <p key={para.slice(0, 60)} className="mt-4 leading-relaxed text-ink-700">
                {para}
              </p>
            ))}
            {section.list && (
              <ul className="mt-4 space-y-2.5">
                {section.list.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-ink-700">
                    <Haken className="mt-0.5 h-5 w-5" />
                    {item}
                  </li>
                ))}
              </ul>
            )}
            {section.table && (
              <div className="mt-5 overflow-x-auto border-t-[5px] border-feld" tabIndex={0} role="region" aria-label={section.heading ? `Tabelle: ${section.heading}` : "Tabelle"}>
                <table role="table" className="stapel w-full min-w-[36rem] border-collapse text-sm">
                  <thead role="rowgroup">
                    <tr role="row" className="bg-ink-50 text-left">
                      {section.table.headers.map((h) => (
                        <th key={h} role="columnheader" scope="col" className="px-4 py-3 font-display font-semibold text-ink-800">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {section.table.rows.map((row, ri) => {
                      const href = section.table?.rowLinks?.[ri];
                      return (
                        <tr role="row" key={row.join("|")} className="border-t border-ink-200">
                          {row.map((cell, ci) => (
                            <td
                              key={`${row[0]}-${ci}`}
                              role="cell"
                              data-spalte={section.table?.headers[ci]}
                              data-eigen={ci > 0 && /KFZ-Zulassungsprofis|Zulassungsdienst/.test(section.table?.headers[ci] ?? "") ? "" : undefined}
                              className={`px-4 py-3 align-top ${
                                ci === 0
                                  ? "font-medium text-ink-800"
                                  : ci === row.length - 1
                                    ? "font-semibold text-brand-700"
                                    : "text-ink-600"
                              }`}
                            >
                              {ci === 0 && href ? (
                                <Link href={href} className="underline underline-offset-2 hover:text-brand-800">
                                  {cell}
                                </Link>
                              ) : (
                                cell
                              )}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {section.links && section.links.length > 0 && (
              <ul className="mt-4 space-y-2 text-sm">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {section.image && (
              <figure className="mt-5 overflow-hidden rounded-2xl border border-ink-200 bg-white">
                <Image
                  src={section.image.src}
                  alt={section.image.alt}
                  width={1264}
                  height={848}
                  className="h-auto w-full"
                  sizes="(min-width: 768px) 720px, 100vw"
                />
                {section.image.caption && (
                  <figcaption className="p-4 text-sm leading-relaxed text-ink-600">{section.image.caption}</figcaption>
                )}
              </figure>
            )}
            {section.papiere && (
              <div className="mt-10">
                <PapiereErkennen titel="Fahrzeugschein und Fahrzeugbrief im Vergleich" />
              </div>
            )}
          </section>
        </Reveal>
      ))}
    </>
  );
}

/** Kasten mit offiziellen Quellen. */
export function SourceList({ sources }: { sources?: { label: string; href: string }[] }) {
  if (!sources || sources.length === 0) return null;
  return (
    <section className="kasten">
      <h2 className="font-display text-sm font-bold text-ink-600">Offizielle Quellen</h2>
      <ul className="mt-3 space-y-0.5 text-sm">
        {sources.map((source) => (
          <li key={source.href}>
            <a
              href={source.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block py-1 text-brand-700 underline underline-offset-2 hover:text-brand-800 hover:decoration-2"
            >
              {source.label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
