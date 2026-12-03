/**
 * Bilderanleitung „Auto online zulassen mit KFZ-Zulassungsprofis“ – Schritt für Schritt.
 *
 * Gemeinsame Datenquelle für die Seite /anleitung und die daraus erzeugte PDF
 * (scripts/build-anleitung-pdf.sh). WICHTIG zum Ablauf: KFZ-Zulassungsprofis prägt
 * und versendet KEINE Kennzeichen – die Schilder lässt der Kunde selbst bei
 * einem lokalen Schildermacher prägen (wir empfehlen einen in der Nähe).
 */

import { ZEIT } from "@/lib/betrieb";
import { ERSTATTUNG_KURZ, STRIPE_ENABLED } from "@/lib/payment";

export interface AnleitungStep {
  title: string;
  /** Kurze Einordnung: wie lange, wer. */
  meta: string;
  text: string;
  bullets?: string[];
  tip?: string;
  image: { src: string; alt: string };
}

export const anleitungSteps: AnleitungStep[] = [
  {
    title: "Leistung wählen und Auftrag starten",
    meta: "ca. 2 Minuten · Sie",
    text: "Wählen Sie im Online-Auftrag, was erledigt werden soll – Neuzulassung, Umschreibung, Ummeldung oder Abmeldung – und geben Sie Ihre Postleitzahl und Kontaktdaten an. Lieber per Chat? Schreiben Sie uns einfach bei WhatsApp, wir fragen alles Nötige kurz ab.",
    tip: "Kein Kundenkonto, keine Registrierung – der Auftrag ist in zwei Minuten abgeschickt.",
    image: {
      src: "/images/anleitung-auftrag-handy.webp",
      alt: "Hände halten ein Smartphone mit dem geöffneten Online-Auftragsformular",
    },
  },
  {
    title: "Unterlagen abfotografieren",
    meta: "ca. 5 Minuten · Sie",
    text: "Fotografieren Sie Ihre Unterlagen mit dem Handy und laden Sie die Bilder hoch oder senden Sie sie im Chat. Scans oder PDFs gehen genauso. Für den Start genügen Fotos – Originale brauchen wir nur, wenn die Behörde sie ausdrücklich verlangt.",
    bullets: [
      "Zulassungsbescheinigung Teil I (Fahrzeugschein) und Teil II (Fahrzeugbrief) – beim Neuwagen das CoC-Papier",
      "eVB-Nummer Ihrer Kfz-Versicherung (7-stelliger Code, kommt per E-Mail oder SMS)",
      "Personalausweis oder Reisepass (Vorder- und Rückseite)",
      "Bankverbindung für das SEPA-Mandat der Kfz-Steuer",
      "Beim Gebrauchtwagen zusätzlich: HU-Nachweis und Kaufvertrag",
    ],
    image: {
      src: "/images/unterlagen-foto.webp",
      alt: "Smartphone fotografiert die Zulassungsbescheinigung am Küchentisch",
    },
  },
  {
    title: "Sicherheitscodes freilegen",
    meta: "ca. 2 Minuten · Sie",
    text: "Für die Online-Zulassung benötigen wir die verdeckten Sicherheitscodes: das versiegelte Codefeld auf dem Fahrzeugschein (Teil I) und das Sicherheitsfeld im Fahrzeugbrief (Teil II). Bei Umschreibung oder Abmeldung eines zugelassenen Fahrzeugs zusätzlich die Codes unter den Stempelplaketten der Kennzeichen. Siegel bzw. Plakette vorsichtig abziehen und den Code gut lesbar fotografieren.",
    tip: "Erst freilegen, wenn wir Ihnen das Go geben – ein freigelegter Code entwertet das Dokument. Wir sagen Ihnen genau, welche Felder für Ihren Vorgang nötig sind.",
    image: {
      src: "/images/sicherheitscode-zb1.webp",
      alt: "Freigelegtes Sicherheitscode-Feld auf der Zulassungsbescheinigung Teil I",
    },
  },
  {
    title: STRIPE_ENABLED
      ? "Identität bestätigen, Vollmacht signieren"
      : "Festpreis bestätigen, Identität bestätigen, Vollmacht signieren",
    meta: "einige Minuten · Sie",
    text: `${STRIPE_ENABLED ? "Wir prüfen Ihre Unterlagen auf Vollständigkeit." : "Wir prüfen Ihre Unterlagen auf Vollständigkeit und senden Ihnen die verbindliche Festpreis-Bestätigung."} Für die Vollmacht schreibt das Gesetz eine qualifizierte elektronische Signatur vor (§ 38 FZV): Sie bestätigen einmalig digital Ihre Identität mit Ihrem Ausweis und unterschreiben – den Link dazu schicken wir Ihnen. Damit dürfen wir den Vorgang für Sie bei der Behörde durchführen.`,
    tip: STRIPE_ENABLED
      ? `Bei der Online-Bestellung haben Sie den Festpreis bereits bezahlt. ${ERSTATTUNG_KURZ}`
      : "Bis hierhin ist alles unverbindlich und kostenlos. Der Auftrag entsteht erst mit Ihrer Bestätigung.",
    image: {
      src: "/images/anleitung-vollmacht-unterschrift.webp",
      alt: "Finger unterschreibt eine digitale Vollmacht auf dem Smartphone",
    },
  },
  {
    title: "Wir führen die Zulassung durch",
    meta: `${ZEIT.zulassung} · KFZ-Zulassungsprofis`,
    text: "Jetzt übernehmen wir: Wir wickeln Ihren Vorgang digital bei der zuständigen Zulassungsbehörde ab. Sobald die Zulassung steht, erhalten Sie von uns Ihre zugeteilte Kennzeichen-Kombination und – bei der Online-Zulassung – den vorläufigen Zulassungsnachweis, mit dem Sie bereits fahren dürfen.",
    tip: `Abmeldungen sind meist ${ZEIT.abmeldung} erledigt – Sie erhalten die Abmeldebestätigung per E-Mail, und die Anleitung endet für Sie hier.`,
    image: {
      src: "/images/anleitung-zulassung-erledigt.webp",
      alt: "Laptop mit Bestätigungsanzeige neben Fahrzeugpapieren auf einem Schreibtisch",
    },
  },
  {
    title: "Kennzeichen beim Schildermacher prägen lassen",
    meta: "ca. 10 Minuten · Sie, vor Ort",
    text: "Mit Ihrer Kennzeichen-Kombination gehen Sie zu einem Schildermacher in Ihrer Nähe – wir empfehlen Ihnen gern einen. Die Schilder werden in wenigen Minuten geprägt; Sie zahlen sie direkt dort. So sparen Sie Versandzeit und halten Ihre Kennzeichen noch am selben Tag in der Hand.",
    bullets: [
      "Kosten: in der Regel ca. 20–35 € pro Kennzeichenpaar",
      "Mitbringen: die zugeteilte Kombination (wir senden sie Ihnen) – manche Prägestellen möchten zusätzlich den Zulassungsnachweis sehen",
    ],
    image: {
      src: "/images/anleitung-schildermacher.webp",
      alt: "Frisch geprägtes Kennzeichen wird aus der Prägemaschine eines Schildermachers genommen",
    },
  },
  {
    title: "Plaketten aufkleben und Papiere ablegen",
    meta: "ca. 5 Minuten · Sie",
    text: "Ihre Stempelplaketten (das Landessiegel für beide Kennzeichen, beim Pkw dazu die HU-Plakette fürs hintere Schild) und die neue Zulassungsbescheinigung Teil I erhalten Sie per Post. Plaketten an der markierten Stelle auf die Kennzeichen kleben, Schilder montieren – fertig. Den Fahrzeugschein ins Auto, den Fahrzeugbrief sicher zu Hause aufbewahren.",
    tip: "Bis die Plaketten da sind, fahren Sie mit dem vorläufigen Zulassungsnachweis im Inland – wie lange er gilt, steht auf dem Nachweis selbst.",
    image: {
      src: "/images/anleitung-plakette-aufkleben.webp",
      alt: "Hände kleben die Stempelplakette auf ein neues Kennzeichen",
    },
  },
  {
    title: "Losfahren",
    meta: "Geschafft",
    text: "Kennzeichen montiert, Plaketten drauf, Fahrzeugschein an Bord: Ihr Auto ist zugelassen – ohne einen einzigen Behördengang. Bei Fragen bleibt Ihre Ansprechperson per WhatsApp erreichbar, auch nach Abschluss.",
    image: {
      src: "/images/anleitung-losfahren.webp",
      alt: "Auto mit neuem Kennzeichen in einer sonnigen Wohnstraße, eine Hand hält den Autoschlüssel",
    },
  },
];
