import Link from "next/link";
import { FileCheck2, MapPin, MessagesSquare, ReceiptEuro, ShieldCheck, type LucideIcon } from "lucide-react";
import { vertrauen } from "@/lib/homepage";

/** Zeichen in der Reihenfolge der Zusagen (lib/homepage.ts → vertrauen.items). */
const ZEICHEN: LucideIcon[] = [MapPin, FileCheck2, ReceiptEuro, MessagesSquare, ShieldCheck];

/**
 * Zusagen direkt unter dem Kopf: fünf belegbare Eigenschaften mit Linienzeichen, darunter die
 * Betreiberangabe. Bewusst ohne Sterne, Siegel oder Zahlen.
 */
export default function TrustBar() {
  return (
    <section className="border-b border-line bg-white" aria-labelledby="trust-title">
      <div className="container-page py-8 lg:py-9">
        <h2 id="trust-title" className="sr-only">
          Darauf können Sie sich verlassen
        </h2>
        <ul className="zusagen">
          {vertrauen.items.map(({ title, text }, i) => {
            const Zeichen = ZEICHEN[i] ?? ShieldCheck;
            return (
              <li key={title}>
                <Zeichen strokeWidth={1.75} aria-hidden />
                <span>
                  <strong className="block text-[0.96875rem] font-bold leading-snug text-navy">{title}</strong>
                  <span className="mt-0.5 block text-[0.875rem] leading-snug text-ink-600">{text.replace("E-Mail", "E‑Mail")}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-7 border-t border-line pt-5 text-[0.875rem] leading-relaxed text-ink-600">
          {vertrauen.betreiber}{" "}
          <Link href="/ueber-uns/" className="link inline-block py-0.5">
            Über uns
          </Link>
        </p>
      </div>
    </section>
  );
}
