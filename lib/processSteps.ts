/**
 * Die 7 Schritte des Zulassungsablaufs.
 * Datenquelle für die Ablaufliste auf /ablauf/ (components/ProcessTimeline.tsx).
 */
import { ZEIT } from "@/lib/betrieb";
import { STRIPE_ENABLED } from "@/lib/payment";
export const processSteps = [
  {
    title: "Dienstleistung auswählen",
    text: "Neuzulassung, Ummeldung, Abmeldung oder mehr – Sie wählen die passende Leistung und sehen sofort, welche Unterlagen benötigt werden.",
  },
  {
    title: "Daten eingeben & Dokumente hochladen",
    text: "Fahrzeug- und Kontaktdaten eintragen, Unterlagen als Foto oder Scan übermitteln – per Formular oder bequem über WhatsApp.",
  },
  {
    title: "Auftrag digital bestätigen",
    text: `${STRIPE_ENABLED ? "Privatkunden bezahlen den Festpreis im Online-Formular direkt bei der Bestellung, Gewerbekunden erhalten unsere Festpreis-Bestätigung." : "Sie erhalten unsere Festpreis-Bestätigung."} Bei Zulassungen bestätigen Sie einmalig digital Ihre Identität und signieren die Vollmacht qualifiziert elektronisch – den Link schicken wir Ihnen. Danach legen wir los.`,
  },
  {
    title: "Wir prüfen Ihre Unterlagen",
    text: "Ihre persönliche Ansprechperson kontrolliert alles auf Vollständigkeit und klärt offene Punkte direkt mit Ihnen.",
  },
  {
    title: "Zulassung wird durchgeführt",
    text: "Wir führen den Vorgang bei der zuständigen Zulassungsbehörde durch – digital über das i-Kfz-Verfahren oder, wo nötig, persönlich vor Ort.",
  },
  {
    title: "Kennzeichen & Dokumente kommen zu Ihnen",
    text: `Fertige Papiere und geprägte, gesiegelte Kennzeichen werden versichert versendet oder – regional – persönlich vorbeigebracht. Neue Kennzeichenschilder brauchen per Post meist ${ZEIT.kennzeichen}.`,
  },
  {
    title: "Fertig – ohne einen einzigen Behördengang",
    text: `Sie erhalten die Abschlussbestätigung. Bei Abmeldungen ist das oft schon ${ZEIT.abmeldung} der Fall.`,
  },
] as const;
