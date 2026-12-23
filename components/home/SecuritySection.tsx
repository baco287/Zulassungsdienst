import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import Haken from "@/components/ui/Haken";
import { sicherheit } from "@/lib/homepage";

/** Kompakte Sicherheitssektion unter „Warum“, ohne erfundene Siegel oder Zertifikate. */
export default function SecuritySection() {
  return (
    <section id="sicherheit" className="bg-white pb-14 pt-5 sm:pb-16 lg:pb-24 lg:pt-7" aria-labelledby="sicherheit-title">
      <div className="container-page">
        <div data-ein className="grid gap-x-14 gap-y-6 rounded-3xl bg-brand-50 p-6 sm:p-9 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:p-12">
          <div>
            <span className="symbol bg-white">
              <LockKeyhole strokeWidth={1.75} aria-hidden />
            </span>
            <h2 id="sicherheit-title" className="mt-4 text-[1.5rem] leading-snug text-navy sm:text-[1.75rem]">
              {sicherheit.title}
            </h2>
            <Link href={sicherheit.cta.href} className="link mt-2 inline-flex min-h-11 items-center">
              {sicherheit.cta.label}
            </Link>
          </div>
          <ul className="grid content-start gap-x-8 gap-y-3.5 sm:grid-cols-2 *:last:sm:col-span-2">
            {sicherheit.punkte.map(({ text }) => (
              <li key={text} className="flex items-start gap-3 text-[1rem] leading-snug text-ink-700">
                <Haken className="mt-px h-5 w-5" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
