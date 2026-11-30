import type { QA } from "./serviceContent";
import { P } from "./pricing";
import { DAUER_UEBERSICHT, ZEIT } from "@/lib/betrieb";

/**
 * Stadt-Landingpages (/kfz-zulassung/[stadt]).
 *
 * Jede Stadt hat EIGENE Inhalte (zuständige Behörde, Kennzeichen-Kürzel,
 * lokale Besonderheiten, eigene FAQ) – keine Textbausteine mit
 * ausgetauschtem Stadtnamen. Wichtig für Ehrlichkeit und Recht:
 * KFZ-Zulassungsprofis wickelt Vorgänge DIGITAL bei der jeweils zuständigen
 * Behörde ab – die Seiten behaupten keine physische Präsenz vor Ort.
 */

export interface CityFact {
  label: string;
  value: string;
}

export interface City {
  slug: string;
  name: string;
  /** H1-Zusatz, z. B. "in Berlin". */
  inName: string;
  /** Meta-Description und Teaser. */
  description: string;
  intro: string[];
  facts: CityFact[];
  faq: QA[];
  keywords: string[];
}

export const cities: City[] = [
  {
    slug: "berlin",
    name: "Berlin",
    inName: "in Berlin",
    description:
      `Kfz-Zulassung in Berlin ohne LABO-Termin: Wir erledigen Neuzulassung, Ummeldung und Abmeldung bei der Berliner Behörde – Zulassung zum Festpreis von ${P.zulassung}.`,
    intro: [
      "Wer in Berlin ein Auto anmelden will und den Vorgang selbst bei der Zulassungsbehörde des LABO (Landesamt für Bürger- und Ordnungsangelegenheiten) erledigt, plant Terminbuchung, Anfahrt und Zeit vor Ort ein. Die Behörde hat zwei Standorte – in Friedrichshain-Kreuzberg und in Lichtenberg –, die laut Serviceportal Berlin für Terminkunden geöffnet sind.",
      `Wir nehmen Ihnen den kompletten Vorgang ab: Sie fotografieren Ihre Unterlagen, erteilen die digitale Vollmacht – wir führen die Zulassung bei der Berliner Behörde durch; Papiere und mitbestellte B-Kennzeichen kommen per Post zu Ihnen nach Hause. Ohne Termin, ohne Wartemarke – die Bearbeitung dauert in der Regel ${ZEIT.zulassung} ab vollständigen Unterlagen, zuzüglich Versand.`,
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "B" },
      { label: "Zuständige Behörde", value: "LABO – Kfz-Zulassungsbehörde Berlin" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Wie lange dauert die Kfz-Zulassung in Berlin über KFZ-Zulassungsprofis?",
        answer:
          `In der Regel ${ZEIT.zulassung} ab vollständigen Unterlagen, zuzüglich Versand. Sie brauchen keinen eigenen Termin beim LABO – wir wickeln den Vorgang für Sie ab. Abmeldungen erledigen wir meist ${ZEIT.abmeldung}.`,
      },
      {
        question: "Brauche ich für die Zulassung in Berlin einen Termin?",
        answer:
          "Über uns nicht. Die Terminsuche bei der Berliner Zulassungsbehörde entfällt für Sie – Sie reichen alles digital ein, wir übernehmen den Behördenvorgang. Zum Vergleich der eigene Behördengang: Beide Standorte sind laut Serviceportal Berlin für Terminkunden geöffnet, gebucht wird über die Terminvereinbarung des Landes. Die Behörde weist darauf hin, dass pro Termin nur eine Dienstleistung erbracht wird und die Buchung auf den Namen des Antragstellers bzw. Halters erfolgen muss.",
      },
      {
        question: "Welcher Standort der Berliner Zulassungsbehörde ist für mich zuständig?",
        answer:
          "Die Kfz-Zulassungsbehörde des LABO ist für Halter mit Hauptwohnsitz in Berlin sowie für Unternehmen und Vereine mit Sitz oder Niederlassung in Berlin zuständig. Sie hat zwei Standorte: Friedrichshain-Kreuzberg (Jüterboger Str. 3) und Lichtenberg (Ferdinand-Schultze-Str. 55); für die Terminbuchung wird einer der beiden gewählt. Beauftragen Sie uns, spielt der Standort für Sie keine Rolle – wir sind ein privater Dienstleister, keine Behörde, und wickeln den Vorgang digital ab; ein persönlicher Besuch ist nicht nötig.",
      },
      {
        question: "Kann ich in Berlin ein Wunschkennzeichen bekommen?",
        answer:
          `Ja. Wir prüfen die Verfügbarkeit Ihrer B-Wunschkombination, reservieren sie und übernehmen die Zuteilung – für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr. Geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit. Zu beachten in Berlin: Kurze Kombinationen wie B-A 99 und Wechselkennzeichen sind laut Serviceportal Berlin online nicht reservierbar.`,
      },
      {
        question: "Ich ziehe nach Berlin – muss ich mein Auto ummelden?",
        answer:
          "Ja, nach dem Umzug muss die neue Adresse in die Fahrzeugpapiere. Zuständig ist die Berliner Kfz-Zulassungsbehörde, wenn Ihr Hauptwohnsitz in Berlin liegt – ein Zweitwohnsitz reicht laut Serviceportal Berlin nicht aus. Ihr bisheriges Kennzeichen dürfen Sie dank bundesweiter Kennzeichenmitnahme behalten – oder Sie wechseln auf Wunsch auf ein B-Kennzeichen. Beides erledigen wir digital.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Berlin",
      "Auto anmelden Berlin",
      "Zulassungsdienst Berlin",
      "Auto ummelden Berlin ohne Termin",
      "LABO Termin Alternative",
    ],
  },

  {
    slug: "hamburg",
    name: "Hamburg",
    inName: "in Hamburg",
    description:
      `Kfz-Zulassung in Hamburg ohne LBV-Termin: Neuzulassung, Ummeldung und Abmeldung beim Landesbetrieb Verkehr – komplett digital erledigt, Festpreis ${P.zulassung}.`,
    intro: [
      "In Hamburg läuft die Fahrzeugzulassung über den Landesbetrieb Verkehr (LBV): Wer ein Fahrzeug selbst am Schalter anmelden oder umschreiben will, bucht zuerst online einen Termin – an den drei Zulassungsstandorten Mitte, West und Harburg gilt laut LBV „Nur Terminvergabe“. Dazu kommen Anfahrt, Zeit vor Ort und Papierkram.",
      "Mit uns läuft die Zulassung nebenbei: Unterlagen abfotografieren, digitale Vollmacht bestätigen, fertig. Wir führen den Vorgang beim LBV durch, lassen Ihre HH-Kennzeichen prägen und liefern alles versichert an Ihre Adresse – vom Neuwagen bis zum Gebrauchtwagen, ob Sie in Harburg oder anderswo im Stadtgebiet wohnen.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "HH" },
      { label: "Zuständige Behörde", value: "Landesbetrieb Verkehr (LBV) Hamburg" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Funktioniert der Service in ganz Hamburg?",
        answer:
          "Ja. Der LBV ist für alle Halter mit Hauptwohnsitz in Hamburg zuständig, bei Unternehmen zählt der Betriebssitz oder die Niederlassung in Hamburg. Der Vorgang läuft digital beim LBV, unabhängig davon, in welchem Stadtteil Sie wohnen. Kennzeichen und Papiere kommen per versichertem Versand zu Ihnen.",
      },
      {
        question: "Brauche ich für die Zulassung beim LBV Hamburg einen Termin?",
        answer:
          "Für den Besuch vor Ort ja: An den Zulassungsstandorten des LBV gilt „Nur Terminvergabe“, gebucht wird online über lbv-termine.de. Über uns benötigen Sie keinen eigenen LBV-Termin – Sie übermitteln Ihre Unterlagen digital und erteilen eine Vollmacht, den Behördenteil übernehmen wir.",
      },
      {
        question: "An welchen Standorten lässt der LBV in Hamburg Fahrzeuge zu?",
        answer:
          "Der LBV bietet die Fahrzeug-Zulassung an drei Standorten an: LBV Mitte (Süderstraße 140-142), LBV West (Schnackenburgallee 43) und LBV Harburg (Schellerdamm 5-7). KFZ-Zulassungsprofis ist ein privater Zulassungsdienst ohne Niederlassung in Hamburg – wenn Sie uns beauftragen, müssen Sie keinen dieser Standorte aufsuchen.",
      },
      {
        question: "Kann ich mein Auto in Hamburg auch selbst online zulassen?",
        answer:
          "Ja. Der LBV stellt Fahrzeug-Zulassung, Abmeldung, Adressänderung und Wunschkennzeichen-Reservierung als eigene Online-Dienste bereit. Wer den Online-Antrag nicht selbst stellen möchte, kann uns beauftragen: Als privater Dienstleister erledigen wir den Vorgang in Ihrem Auftrag beim LBV.",
      },
      {
        question: "Was kostet die Kfz-Zulassung in Hamburg über KFZ-Zulassungsprofis?",
        answer:
          `${P.zulassung} als Komplettpreis für Neuzulassung, Umschreibung oder Ummeldung – amtliche LBV-Gebühren und Versand inklusive, HH-Kennzeichenschilder zzgl. ${P.kennzeichen}. Die Abmeldung kostet ${P.abmeldung}.`,
      },
      {
        question: "Kann ich mein HH-Kennzeichen beim Umzug ins Umland behalten?",
        answer:
          "Ja. Die Kennzeichenmitnahme gilt bundesweit – auch beim Wechsel in die Umlandkreise wie Pinneberg, Stormarn oder den Landkreis Harburg bleibt Ihr HH-Kennzeichen auf Wunsch bestehen. Zuständig für die Ummeldung ist dann nicht mehr der LBV, sondern die Zulassungsbehörde des neuen Kreises. Der Landkreis Harburg (Kürzel WL) ist dabei nicht mit dem Hamburger LBV-Standort Harburg zu verwechseln.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Hamburg",
      "Auto anmelden Hamburg",
      "LBV Hamburg Termin Alternative",
      "Auto ummelden Hamburg",
      "Zulassungsservice Hamburg",
    ],
  },

  {
    slug: "muenchen",
    name: "München",
    inName: "in München",
    description:
      `Kfz-Zulassung in München ohne KVR-Termin: Neuzulassung, Umschreibung und Abmeldung bei der Münchner Behörde – digital, ${P.zulassung} zzgl. Kennzeichen.`,
    intro: [
      "Die Kfz-Zulassungsstelle des Münchner Kreisverwaltungsreferats (KVR) an der Eichstätter Straße arbeitet nur nach Terminvereinbarung. Wer schnell ein Fahrzeug zulassen muss, etwa nach einem Neuwagenkauf beim Händler, muss sich beim eigenen Behördengang zuerst um einen Termin kümmern.",
      "Wir übernehmen das für Sie: digital, ohne Termin, ohne Anfahrt quer durch die Stadt. Sie senden uns Fotos Ihrer Unterlagen, wir führen den Vorgang beim KVR durch – mit M-Kennzeichen, auf Wunsch als Wunschkennzeichen – und senden alles versichert zu Ihnen nach Hause oder ins Autohaus.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "M" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Landeshauptstadt München (KVR)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich wohne im Landkreis München – gilt der Service auch für mich?",
        answer:
          "Ja. Für den Landkreis ist nicht die Zulassungsstelle der Landeshauptstadt zuständig, sondern die Kfz-Zulassungsstelle des Landratsamts München in Grasbrunn-Neukeferloh. Wir wickeln den Vorgang bei der dort zuständigen Behörde ab – der Ablauf bleibt für Sie gleich. Das Kürzel M wird in Stadt und Landkreis vergeben; die Stadt vergibt daneben MUC, der Landkreis MU, AIB und WOR.",
      },
      {
        question: "Brauche ich für die Zulassungsstelle in der Eichstätter Straße einen Termin?",
        answer:
          "Wenn Sie selbst hingehen, ja: Die Kfz-Zulassungsstelle der Landeshauptstadt München in der Eichstätter Straße 2 arbeitet nur nach Terminvereinbarung; Termine vergibt die Stadt online oder telefonisch. Über uns brauchen Sie keinen eigenen Termin – Sie reichen Ihre Unterlagen digital ein, wir übernehmen den Behördenvorgang.",
      },
      {
        question: "Wie schnell bekomme ich mein Auto in München zugelassen?",
        answer:
          `Über uns in der Regel innerhalb von ${ZEIT.zulassungDativ} ab vollständigen Unterlagen – ohne die Terminsuche beim KVR. Neue Kennzeichenschilder, die Sie bei uns mitbestellen, kommen per Post – meist in ${ZEIT.kennzeichenDativ}.`,
      },
      {
        question: "Kann ich mein Auto in München auch selbst online zulassen?",
        answer:
          "Ja. Die Landeshauptstadt München bietet die Online-Zulassung (i-Kfz) an: Neufahrzeuge lassen sich dort mit der Online-Ausweisfunktion zulassen. Wenn Sie den Antrag nicht selbst stellen möchten, übernehmen wir den Vorgang für Sie – einen Personalausweis mit Online-Funktion brauchen Sie bei uns nicht.",
      },
      {
        question: "Übernehmen Sie auch Zulassungen für Münchner Autohäuser?",
        answer:
          "Ja. Die Konditionen erhalten Sie als individuelles Angebot – Details auf unserer Seite für Autohäuser und Gewerbekunden.",
      },
    ],
    keywords: [
      "Kfz-Zulassung München",
      "Auto anmelden München",
      "KVR Zulassungsstelle Termin Alternative",
      "Auto ummelden München",
      "Zulassungsdienst München",
    ],
  },

  {
    slug: "koeln",
    name: "Köln",
    inName: "in Köln",
    description:
      `Kfz-Zulassung in Köln ohne Behördengang: Wir erledigen Neuzulassung, Ummeldung und Abmeldung bei der Kölner Zulassungsstelle – digital, Festpreis ${P.zulassung}.`,
    intro: [
      "Die Kfz-Zulassungsstelle der Stadt Köln in der Max-Glomsda-Straße 4 ist für Halter mit Wohnsitz in Köln zuständig. Wer selbst hingeht, benötigt nach Angaben der Stadt einen Termin – zu vereinbaren online oder über das Bürgertelefon – und plant die Anfahrt ein.",
      "Sparen Sie sich den Weg: Wir erledigen Ihre Zulassung digital bei der Kölner Zulassungsstelle, prägen Ihre K-Kennzeichen und senden Ihnen alles versichert zu. Auch Umschreibungen nach dem Gebrauchtwagenkauf im Umland – etwa aus dem Rhein-Erft-Kreis oder Leverkusen – schreiben wir direkt auf Ihre Kölner Adresse um.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "K" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Stadt Köln" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Brauche ich für die Kfz-Zulassungsstelle Köln einen Termin?",
        answer:
          "Ja. Nach Angaben der Stadt Köln benötigen Sie für die Bearbeitung Ihres Anliegens bei der Kfz-Zulassungsstelle (Max-Glomsda-Straße 4, 51105 Köln) einen Termin; vereinbart wird er online oder über das Bürgertelefon. Wer vier oder mehr Anliegen hat, wird im Großkundenbereich bedient, für den keine Online-Terminbuchung möglich ist. Über uns brauchen Sie keinen eigenen Behördentermin: Sie reichen Ihre Unterlagen digital ein, wir übernehmen den Behördenvorgang.",
      },
      {
        question: "Ich wohne in Hürth, Frechen oder Bergisch Gladbach – ist die Kölner Zulassungsstelle für mich zuständig?",
        answer:
          "Nein. Die Kfz-Zulassungsstelle der Stadt Köln ist für Halter mit Wohnsitz in Köln zuständig. Hürth, Frechen und Pulheim gehören zum Rhein-Erft-Kreis (Kennzeichen BM), Bergisch Gladbach und Rösrath zum Rheinisch-Bergischen Kreis (GL); Leverkusen hat eine eigene Zulassungsbehörde (LEV, außerdem das Altkennzeichen OP). Wir wickeln Ihren Vorgang in diesen Fällen bei der für Ihren Wohnort zuständigen Behörde ab.",
      },
      {
        question: "Ich habe ein Auto außerhalb von Köln gekauft – können Sie es auf mich umschreiben?",
        answer:
          "Ja, das ist der Standardfall: Wir schreiben das Fahrzeug bei der Kölner Behörde auf Sie um – egal, wo in Deutschland es vorher zugelassen war. Ist das Fahrzeug noch zugelassen, kann das bisherige Kennzeichen auf Wunsch übernommen werden.",
      },
      {
        question: "Welche Kfz-Vorgänge bietet die Stadt Köln selbst online an?",
        answer:
          "Als mit i-Kfz online möglich nennt die Stadt Köln: Wunschkennzeichen, Abmeldung, Umschreibung (außer bei ausländischen Fahrzeugen), Neuzulassung, Wiederzulassung auf dieselbe Person, Adressänderung und Tageszulassung. Wenn Sie den Online-Antrag nicht selbst stellen möchten, übernehmen wir Zulassung, Umschreibung, Abmeldung oder Adressänderung bei der Kölner Zulassungsstelle für Sie.",
      },
      {
        question: "Was kostet die Zulassung in Köln?",
        answer:
          `Über uns ${P.zulassung} komplett – amtliche Gebühren und versicherter Versand inklusive, K-Kennzeichenschilder zzgl. ${P.kennzeichen}. Selbst am Schalter zahlen Sie Gebühren plus Schilder; über uns entfallen Terminbuchung und Anfahrt.`,
      },
      {
        question: "Bieten Sie Wunschkennzeichen mit K an?",
        answer:
          "Ja – wir prüfen die Verfügbarkeit, reservieren Ihre Kombination und liefern die geprägten Schilder mit. Nennen Sie uns am besten zwei bis drei Alternativen, falls Ihre Wunschkombination schon vergeben ist.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Köln",
      "Auto anmelden Köln",
      "Zulassungsstelle Köln ohne Termin",
      "Auto ummelden Köln",
      "Zulassungsservice Köln",
    ],
  },

  {
    slug: "frankfurt",
    name: "Frankfurt am Main",
    inName: "in Frankfurt am Main",
    description:
      `Kfz-Zulassung in Frankfurt ohne Behördengang: Zulassung, Ummeldung oder Abmeldung bei der Frankfurter Behörde – digital, ${P.zulassung} zzgl. Kennzeichen.`,
    intro: [
      "Ob Sie in Frankfurt wohnen und arbeiten oder täglich ins Umland pendeln: Für einen Behördengang bleibt im Alltag wenig Zeit – zumal die Vorsprache bei der Frankfurter Zulassungsbehörde im Servicezentrum Rund ums Auto (Am Römerhof 19) grundsätzlich nur nach vorab online vereinbartem Termin möglich ist. Gerade nach einem Umzug in die Stadt oder einem Fahrzeugkauf soll es aber schnell gehen.",
      `Wir erledigen Ihre Zulassung, während Sie arbeiten: digital eingereicht, von uns bei der Frankfurter Behörde durchgeführt – auf Wunsch mit fertig geprägten F-Kennzeichen (Schilder zzgl. ${P.kennzeichen}). Auch für Zuzügler aus dem Rhein-Main-Gebiet – ob aus Offenbach, Bad Homburg oder Wiesbaden – wickeln wir die Ummeldung komplett ab.`,
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "F" },
      { label: "Zuständige Behörde", value: "Zulassungsbehörde für Kraftfahrzeuge der Stadt Frankfurt am Main (Ordnungsamt, Servicezentrum Rund ums Auto)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Braucht man bei der Frankfurter Zulassungsbehörde einen Termin?",
        answer:
          "Für den persönlichen Besuch ja: Laut Verwaltungsportal Hessen ist die Vorsprache im Servicezentrum Rund ums Auto grundsätzlich nur nach vorheriger Terminvereinbarung möglich; Termine müssen vorab online gebucht werden. Daneben ist dort für Frankfurt ein Online-Antrag zur Zulassung (i-Kfz) verlinkt. Beauftragen Sie uns, müssen Sie weder einen Termin buchen noch den Online-Antrag selbst ausfüllen – Sie reichen Ihre Unterlagen digital ein, den Behördenvorgang übernehmen wir.",
      },
      {
        question: "Wo befindet sich die Kfz-Zulassungsstelle in Frankfurt am Main?",
        answer:
          "Die Zulassungsbehörde für Kraftfahrzeuge gehört zum Ordnungsamt der Stadt und sitzt im Servicezentrum Rund ums Auto, Am Römerhof 19, 60486 Frankfurt am Main. Für die Anfahrt nennt die Behörde die Bushaltestelle „Römerhof“ und gebührenfreie Parkplätze vor dem Gebäude. Wir selbst sind ein privater Zulassungsdienst ohne Standort in Frankfurt und arbeiten digital – für einen Auftrag bei uns müssen Sie nicht zum Römerhof.",
      },
      {
        question: "Ich arbeite in Frankfurt, wohne aber im Umland – welche Zulassungsbehörde ist zuständig?",
        answer:
          "Maßgeblich ist Ihr Wohnsitz – bei mehreren Wohnungen die Hauptwohnung –, nicht der Arbeitsort. Die Frankfurter Zulassungsbehörde ist für Halterinnen und Halter in der Stadt Frankfurt am Main zuständig. Wohnen Sie im Umland, ist es die dortige Behörde: für die Stadt Offenbach am Main das Bürgerbüro, für den Kreis Offenbach die Zulassungsbehörde in Dietzenbach, für den Hochtaunuskreis die Zulassungsstellen in Bad Homburg und Usingen, für den Main-Taunus-Kreis das Straßenverkehrsamt in Hofheim am Taunus. Wir wickeln Ihren Vorgang bei der jeweils zuständigen Behörde ab – der Ablauf bleibt für Sie derselbe.",
      },
      {
        question: "Ich bin neu in Frankfurt – was muss ich mit meinem Auto machen?",
        answer:
          "Nach dem Umzug muss die neue Adresse in die Fahrzeugpapiere (Ummeldung). Ihr bisheriges Kennzeichen dürfen Sie behalten oder auf ein F-Kennzeichen wechseln. Wir erledigen beides digital – Sie sparen sich den Behördentermin komplett.",
      },
      {
        question: "Wie läuft die Zulassung, wenn ich tagsüber nicht erreichbar bin?",
        answer:
          "Vollständig asynchron: Unterlagen hochladen oder per WhatsApp senden, Vollmacht digital bestätigen – den Rest erledigen wir und melden uns, sobald Kennzeichen und Papiere unterwegs sind.",
      },
      {
        question: "Übernehmen Sie auch Firmenwagen-Zulassungen in Frankfurt?",
        answer:
          "Ja, von der einzelnen Firmenwagen-Zulassung bis zur Flotten-Sammelabwicklung – inklusive Zulassung auf die Gesellschaft mit Handelsregisterauszug. Details auf unserer Gewerbe-Seite.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Frankfurt",
      "Auto anmelden Frankfurt am Main",
      "Zulassungsstelle Frankfurt ohne Termin",
      "Auto ummelden Frankfurt",
      "Zulassungsservice Rhein-Main",
    ],
  },

  {
    slug: "stuttgart",
    name: "Stuttgart",
    inName: "in Stuttgart",
    description:
      `Kfz-Zulassung in Stuttgart ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung bei der Stuttgarter Zulassungsstelle – Zulassung digital für ${P.zulassung}.`,
    intro: [
      "Für Zulassung, Umschreibung und Stilllegung ist in Stuttgart die Kfz-Zulassungsstelle der Landeshauptstadt am Löwentorbogen 11 zuständig. Wer selbst hingeht, bucht als Privatkunde online einen Termin oder kommt während der Öffnungszeiten ohne Termin vorbei – und plant Anfahrt und Zeit vor Ort ein.",
      "Ob Neuwagen vom Hersteller, Gebrauchter vom Händler oder Leasingrückläufer: Wir übernehmen den kompletten Zulassungsvorgang digital, kümmern uns um Ihre S-Kennzeichen und senden Ihnen die fertigen Papiere per Post zu – an Ihre Adresse in Stuttgart.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "S" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Landeshauptstadt Stuttgart" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Wo ist die Kfz-Zulassungsstelle in Stuttgart – und für wen ist sie zuständig?",
        answer:
          "Die Kfz-Zulassungsstelle der Landeshauptstadt Stuttgart sitzt am Löwentorbogen 11, 70376 Stuttgart, und gehört zum Amt für öffentliche Ordnung. Zuständig ist sie für Privatpersonen mit Wohnsitz in Stuttgart; ohne vorherige Wohnsitzanmeldung beim Bürgerbüro ist laut Stadt keine Zulassung möglich. Wer neu zugezogen ist, meldet deshalb zuerst den Wohnsitz an. Den Zulassungsvorgang übernehmen wir anschließend digital – zum Löwentorbogen müssen Sie dafür nicht.",
      },
      {
        question: "Wie vergibt die Kfz-Zulassungsstelle Stuttgart Termine – und geht es auch ohne?",
        answer:
          "Die Online-Terminvergabe der Stadt ist Privatkunden vorbehalten; telefonisch oder per E-Mail lassen sich Termine nicht buchen. Ohne Termin können Sie während der Öffnungszeiten ebenfalls vorsprechen, müssen laut Stadt dann aber mehr Zeit einplanen. Für gewerbliche Anträge von Händlern und Zulassungsdiensten gibt es separate Händlerschalter ohne Termin, einzelne Vorgänge bietet die Stadt außerdem online über i-Kfz an. Wenn Sie uns beauftragen, brauchen Sie selbst keinen Termin: Sie reichen Ihre Unterlagen digital ein, den Behördenvorgang übernehmen wir.",
      },
      {
        question: "Wie lange bleibt ein S-Wunschkennzeichen in Stuttgart reserviert?",
        answer:
          `Laut Stadt Stuttgart 180 Tage: Wunschkennzeichen lassen sich dort online reservieren und sind dann für diesen Zeitraum verbindlich reserviert; Wechselkennzeichen sind von der Online-Reservierung ausgenommen. Auf Wunsch übernehmen wir das mit: Wir prüfen Ihre S-Wunschkombination, reservieren sie und kümmern uns um die Zuteilung – für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr.`,
      },
      {
        question: "Gilt der Service auch für die Umlandkreise?",
        answer:
          "Ja – ob Böblingen, Esslingen, Ludwigsburg oder Rems-Murr: Wir wickeln den Vorgang bei der jeweils zuständigen Zulassungsbehörde ab, der Ablauf für Sie bleibt identisch. Zuständig sind dort die Landratsämter der Landkreise, nicht die Stuttgarter Kfz-Zulassungsstelle; ausgegeben werden die Kürzel des jeweiligen Kreises, etwa BB, ES, LB oder WN.",
      },
      {
        question: "Kann ich mein Saisonkennzeichen für Motorrad oder Cabrio über Sie einrichten?",
        answer:
          "Ja. Beim Zulassungsvorgang richten wir den gewünschten Saisonzeitraum (2–11 Monate) direkt mit ein – Sie sparen Steuer und Versicherung außerhalb der Saison.",
      },
      {
        question: "Wie schnell geht eine Abmeldung in Stuttgart?",
        answer:
          `Meist ${ZEIT.abmeldung}: Sie senden uns Fotos der freigelegten Sicherheitscodes von Fahrzeugschein und Kennzeichen, wir setzen das Fahrzeug digital außer Betrieb und Sie erhalten die Bestätigung per E-Mail.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Stuttgart",
      "Auto anmelden Stuttgart",
      "Zulassungsstelle Stuttgart ohne Termin",
      "Auto abmelden Stuttgart",
      "Zulassungsdienst Stuttgart",
    ],
  },

  {
    slug: "duesseldorf",
    name: "Düsseldorf",
    inName: "in Düsseldorf",
    description:
      `Kfz-Zulassung in Düsseldorf ohne Behördengang: Zulassung, Ummeldung und Abmeldung bei der Düsseldorfer Zulassungsbehörde – digital, Festpreis ${P.zulassung}.`,
    intro: [
      "Die Kfz-Zulassungsbehörde der Landeshauptstadt Düsseldorf arbeitet mit Terminvergabe: Am Höherweg 101 ist eine Vorsprache nur nach vorheriger Terminvereinbarung möglich. Wer beruflich eingespannt ist oder gerade erst zugezogen, muss für den eigenen Behördengang Terminbuchung und Anfahrt einplanen.",
      "Bei uns läuft alles digital: Unterlagen als Foto, Vollmacht per Klick, und wir führen den Vorgang bei der Düsseldorfer Behörde durch. D-Kennzeichen – gern als Wunschkennzeichen – und Papiere kommen versichert zu Ihnen. Auch Leasing- und Firmenfahrzeuge wickeln wir routiniert ab.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "D" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Landeshauptstadt Düsseldorf" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Kann ich bei der Düsseldorfer Zulassungsbehörde am Höherweg ohne Termin vorsprechen?",
        answer:
          "Nein. Laut Stadt Düsseldorf ist die KFZ-Zulassungsbehörde (Höherweg 101, 40233 Düsseldorf) nur nach vorheriger Terminvereinbarung zu erreichen, und bearbeitet werden nur die Anliegen, für die ein Termin gebucht wurde. Die Online-Terminbuchung setzt eine gültige E-Mail-Adresse voraus. Wenn Sie uns beauftragen, brauchen Sie selbst keinen Termin – den Behördenteil übernehmen wir für Sie.",
      },
      {
        question: "Ich wohne in Ratingen, Hilden oder Neuss – ist die Düsseldorfer Behörde für mich zuständig?",
        answer:
          "Nein. Die Düsseldorfer Zulassungsbehörde lässt nach Angaben der Stadt nur Fahrzeuge von Personen zu, die mit Hauptwohnsitz in Düsseldorf gemeldet sind, sowie von Handelsunternehmen und Firmen. Ratingen, Hilden und Erkrath gehören zum Kreis Mettmann (Kennzeichen ME), Neuss und Meerbusch zum Rhein-Kreis Neuss (Kennzeichen NE und GV). Wir wickeln Ihren Vorgang bei der jeweils zuständigen Behörde ab – der Ablauf bleibt für Sie derselbe.",
      },
      {
        question: "Können Sie ein Leasingfahrzeug in Düsseldorf zulassen?",
        answer:
          "Ja. Wir stimmen die nötigen Vollmachten mit der Leasinggesellschaft ab und lassen das Fahrzeug auf Sie oder Ihre Firma zu – ein Standardvorgang bei uns.",
      },
      {
        question: "Was brauche ich für die Ummeldung nach Düsseldorf?",
        answer:
          "Zulassungsbescheinigung Teil I und II, Ausweis mit neuer Adresse (oder Meldebescheinigung) und ein SEPA-Mandat für die Kfz-Steuer. Ihr bisheriges Kennzeichen können Sie behalten – oder auf D wechseln.",
      },
      {
        question: "Wie lange gilt die Reservierung eines D-Wunschkennzeichens in Düsseldorf?",
        answer:
          `Nach Angaben der Stadt Düsseldorf bleiben reservierte Wunsch- und Serienkennzeichen sechs Monate reserviert; pro Person sollen höchstens drei Kennzeichen reserviert werden. Über uns kostet der Wunschkennzeichen-Service (Prüfung, Reservierung, Zuteilung) ${P.wunschkennzeichen} Aufpreis; geprägte Schilder liefern wir für ${P.kennzeichen} pro Paar mit.`,
      },
      {
        question: "Wie erhalte ich meine Kennzeichen?",
        answer:
          "Per versichertem Versand mit Sendungsverfolgung an Ihre Wunschadresse – nach Hause, ins Büro oder ins Autohaus.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Düsseldorf",
      "Auto anmelden Düsseldorf",
      "Zulassungsstelle Düsseldorf ohne Termin",
      "Auto ummelden Düsseldorf",
      "Zulassungsservice Düsseldorf",
    ],
  },

  {
    slug: "leipzig",
    name: "Leipzig",
    inName: "in Leipzig",
    description:
      `Kfz-Zulassung in Leipzig ohne Behördengang: Neuzulassung, Ummeldung und Abmeldung bei der Leipziger Zulassungsbehörde – digital erledigt, Festpreis ${P.zulassung}.`,
    intro: [
      "Wer nach Leipzig zieht und sein Auto mitbringt, hat einen Vorgang bei der Kfz-Zulassungsbehörde der Stadt vor sich. Sie gehört zum Ordnungsamt und sitzt im Technischen Rathaus in der Prager Straße; persönliche Vorsprachen sind dort grundsätzlich nur mit Termin möglich. Wer gerade umgezogen ist oder einen Gebrauchtwagen gekauft hat, möchte sich nicht zusätzlich um einen Behördentermin kümmern.",
      "Wir erledigen Ihre Zulassung digital bei der Leipziger Behörde: L-Kennzeichen, Umschreibung oder Abmeldung – Sie reichen die Unterlagen bequem per Foto ein und erhalten alles fertig zurück. Gerade für Zuzügler aus anderen Bundesländern übernehmen wir die komplette Ummeldung samt Klärung, ob Ihr altes Kennzeichen bleiben kann (ja, wenn Sie möchten).",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "L" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Stadt Leipzig" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich bin neu in Leipzig – muss ich mein Kennzeichen wechseln?",
        answer:
          `Nein. Seit 2015 dürfen Sie Ihr bisheriges Kennzeichen bundesweit mitnehmen – nur die Adresse in den Papieren wird aktualisiert. Wer lieber ein L-Kennzeichen möchte, bekommt es von uns fertig geprägt (Schilder zzgl. ${P.kennzeichen}).`,
      },
      {
        question: "Was kostet die Kfz-Zulassung in Leipzig?",
        answer:
          `${P.zulassung} Komplettpreis über uns – amtliche Gebühren und versicherter Versand inklusive, Kennzeichenschilder zzgl. ${P.kennzeichen}. Die Abmeldung kostet ${P.abmeldung} und ist meist ${ZEIT.abmeldung} erledigt.`,
      },
      {
        question: "Funktioniert der Service auch im Landkreis Leipzig oder Nordsachsen?",
        answer:
          "Ja. Zuständig ist dort allerdings nicht die Stadt: Der Landkreis Leipzig hat eine eigene Kfz-Zulassungsbehörde mit Zulassungsstellen in Borna und Grimma und teilt ebenfalls das Kennzeichen L zu; für Nordsachsen ist das Landratsamt mit Standorten in Delitzsch, Torgau und Oschatz zuständig. Wir wickeln Ihren Vorgang bei der Behörde ab, die zu Ihrem Wohnsitz gehört – der Ablauf für Sie ist überall gleich.",
      },
      {
        question: "Wo sitzt die Kfz-Zulassungsbehörde in Leipzig – und brauche ich dort einen Termin?",
        answer:
          "Die Kfz-Zulassungsbehörde der Stadt Leipzig befindet sich im Technischen Rathaus, Haus A, Prager Straße 130-136. Die Sprechzeiten gelten laut Stadt nur nach vorheriger Terminvereinbarung; Termine vergibt sie online oder über das Bürgertelefon, ausgenommen von der Terminpflicht ist die Abmeldung eines Fahrzeugs. Wir sind ein privater Zulassungsdienst ohne Standort in Leipzig: Beauftragen Sie uns, reichen wir Ihren Vorgang digital bei der Behörde ein – einen eigenen Termin brauchen Sie dafür nicht.",
      },
      {
        question: "Kann ich mein Auto in Leipzig auch online über i-Kfz zulassen?",
        answer:
          "Ja. Die Stadt Leipzig bietet die internetbasierte Fahrzeugzulassung (i-Kfz) an, unter anderem für Neuzulassung, Umschreibung, Wiederzulassung, Adressänderung und Außerbetriebsetzung. Wer den Online-Antrag nicht selbst stellen möchte, kann uns beauftragen: Sie senden Fotos Ihrer Unterlagen, wir übernehmen den Vorgang bei der Leipziger Behörde.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Leipzig",
      "Auto anmelden Leipzig",
      "Zulassungsstelle Leipzig ohne Termin",
      "Auto ummelden Leipzig",
      "Zulassungsservice Leipzig",
    ],
  },

  {
    slug: "hannover",
    name: "Hannover",
    inName: "in Hannover",
    description:
      `Kfz-Zulassung in Hannover ohne Behördengang: Wir erledigen Ihre Zulassung bei der Behörde von Stadt oder Region Hannover – ohne Termin, Festpreis ${P.zulassung}.`,
    intro: [
      "Besonderheit in Hannover: Es gibt zwei Zulassungsbehörden. Wer in der Landeshauptstadt wohnt, ist bei der Kraftfahrzeugzulassungsbehörde der Stadt am Schützenplatz richtig; für die übrigen Städte und Gemeinden der Region ist die Region Hannover zuständig. Beide vergeben das Kennzeichen H.",
      "Für Sie spielt die Behördenstruktur keine Rolle: Wir wickeln Ihren Vorgang bei der für Ihren Wohnort zuständigen Stelle ab – ob Sie in der Landeshauptstadt wohnen, in Laatzen oder in Langenhagen. Papiere und auf Wunsch Kennzeichenschilder kommen versichert zu Ihnen nach Hause.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "H" },
      { label: "Zuständige Behörde", value: "Stadt Hannover: Kfz-Zulassungsbehörde der Landeshauptstadt · Umland: Region Hannover" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich wohne im Umland von Hannover – bin ich bei Ihnen richtig?",
        answer:
          "Ja. Für die Umlandkommunen – von Barsinghausen bis Burgdorf – ist die Region Hannover zuständig, für die Landeshauptstadt deren eigene Zulassungsbehörde. Wir wickeln Ihren Vorgang bei der richtigen Stelle ab, Ihr Ablauf bleibt derselbe.",
      },
      {
        question: "Brauche ich für die Zulassungsbehörde am Schützenplatz einen Termin?",
        answer:
          "Für einen Besuch vor Ort ja: Die Kraftfahrzeugzulassungsbehörde der Landeshauptstadt im HannoverServiceCenter am Schützenplatz bittet dringend um vorherige Terminvereinbarung – nach Angaben der Stadt kommen Kundinnen und Kunden ohne Termin derzeit nicht in das Dienstgebäude. Je Termin bearbeitet die Behörde bis zu drei Zulassungen. Wenn Sie uns beauftragen, entfällt der Besuch: Wir sind ein privater Dienstleister und wickeln Ihren Vorgang digital bei der zuständigen Behörde ab.",
      },
      {
        question: "Kann ich mein Auto bei der Stadt Hannover auch selbst online zulassen?",
        answer:
          "Ja. Die Landeshauptstadt betreibt ein eigenes i-Kfz-Portal, über das sich unter anderem Zulassung, Umschreibung und Abmeldung online beantragen lassen; die Region Hannover hat für das Umland ein eigenes Portal. Wenn Sie den Antrag nicht selbst stellen möchten, übernehmen wir ihn als privater Dienstleister für Sie.",
      },
      {
        question: "Verwechslungsgefahr: H-Kennzeichen und Oldtimer-H – was ist der Unterschied?",
        answer:
          "Das Unterscheidungszeichen „H“ am Anfang steht für Hannover – es gilt für die Landeshauptstadt ebenso wie für die übrige Region. Das „H“ am Ende eines Kennzeichens ist dagegen das Oldtimerkennzeichen für Fahrzeuge ab 30 Jahren – auch das können Sie bei uns anfragen.",
      },
      {
        question: "Wie schnell ist eine Abmeldung in Hannover möglich?",
        answer:
          `Meist ${ZEIT.abmeldung}: Codes freilegen, fotografieren, senden – die Abmeldebestätigung der zuständigen Behörde erhalten Sie per E-Mail.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Hannover",
      "Auto anmelden Hannover",
      "Zulassungsstelle Hannover ohne Termin",
      "Auto ummelden Hannover",
      "Zulassungsservice Hannover",
    ],
  },

  {
    slug: "nuernberg",
    name: "Nürnberg",
    inName: "in Nürnberg",
    description:
      `Kfz-Zulassung in Nürnberg ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung bei der Nürnberger Zulassungsbehörde – digital zum Festpreis ${P.zulassung}.`,
    intro: [
      "In Nürnberg gehört die Kfz-Zulassung zum Ordnungsamt der Stadt: Die Abteilung Kraftfahrzeugzulassung sitzt am Rathenauplatz 18, Besuche sind dort nach Angaben der Stadt nur nach vorheriger Terminvereinbarung möglich. Wer von außerhalb nach Nürnberg zieht oder ein Fahrzeug ohne N-Kennzeichen kauft, muss es bei dieser Behörde umschreiben lassen.",
      "Als privater Zulassungsdienst machen wir daraus einen digitalen Vorgang: Sie senden uns Ihre Unterlagen als Foto, wir erledigen Zulassung oder Umschreibung bei der Nürnberger Behörde und senden Ihnen N-Kennzeichen samt Papieren versichert zu. Das gilt auch, wenn Sie Ihren Gebrauchtwagen in Fürth oder Erlangen gekauft haben und in Nürnberg zulassen möchten.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "N" },
      { label: "Zuständige Behörde", value: "Ordnungsamt der Stadt Nürnberg, Abteilung Kraftfahrzeugzulassung" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich habe ein Auto in Fürth oder Erlangen gekauft – können Sie es in Nürnberg zulassen?",
        answer:
          "Ja. Wir schreiben das Fahrzeug bei der Nürnberger Behörde auf Ihre Adresse um; das bisherige FÜ- oder ER-Kennzeichen kann nach der bundesweit geltenden Kennzeichenmitnahme auf Wunsch bleiben, solange das Fahrzeug noch zugelassen ist – oder Sie wechseln auf N.",
      },
      {
        question: "Ich wohne im Landkreis Nürnberger Land – ist für mich auch die Stadt Nürnberg zuständig?",
        answer:
          "Nein. Das Kennzeichen N führt zwar auch der Landkreis Nürnberger Land, die Zulassungsbehörden sind aber getrennt: Für Halter mit Wohnsitz in der Stadt ist das Ordnungsamt der Stadt Nürnberg zuständig, für Wohnorte im Landkreis das Landratsamt Nürnberger Land mit der Hauptstelle in Lauf und den Außenstellen in Altdorf und Hersbruck. Beauftragen können Sie uns in beiden Fällen – wir wenden uns an die Behörde, die für Ihren Wohnsitz zuständig ist.",
      },
      {
        question: "Brauche ich für die Kfz-Zulassung am Rathenauplatz einen Termin?",
        answer:
          "Wenn Sie selbst hingehen, ja: Nach Angaben der Stadt Nürnberg sind Besuche bei der Kraftfahrzeugzulassung am Rathenauplatz 18 nur nach vorheriger Terminvereinbarung möglich, den Termin buchen Sie online bei der Stadt. Ohne Termin können dort online beantragte Zulassungsdokumente am Ausgabeterminal abgeholt werden. Parkplätze stehen an der Kfz-Zulassung laut Stadt nicht zur Verfügung, der öffentliche Nahverkehr hält direkt vor dem Gebäude. Wenn Sie uns beauftragen, entfällt der Weg zur Behörde – einen Termin brauchen Sie dann nicht.",
      },
      {
        question: "Kann ich mein Fahrzeug in Nürnberg auch selbst online zulassen?",
        answer:
          "Ja, die Stadt Nürnberg bietet die Online-Zulassung (i-Kfz) an. Privatpersonen benötigen dafür nach Angaben der Stadt die Online-Ausweisfunktion und ein BundID-Konto, Unternehmen einen Zugang zu „Mein Unternehmenskonto“ mit ELSTER-Zertifikat. Wenn Sie das nicht einrichten möchten, übernehmen wir den Vorgang für Sie: Sie senden uns Fotos Ihrer Unterlagen und bestätigen die Vollmacht – die Online-Ausweisfunktion brauchen Sie dafür nicht.",
      },
      {
        question: "Was kostet die Zulassung in Nürnberg über KFZ-Zulassungsprofis?",
        answer:
          `${P.zulassung} komplett – amtliche Gebühren und versicherter Versand inklusive, Kennzeichenschilder zzgl. ${P.kennzeichen}. Abmeldungen kosten ${P.abmeldung} und sind meist ${ZEIT.abmeldung} erledigt.`,
      },
      {
        question: "Bekomme ich ein Wunschkennzeichen mit N?",
        answer:
          `Ja – Verfügbarkeitsprüfung, Reservierung und Zuteilung übernehmen wir für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr. Die geprägten Schilder kosten auf Wunsch ${P.kennzeichen} pro Paar.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Nürnberg",
      "Auto anmelden Nürnberg",
      "Zulassungsstelle Nürnberg ohne Termin",
      "Auto ummelden Nürnberg",
      "Zulassungsservice Nürnberg",
    ],
  },
  {
    slug: "dortmund",
    name: "Dortmund",
    inName: "in Dortmund",
    description:
      `Kfz-Zulassung in Dortmund ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung digital bei der Dortmunder Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Ob beim Händler oder von privat gekauft: Nach jedem Fahrzeugkauf steht die Zulassung oder Umschreibung an. Zuständig sind in Dortmund die Bürgerdienste der Stadt – mit dem Dienstleistungszentrum Innenstadt am Südwall und neun Bezirksverwaltungsstellen von Aplerbeck bis Scharnhorst. Persönliche Vorsprachen bieten die Bürgerdienste nach Angaben der Stadt ausschließlich nach vorheriger Terminvereinbarung an.",
      "Den Weg dorthin können Sie sich sparen: Sie fotografieren Zulassungsbescheinigung, Ausweis und eVB-Nummer, bestätigen die digitale Vollmacht – wir wickeln den Vorgang bei der zuständigen Dortmunder Behörde ab und senden Ihnen gestempelte DO-Kennzeichen samt Papieren versichert zu. Das gekaufte Fahrzeug kann derweil beim Verkäufer stehen bleiben, bis alles fertig ist.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "DO" },
      { label: "Zuständige Behörde", value: "Zulassungsbehörde der Stadt Dortmund (Bürgerdienste)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Brauche ich bei den Bürgerdiensten der Stadt Dortmund einen Termin für die Kfz-Zulassung?",
        answer:
          "Für den persönlichen Besuch ja: Nach Angaben der Stadt bieten die Bürgerdienste ausschließlich Vorsprachen nach vorheriger Terminvereinbarung an, die Termine werden online reserviert. Daneben betreibt die Stadt ein eigenes i-Kfz-Portal (ikfz.dortmund.de) für Online-Anträge. Beauftragen Sie uns, brauchen Sie weder einen eigenen Termin noch das Portal – Sie reichen Ihre Unterlagen digital ein, den Behördenvorgang übernehmen wir.",
      },
      {
        question: "An welchen Standorten lässt die Stadt Dortmund Fahrzeuge zu?",
        answer:
          "Laut Stadt ist eine Neuzulassung im Dienstleistungszentrum Innenstadt (Südwall 2-4) und in neun Bezirksverwaltungsstellen möglich: Aplerbeck, Brackel, Eving, Hörde, Hombruch, Huckarde, Lütgendortmund, Mengede und Scharnhorst – jeweils nur mit vorher gebuchtem Termin. Anschriften und Öffnungszeiten stehen auf unserer Seite zur Zulassungsstelle Dortmund. Über uns läuft der Vorgang digital, ein Besuch vor Ort entfällt.",
      },
      {
        question: "Für wen ist die Zulassungsbehörde der Stadt Dortmund zuständig?",
        answer:
          "Für Privatpersonen, die mit alleiniger Wohnung oder Hauptwohnung in Dortmund gemeldet sind, und für Firmen mit Betriebssitz in Dortmund – bei Filialen mit selbständiger Zweigniederlassung in der Stadt. Neu zugeteilte Kennzeichen beginnen hier mit DO. Liegt Ihre Hauptwohnung in einer Nachbarkommune, ist die dortige Zulassungsbehörde zuständig; auch dort wickeln wir den Vorgang digital für Sie ab.",
      },
      {
        question: "Ich wohne in Dortmund und habe privat einen Gebrauchten gekauft – wie läuft die Umschreibung?",
        answer:
          "Sie senden uns Fotos beider Zulassungsbescheinigungen, Ihres Ausweises und die eVB-Nummer Ihrer Versicherung. Wir schreiben das Fahrzeug bei der Dortmunder Behörde auf Sie um – das bisherige Kennzeichen kann seit 2019 auch beim Halterwechsel übernommen werden, oder Sie wechseln auf DO.",
      },
      {
        question: "Kann das gekaufte Auto beim Verkäufer stehen bleiben, bis es zugelassen ist?",
        answer:
          "Ja, das ist sogar der übliche Ablauf: Erst wenn Kennzeichen und Papiere bei Ihnen sind, holen Sie das Fahrzeug ab und fahren es direkt legal nach Hause. Ungeduldige Überführungsfahrten mit fremden Schildern erübrigen sich damit.",
      },
      {
        question: "Was passiert mit meinem alten Auto, wenn ich es in Zahlung gebe oder verschrotte?",
        answer:
          `Die Abmeldung übernehmen wir für ${P.abmeldung} und erledigen sie meist ${ZEIT.abmeldung}. Bei Verschrottung reichen wir auf Wunsch den Verwertungsnachweis gleich mit ein.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Dortmund",
      "Auto anmelden Dortmund",
      "Auto umschreiben Dortmund",
      "Zulassungsstelle Dortmund ohne Termin",
      "Zulassungsservice Dortmund",
    ],
  },

  {
    slug: "essen",
    name: "Essen",
    inName: "in Essen",
    description:
      `Kfz-Zulassung in Essen ohne Behördengang: Wir erledigen Zulassung, Ummeldung und Abmeldung digital bei der Essener Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Essen hat mit dem einzelnen Buchstaben E eines der kürzesten Kennzeichen-Kürzel Deutschlands – und wer mag, wählt die Buchstaben und Ziffern dahinter selbst. Wer eine bestimmte Kombination will, kann sie vorab reservieren lassen; ob sie noch frei ist, zeigt erst die Verfügbarkeitsprüfung. Und für die Zuteilung braucht es ohnehin den Weg über die Zulassungsbehörde der Stadt Essen, die seit Januar 2026 an der Altendorfer Straße 101 sitzt.",
      "Genau den nehmen wir Ihnen ab: Sie nennen uns Ihre Wunschkombination (gern mit zwei, drei Alternativen), wir prüfen die Verfügbarkeit, reservieren und wickeln die komplette Zulassung digital bei der Essener Behörde ab. Auch ganz ohne Wunschkennzeichen gilt: Unterlagen fotografieren, Vollmacht bestätigen, E-Schilder und Papiere kommen versichert zu Ihnen – vom Südviertel bis Katernberg.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "E" },
      { label: "Zuständige Behörde", value: "Zulassungsbehörde der Stadt Essen (Einwohneramt)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Wie stehen die Chancen auf ein kurzes E-Wunschkennzeichen?",
        answer:
          "Das hängt allein davon ab, ob Ihre Kombination noch frei ist – eine Prognose geben wir nicht ab. Die Stadt Essen bietet die Reservierung von Wunschkennzeichen online an; wir prüfen die Verfügbarkeit Ihrer Kombination und reservieren sie, wenn sie frei ist. Nennen Sie uns am besten mehrere Varianten in Ihrer Wunschreihenfolge.",
      },
      {
        question: "Verwechseln Behörden das E-Kennzeichen mit dem E für Elektroautos?",
        answer:
          "Nein. Das Unterscheidungszeichen „E“ am Anfang steht für Essen; das „E“ am Ende ist die freiwillige Kennzeichnung für Elektrofahrzeuge nach dem Elektromobilitätsgesetz. Beides ist kombinierbar – ein Essener E-Auto kann also vorn und hinten ein E tragen, und wir beantragen das E-Kennzeichen für Elektrofahrzeuge auf Wunsch mit.",
      },
      {
        question: "Brauche ich bei der Zulassungsbehörde Essen einen Termin – und wofür ist der Schnellschalter da?",
        answer:
          "Für eine persönliche Vorsprache verlangt die Zulassungsbehörde Essen nach eigenen Angaben einen Termin. Für bestimmte kurze Anliegen gibt es dort im 2. Obergeschoss einen Schnellschalter ohne vorherige Terminvereinbarung – die Stadt nennt unter anderem kurzfristig notwendige Außerbetriebsetzungen, Kennzeichenreservierungen, Änderungen der Halterdaten und die Ersatz-Zulassungsbescheinigung Teil I. Außerdem bietet die Stadt Vorgänge wie Neuzulassung, Umschreibung, Wiederzulassung und Außerbetriebsetzung online über i-Kfz an. Wenn Sie uns beauftragen, buchen Sie keinen eigenen Termin: Sie reichen Ihre Unterlagen digital ein, den Behördenvorgang übernehmen wir.",
      },
      {
        question: "Wo sitzt die Kfz-Zulassungsstelle der Stadt Essen nach dem Umzug?",
        answer:
          "An der Altendorfer Straße 101, 45143 Essen, im Westviertel. Dorthin ist die Zulassungsbehörde der Stadt Essen – sie gehört zum Einwohneramt – im Januar 2026 vom Globus Center in Essen-Steele umgezogen; ältere Wegbeschreibungen nach Steele sind damit überholt. Wir selbst sind ein privater Dienstleister ohne Standort in Essen: Wenn Sie uns beauftragen, entfällt der Weg zur Behörde für Sie.",
      },
      {
        question: "Ich bin mit meinem Auto nach Essen gezogen – wer ist zuständig, und muss ein E-Kennzeichen ans Fahrzeug?",
        answer:
          "Zuständig ist die Zulassungsbehörde der Stadt Essen: Sie ist für Halter da, die in Essen wohnen – auch für alle, die mit ihrem bereits zugelassenen Fahrzeug zugezogen sind. Ein E-Kennzeichen ist dabei kein Muss: Nach den Angaben der Stadt können bei der Umschreibung auch Kennzeichen mit auswärtiger Städtekennung übernommen werden. Ob Sie Ihr bisheriges Kennzeichen weiterfahren oder auf E wechseln, entscheiden Sie – wir setzen beides für Sie um.",
      },
      {
        question: "Wie reiche ich meine Unterlagen für die Zulassung in Essen ein?",
        answer:
          "Einfach als Foto – per Upload oder WhatsApp. Wir prüfen alles auf Vollständigkeit, Sie bestätigen die digitale Vollmacht, und wir führen den Vorgang bei der Essener Behörde durch. Persönlich erscheinen müssen Sie nirgends.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Essen",
      "Auto anmelden Essen",
      "Wunschkennzeichen Essen",
      "Zulassungsstelle Essen ohne Termin",
      "Auto ummelden Essen",
    ],
  },

  {
    slug: "duisburg",
    name: "Duisburg",
    inName: "in Duisburg",
    description:
      `Kfz-Zulassung in Duisburg ohne Behördengang: Zulassung, Umschreibung und Abmeldung digital bei der Duisburger Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Logistikstandort Duisburg: Rund um den größten Binnenhafen Europas sind Transporter, Anhänger und Firmenfahrzeuge das Rückgrat vieler Betriebe – und jedes davon muss zugelassen werden. Wer tagsüber auf Tour oder im Betrieb gebraucht wird, hat für den Gang zum Straßenverkehrsamt der Stadt Duisburg schlicht keine Zeit.",
      "Deshalb wickeln wir den Vorgang digital ab: Unterlagen als Foto einreichen, digitale Vollmacht bestätigen – wir erledigen Zulassung oder Umschreibung bei der zuständigen Duisburger Behörde und senden DU-Kennzeichen und Papiere versichert an Privatadresse oder Firmensitz. Das gilt für den privaten Pkw genauso wie für den Sprinter des Handwerksbetriebs oder den neuen Anhänger.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "DU" },
      { label: "Zuständige Behörde", value: "Straßenverkehrsamt der Stadt Duisburg – Zulassungsbehörde" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Lassen Sie auch Transporter und Anhänger in Duisburg zu?",
        answer:
          "Ja – Pkw, Transporter, Anhänger und Krafträder laufen bei uns über denselben digitalen Ablauf. Bei Zulassung auf eine Firma benötigen wir zusätzlich den Handelsregisterauszug oder die Gewerbeanmeldung.",
      },
      {
        question: "Können Sie mehrere Fahrzeuge unseres Betriebs auf einmal zulassen?",
        answer:
          "Ja, als Sammelvorgang mit einer einzigen Vollmacht pro Halter. Für Betriebe mit regelmäßigem Bedarf bieten wir Staffelkonditionen – Details auf unserer Gewerbe-Seite.",
      },
      {
        question: "Was brauche ich für eine Neuzulassung in Duisburg?",
        answer:
          "Zulassungsbescheinigung Teil II (bzw. CoC beim Neuwagen), Ausweis, eVB-Nummer der Versicherung und ein SEPA-Mandat für die Kfz-Steuer. Alles reichen Sie als Foto ein – wir prüfen die Unterlagen, bevor der Vorgang zur Behörde geht.",
      },
      {
        question: "Unser Firmensitz ist Duisburg – welche Zulassungsbehörde ist für unsere Fahrzeuge zuständig?",
        answer:
          "Bei Unternehmen ist nach Angaben der Stadt Duisburg die Zulassungsbehörde des Firmensitzes oder des Ortes der beteiligten Niederlassung zuständig, bei Privatpersonen die des Wohnorts. Liegt der Sitz bzw. Wohnort in Duisburg, ist das Straßenverkehrsamt der Stadt Duisburg zuständig; neu zugeteilte Kennzeichen tragen dann das Kürzel DU.",
      },
      {
        question: "Braucht man beim Straßenverkehrsamt Duisburg einen Termin für die Zulassung?",
        answer:
          "Ja. Nach Angaben der Stadt Duisburg sind Vorsprachen im Straßenverkehrsamt (Theodor-Heuss-Straße 80, 47167 Duisburg) nur mit vorheriger Terminvereinbarung möglich; Termine für die Zulassungsbehörde bucht man online. Gezahlt wird dort seit dem 03.08.2026 ausschließlich bargeldlos. Beauftragen Sie uns, brauchen Sie keinen eigenen Termin – wir wickeln den Vorgang digital bei der Behörde ab.",
      },
      {
        question: "Gibt es in Duisburg auch die Online-Zulassung der Stadt (i-Kfz)?",
        answer:
          "Ja, die Stadt Duisburg führt die internetbasierte Kfz-Zulassung (i-Kfz) als Online-Service in ihrem Stadtportal. Wer den Antrag dort nicht selbst stellen möchte, gibt den Vorgang an uns ab: Unterlagen als Foto einreichen, Vollmacht digital bestätigen – wir prüfen alles und übernehmen den Behördenteil. Einen Personalausweis mit Online-Funktion (eID) benötigen Sie bei uns nicht.",
      },
      {
        question: "Kann ich ein kurzes Wunschkennzeichen wie DU-A1 online reservieren?",
        answer:
          `Nein. Laut Straßenverkehrsamt Duisburg lassen sich zwei- oder dreistellige Kombinationen (z. B. DU-A1, DU-BB9 oder DU-C25) nicht online reservieren, sondern ausschließlich im Straßenverkehrsamt selbst. Solche Kurzkombinationen können wir deshalb nicht digital für Sie sichern. Für andere Wunschkombinationen übernehmen wir Prüfung und Reservierung mit unserem Wunschkennzeichen-Service für ${P.wunschkennzeichen}.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Duisburg",
      "Auto anmelden Duisburg",
      "Transporter zulassen Duisburg",
      "Zulassungsstelle Duisburg ohne Termin",
      "Zulassungsservice Duisburg",
    ],
  },

  {
    slug: "bochum",
    name: "Bochum",
    inName: "in Bochum",
    description:
      `Kfz-Zulassung in Bochum ohne Behördengang: Neuzulassung, Ummeldung und Abmeldung digital bei der Bochumer Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Wer zum Studium an der Ruhr-Universität oder der Hochschule Bochum in die Stadt zieht und das erste eigene Auto mitbringt – etwa einen günstigen Gebrauchten von den Eltern oder aus den Kleinanzeigen –, steht gleich vor mehreren Fragen auf einmal: umschreiben, ummelden, Kennzeichen behalten?",
      "Wir beantworten sie nicht nur, wir erledigen sie: Sie schicken uns Fotos der Unterlagen, wir wickeln den Vorgang digital beim Büro für Kfz-Angelegenheiten der Stadt Bochum ab – Umschreibung auf den eigenen Namen, Adressänderung nach dem Umzug ins WG-Zimmer oder die erste Neuzulassung. BO-Kennzeichen und Papiere kommen versichert an Ihre Adresse, ohne dass eine Vorlesung ausfallen muss.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "BO" },
      { label: "Zuständige Behörde", value: "Büro für Kfz-Angelegenheiten der Stadt Bochum" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich übernehme das Auto meiner Eltern – was muss ich in Bochum tun?",
        answer:
          "Das Fahrzeug wird auf Sie als neuen Halter umgeschrieben; dafür brauchen wir unter anderem beide Zulassungsbescheinigungen, Ihren Ausweis und Ihre eigene eVB-Nummer. Das bisherige Kennzeichen dürfen Sie seit 2019 auch beim Halterwechsel behalten – selbst wenn es nicht aus Bochum stammt.",
      },
      {
        question: "Zum Studium nach Bochum gezogen – muss ich mein Auto überhaupt ummelden?",
        answer:
          "Ja, wenn Bochum Ihr Hauptwohnsitz wird, muss die neue Adresse in die Fahrzeugpapiere. Zuständig ist dann das Büro für Kfz-Angelegenheiten der Stadt Bochum – es betreut Halter mit Wohnsitz oder Firmensitz in Bochum. Ihr bisheriges Kennzeichen dürfen Sie dank bundesweiter Kennzeichenmitnahme behalten. Wir erledigen die Ummeldung digital – nur bei einem reinen Nebenwohnsitz bleibt das Fahrzeug am Hauptwohnsitz gemeldet.",
      },
      {
        question: "Brauche ich für das Büro für Kfz-Angelegenheiten der Stadt Bochum einen Termin?",
        answer:
          "Für den Besuch vor Ort ja: Nach Angaben der Stadt Bochum ist eine persönliche Vorsprache im Büro für Kfz-Angelegenheiten (Bulksmühle 17) nur mit Termin möglich; gebucht wird über die Online-Terminbuchung der Stadt oder die Behördennummer 115. Wenn Sie uns als privaten Zulassungsdienst beauftragen, brauchen Sie keinen eigenen Termin – Sie reichen die Unterlagen digital ein, den Behördenvorgang übernehmen wir für Sie.",
      },
      {
        question: "Kann ich mein Auto in Bochum auch selbst online zulassen?",
        answer:
          "Ja. Die Stadt Bochum bietet dafür ein eigenes Online-Portal für die Kfz-Zulassung an; dort lassen sich nach Angaben der Stadt alle gängigen Fahrzeug-Zulassungen und -Abmeldungen von zu Hause beantragen. Wer den Online-Antrag nicht selbst stellen möchte, beauftragt uns: Sie senden Fotos der Unterlagen und erteilen eine digitale Vollmacht, den Antrag bei der Behörde stellen wir.",
      },
      {
        question: "Wie komme ich an ein BO-Wunschkennzeichen?",
        answer:
          `Die Stadt Bochum bietet eine Online-Reservierung für Wunschkennzeichen an und erhebt dafür eine Reservierungsgebühr sowie bei der Zuteilung eine weitere Gebühr; eine laufende Reservierung lässt sich kurz vor Ablauf verlängern. Wenn wir Ihr Fahrzeug zulassen, übernehmen wir Reservierung und Zuteilung Ihrer BO-Wunschkombination auf Wunsch mit – für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr.`,
      },
      {
        question: "Was kostet mich das als Studentin oder Student?",
        answer:
          `Denselben fairen Festpreis wie alle: ${P.zulassung} inklusive amtlicher Gebühren und Versand, neue Kennzeichenschilder zzgl. ${P.kennzeichen}. Dafür entfallen Terminbuchung, Anfahrt und Zeit vor Ort.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Bochum",
      "Auto anmelden Bochum",
      "Auto ummelden Bochum Studenten",
      "Zulassungsstelle Bochum ohne Termin",
      "Zulassungsservice Bochum",
    ],
  },

  {
    slug: "wuppertal",
    name: "Wuppertal",
    inName: "in Wuppertal",
    description:
      `Kfz-Zulassung in Wuppertal ohne Behördengang: Wir erledigen Zulassung, Ummeldung und Abmeldung digital bei der Wuppertaler Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Wuppertal zieht sich lang durchs Tal der Wupper – wer in Vohwinkel wohnt und in Oberbarmen arbeitet, kennt die Wege durch die Stadt. Wer zudem täglich nach Düsseldorf, Köln oder ins Ruhrgebiet pendelt, ist werktags tagsüber gar nicht in der Stadt. Ein Termin bei der Kfz-Zulassungsstelle am Döppersberg, die vor allem vormittags geöffnet hat, passt in diesen Alltag oft nicht hinein.",
      "Muss er auch nicht: Ihre Zulassung, Umschreibung oder Abmeldung reichen Sie abends vom Sofa aus ein – Unterlagen fotografieren, digitale Vollmacht bestätigen. Wir führen den Vorgang bei der Kfz-Zulassungsstelle der Stadt Wuppertal durch und senden Ihnen die gestempelten W-Kennzeichen samt Papieren versichert nach Hause, egal in welchen Stadtteil.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "W" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Stadt Wuppertal" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich bin tagsüber nie zu Hause – wie bekomme ich meine Kennzeichen?",
        answer:
          "Der Versand erfolgt versichert mit Sendungsverfolgung an eine Adresse Ihrer Wahl – das kann auch Ihre Arbeitsstelle in Düsseldorf sein. Den Zulassungsvorgang selbst reichen Sie ohnehin komplett digital ein, zu jeder Uhrzeit.",
      },
      {
        question: "Ich ziehe innerhalb Wuppertals um – muss das Auto neu zugelassen werden?",
        answer:
          "Nein, es genügt eine Adressänderung in der Zulassungsbescheinigung Teil I. Kennzeichen und Papiere bleiben ansonsten unverändert. Die Stadt Wuppertal nimmt diese Adressänderung nach eigenen Angaben auch ohne Termin am Schnellschalter der Kfz-Zulassungsstelle an, sofern die Unterlagen vollständig sind. Wer sich den Weg zum Döppersberg sparen möchte, beauftragt uns – wir erledigen die Aktualisierung digital bei der Wuppertaler Behörde.",
      },
      {
        question: "Mein neuer Arbeitgeber stellt mir ein Auto – wer meldet das an?",
        answer:
          "Beides ist möglich: Wir lassen das Fahrzeug auf Ihren Arbeitgeber als Halter zu (mit Handelsregisterauszug und Firmenvollmacht) oder auf Sie privat. Klären Sie kurz mit der Firma, wer Halter sein soll – davon hängt auch die Zuständigkeit ab: Nach Angaben der Stadt Wuppertal ist die Zulassungsstelle des Hauptwohnsitzes zuständig, bei Firmen die am Firmensitz – die Wuppertaler Behörde also nur, wenn die Firma ihren Sitz in Wuppertal hat. Sitzt Ihr Arbeitgeber in einer anderen Stadt, läuft die Firmenzulassung über die dortige Behörde; auch das übernehmen wir.",
      },
      {
        question: "Kann ich bei der Zulassungsstelle Wuppertal ohne Termin vorsprechen?",
        answer:
          "Nach Angaben der Stadt ist ein persönlicher Besuch der Kfz-Zulassungsstelle (Döppersberg 41) nur mit Termin möglich. Ohne Termin sind am Schnellschalter bei vollständigen Unterlagen unter anderem Außerbetriebsetzungen, die Ersatz-Zulassungsbescheinigung Teil I, Feinstaubplaketten und Namensänderungen möglich. Termine lassen sich online über die Terminvergabe der Stadt buchen – pro Person oder Unternehmen höchstens zwei, und die Buchung muss auf den Namen der Person laufen, für die das Anliegen bestimmt ist. Wenn Sie uns beauftragen, brauchen Sie selbst keinen Termin bei der Behörde.",
      },
      {
        question: "Bietet die Stadt Wuppertal eine eigene Online-Zulassung an?",
        answer:
          "Ja. Die Kfz-Zulassungsstelle verweist für ihre Online-Dienste auf das Serviceportal der Stadt Wuppertal; dort stellen Sie den Antrag selbst. Für die Erstzulassung nennt die Stadt online eine niedrigere Verwaltungsgebühr als am Schalter. Unser Service ist die Alternative, wenn Sie den Vorgang lieber abgeben möchten: Wir prüfen Ihre Unterlagen und stellen den Antrag mit Ihrer Vollmacht bei der Wuppertaler Behörde.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Wuppertal",
      "Auto anmelden Wuppertal",
      "Zulassungsstelle Wuppertal ohne Termin",
      "Auto ummelden Wuppertal",
      "Zulassungsservice Wuppertal",
    ],
  },

  {
    slug: "bielefeld",
    name: "Bielefeld",
    inName: "in Bielefeld",
    description:
      `Kfz-Zulassung in Bielefeld ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung digital bei der Bielefelder Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Bielefeld ist als kreisfreie Stadt von den Kreisen Gütersloh, Herford und Lippe umgeben – jeder mit eigener Zulassungsbehörde und eigenen Kennzeichen. Wer ein Auto im Nachbarkreis kauft oder von dort zuzieht, hat es mit wechselnden Zuständigkeiten zu tun: Sobald Ihr Hauptwohnsitz in Bielefeld liegt, ist das Ordnungsamt der Stadt mit seiner Zulassungsbehörde in der Paulusstraße 8 zuständig.",
      "Für Sie bleibt der Ablauf immer gleich: Unterlagen als Foto, digitale Vollmacht – wir wickeln den Vorgang bei der Kfz-Zulassungsbehörde der Stadt Bielefeld ab und liefern BI-Kennzeichen und Papiere versichert zu Ihnen. Ob das Fahrzeug vorher ein GT-, HF- oder LIP-Kennzeichen trug, spielt dabei keine Rolle – die Umschreibung auf Ihre Bielefelder Adresse ist Routine.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "BI" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Stadt Bielefeld (Ordnungsamt)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich habe ein Auto in Gütersloh gekauft – kann ich das GT-Kennzeichen behalten?",
        answer:
          "Ja. Seit 2019 kann das Kennzeichen auch beim Halterwechsel bundesweit übernommen werden – das GT-Schild darf also mit nach Bielefeld. Alternativ wechseln wir bei der Umschreibung auf ein BI-Kennzeichen, gern als Wunschkombination.",
      },
      {
        question: "Kann ich ohne Termin zur Zulassungsbehörde in der Paulusstraße?",
        answer:
          "Für die meisten Anliegen nicht: Die Kfz-Zulassungsbehörde der Stadt Bielefeld (Paulusstraße 8) hat die Privatkundenbedienung nach eigenen Angaben vollständig auf Terminvereinbarungen umgestellt. Ohne Termin nimmt die Behörde nur einzelne Anliegen an, darunter Adress- und Namensänderungen innerhalb Bielefelds, Außerbetriebsetzungen, Kurzzeitkennzeichen sowie den Verlust oder Diebstahl von Kennzeichen oder Fahrzeugschein. Für einige Vorgänge bietet die Stadt außerdem die internetbasierte Fahrzeugzulassung (i-Kfz) über ihr Online-Portal an. Wenn Sie uns beauftragen, brauchen Sie selbst keinen Termin – wir übernehmen den Behördenvorgang für Sie.",
      },
      {
        question: "Ist die Bielefelder Zulassungsbehörde auch für Gütersloh, Herford oder Lippe zuständig?",
        answer:
          "Nein. Die Kfz-Zulassungsbehörde der Stadt Bielefeld ist für Halterinnen und Halter mit Hauptwohnsitz in Bielefeld sowie für Unternehmen mit Sitz in der Stadt zuständig. Die Nachbarkreise haben eigene Zulassungsstellen: der Kreis Gütersloh im Kreishaus Gütersloh, der Kreis Herford in Kirchlengern und der Kreis Lippe in Detmold, Bad Salzuflen und Barntrup. Auch bei diesen Behörden wickeln wir Vorgänge digital ab – für Sie ändert sich am Ablauf nichts.",
      },
      {
        question: "Unser Familienbetrieb in Bielefeld braucht regelmäßig Zulassungen – geht das über Sie?",
        answer:
          "Ja. Für Unternehmen mit Sitz in Bielefeld ist ebenfalls die Kfz-Zulassungsbehörde der Stadt zuständig. Einzelne Firmenfahrzeuge lassen wir mit Handelsregisterauszug oder Gewerbeanmeldung auf den Betrieb zu; bei regelmäßigem Bedarf bieten wir Sammelabwicklung mit Staffelkonditionen. So bleibt Ihr Fuhrpark ohne Behördengänge aktuell.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Bielefeld",
      "Auto anmelden Bielefeld",
      "Zulassungsstelle Bielefeld ohne Termin",
      "Auto umschreiben Bielefeld",
      "Zulassungsservice OWL",
    ],
  },

  {
    slug: "bonn",
    name: "Bonn",
    inName: "in Bonn",
    description:
      `Kfz-Zulassung in Bonn ohne Behördengang: Wir übernehmen Zulassung, Ummeldung und Abmeldung digital bei der Bonner Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Bonn ist Zuzugsstadt: Bundesbehörden, UN-Standort, DAX-Konzerne und die Universität holen ständig neue Menschen an den Rhein – oft für einige Jahre, oft mit Auto. Wer gerade Wohnung, Anmeldung und neuen Job jongliert, hat für die Kfz-Zulassungsstelle der Stadt Bonn wenig übrig.",
      `Die Ummeldung nach dem Zuzug erledigen wir deshalb komplett digital: Fahrzeugpapiere und Ausweis fotografieren, Vollmacht bestätigen – wir aktualisieren die Adresse bei der zuständigen Bonner Behörde und klären auf Wunsch gleich den Wechsel auf ein BN-Kennzeichen. Auch wer die Stadt wieder verlässt oder sein Fahrzeug vor einem Auslandsaufenthalt stilllegen will, ist bei uns richtig: Die Abmeldung ist meist ${ZEIT.abmeldung} erledigt.`,
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "BN" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Stadt Bonn" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich ziehe beruflich für drei Jahre nach Bonn – lohnt sich der Kennzeichenwechsel?",
        answer:
          "Das ist Geschmackssache: Pflicht ist nur die Adressänderung in den Papieren, Ihr bisheriges Kennzeichen dürfen Sie bundesweit behalten. Wer sich für BN entscheidet, bekommt von uns Prägung und Zuteilung gleich mitgeliefert – der Aufwand für Sie bleibt derselbe.",
      },
      {
        question: "Ich wohne im Rhein-Sieg-Kreis, arbeite aber in Bonn – welche Behörde ist zuständig?",
        answer:
          "Maßgeblich ist Ihr Wohnsitz, nicht der Arbeitsort: Bonn selbst gehört nicht zum Rhein-Sieg-Kreis, dessen 19 Städte und Gemeinden – darunter Troisdorf – die Bundesstadt auf beiden Rheinseiten umschließen. Für sie ist das Straßenverkehrsamt des Kreises zuständig, mit Zulassungsstellen in Siegburg (rechtsrheinisch) und Meckenheim (linksrheinisch) und dem Kürzel SU. Auch dort wickeln wir Ihren Vorgang digital ab – der Ablauf über uns ist identisch.",
      },
      {
        question: "Braucht man für die Kfz-Zulassungsstelle im Bonner Stadthaus einen Termin?",
        answer:
          "Für die persönliche Vorsprache ja: Nach Angaben der Stadt ist ein Termin erforderlich, wenn der Antrag nicht über das städtische Serviceportal (i-Kfz) gestellt wird – und das Portal setzt einen Ausweis mit aktivierter Online-Ausweisfunktion voraus. Tagesaktuelle Termine schaltet die Stadt je nach Personalkapazität morgens zwischen 7:00 und 7:30 Uhr frei. Über uns brauchen Sie weder Termin noch Online-Ausweis: Sie reichen Ihre Unterlagen digital ein, den Behördenteil übernehmen wir mit Ihrer Vollmacht.",
      },
      {
        question: "Kann man sein Auto auch in den Bezirksrathäusern Beuel, Bad Godesberg oder Hardtberg zulassen?",
        answer:
          "Nur zum Teil: In den drei Außenstellen des Dienstleistungszentrums lassen sich laut Stadt ausgewählte Kfz-Zulassungsanliegen beantragen. Finanzierte oder geleaste Fahrzeuge sowie Elektro-, Oldtimer- und Saisonkennzeichen bearbeitet ausschließlich die Zulassungsstelle im Stadthaus am Berliner Platz 2. Wenn Sie uns beauftragen, müssen Sie keinen der Standorte aufsuchen: Wir sind ein privater Dienstleister ohne Büro in Bonn und reichen Ihren Vorgang digital bei der Bonner Behörde ein.",
      },
      {
        question: "Ich gehe für ein Jahr ins Ausland – was mache ich mit meinem Auto in Bonn?",
        answer:
          `Die einfachste Lösung ist die Außerbetriebsetzung: Wir melden das Fahrzeug meist ${ZEIT.abmeldung} ab, Steuer und Versicherungsbeitrag entfallen ab dann. Bis zu sieben Jahre kann es abgemeldet bleiben und danach wieder zugelassen werden – auch das übernehmen wir bei Ihrer Rückkehr.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Bonn",
      "Auto anmelden Bonn",
      "Auto ummelden Bonn Zuzug",
      "Zulassungsstelle Bonn ohne Termin",
      "Auto abmelden Bonn",
    ],
  },

  {
    slug: "muenster",
    name: "Münster",
    inName: "in Münster",
    description:
      `Kfz-Zulassung in Münster ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung digital bei der Münsteraner Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Münster gilt als Fahrradstadt – und trotzdem geht es im Alltag vieler Münsteraner nicht ohne Auto: für den Weg ins Münsterland, den Wochenendbesuch bei der Familie oder den Job außerhalb der Promenade. Den eigenen Behördengang zur Kfz-Zulassungsstelle der Stadt Münster können Sie sich dabei sparen.",
      "Mit uns bleibt das Rad Ihr Verkehrsmittel und die Zulassung trotzdem erledigt: Unterlagen abfotografieren, digitale Vollmacht bestätigen – wir führen den Vorgang bei der zuständigen Behörde in Münster durch. Auch der Gebrauchtwagenkauf außerhalb der Stadt, etwa im Kreis Steinfurt oder im Kreis Warendorf, ist bei uns Routine: Wir schreiben das Fahrzeug direkt auf Ihre Münsteraner Adresse um und schicken Ihnen die MS-Kennzeichen per versichertem Versand zu.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "MS" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Stadt Münster" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Brauche ich bei der Kfz-Zulassungsstelle der Stadt Münster einen Termin?",
        answer:
          "Für die meisten Anliegen vor Ort ja: Nach Angaben der Stadt Münster werden Kfz-Zulassungsangelegenheiten dort nur nach Terminvereinbarung bearbeitet, neue Online-Termine schaltet die Stadt täglich gegen 8 Uhr frei. Als Ausnahmen ohne Termin nennt sie Kurzzeitkennzeichen, Kfz-Abmeldungen, Adressänderungen innerhalb Münsters, die Umkennzeichnung nach Diebstahl und die Zuteilung neuer Plaketten. Über uns läuft Ihr Vorgang digital – einen Behördentermin buchen Sie dafür nicht.",
      },
      {
        question: "Wo sitzt die Kfz-Zulassungsstelle der Stadt Münster – und haben Sie dort ein Büro?",
        answer:
          "Die Kfz-Zulassungsstelle ist Teil des städtischen Ordnungsamts und sitzt an der Rudolf-Diesel-Straße 7, 48157 Münster, im Gewerbegebiet Kleimannbrücke. Die Stadt führt die Dienststelle dort unter der Bezeichnung „Kfz-Zulassung, Fahrerlaubnisse, Fahrschulen“. Wir selbst sind ein privater Zulassungsdienst ohne Standort in Münster: Für einen Auftrag bei uns fahren Sie nicht dorthin, sondern senden uns Ihre Unterlagen als Foto.",
      },
      {
        question: "Kann ich mein Auto in Münster auch selbst online bei der Stadt zulassen?",
        answer:
          `Ja, die Stadt Münster betreibt ein eigenes i-Kfz-Portal (i-kfz.stadt-muenster.de), über das Sie Fahrzeuge selbst an- oder abmelden können; in der Gebührenübersicht der Stadt sind die i-Kfz-Gebühren niedriger angesetzt als die Gebühren vor Ort. Wenn Sie den Antrag nicht selbst stellen möchten, übernehmen wir das: Sie senden uns Fotos Ihrer Unterlagen, und wir wickeln die Zulassung zum Festpreis von ${P.zulassung} inklusive amtlicher Gebühren ab.`,
      },
      {
        question: "Ich habe ein Auto mit ST- oder WAF-Kennzeichen gekauft – Kennzeichen behalten oder wechseln?",
        answer:
          `Beides geht: Seit 2019 dürfen Sie das Kennzeichen des Vorbesitzers bundesweit übernehmen, auch über Kreisgrenzen hinweg. Wenn Sie lieber ein MS-Kennzeichen möchten, erledigen wir den Wechsel im selben Vorgang – die neuen Schilder kosten ${P.kennzeichen} pro Paar, der Versand ist inklusive.`,
      },
      {
        question: "Ich fahre nur im Sommer Auto oder Wohnmobil – gibt es dafür eine Lösung?",
        answer:
          "Ja, das Saisonkennzeichen: Sie wählen einen festen Zeitraum von 2 bis 11 Monaten, außerhalb dessen das Fahrzeug ohne An- und Abmelderei ruht – und Sie sparen anteilig Steuer und Versicherung. Wir richten den Saisonzeitraum bei der Zulassung direkt mit ein.",
      },
      {
        question: "Wie lange dauert die Zulassung in Münster über KFZ-Zulassungsprofis?",
        answer:
          `In der Regel ${ZEIT.zulassung} ab vollständigen Unterlagen, zuzüglich Versand der Kennzeichen. Eine Terminbuchung bei der Behörde entfällt für Sie vollständig – wir übernehmen den Vorgang mit Ihrer digitalen Vollmacht.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Münster",
      "Auto anmelden Münster",
      "Zulassungsstelle Münster ohne Termin",
      "Auto umschreiben Münsterland",
      "Zulassungsservice Münster",
    ],
  },

  {
    slug: "moenchengladbach",
    name: "Mönchengladbach",
    inName: "in Mönchengladbach",
    description:
      `Kfz-Zulassung in Mönchengladbach ohne Behördengang: Zulassung, Ummeldung und Abmeldung digital bei der Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Am Niederrhein ist die Grenze nah: Von Mönchengladbach ist es nicht weit in die Niederlande, und so landet mancher Fahrzeugkauf jenseits der Grenze – ob EU-Neuwagen mit attraktivem Rabatt oder Gebrauchter aus Roermond. Für solche Fahrzeuge gelten bei der Zulassung besondere Anforderungen: Die Stadt Mönchengladbach bittet darum, Unterlagen und Vorgehensweise in jedem Fall vorab zu klären, und verlangt in der Regel die Vorführung des Fahrzeugs.",
      "Bei Importfahrzeugen prüfen wir deshalb vorab, ob und wie wir den Vorgang für Sie übernehmen können. Standardvorgänge wickeln wir digital ab: Sie senden uns Fotos aller Papiere, wir prüfen auf Vollständigkeit und führen den Vorgang bei der Kfz-Zulassungsstelle der Stadt Mönchengladbach durch – für den Gebrauchten aus Rheydt genauso wie für den Neuwagen vom Gladbacher Händler. Papiere und mitbestellte MG-Kennzeichen kommen per Post zu Ihnen nach Hause.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "MG" },
      { label: "Zuständige Behörde", value: "Zulassungsbehörde der Stadt Mönchengladbach (Ordnungsamt)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Können Sie ein in den Niederlanden gekauftes Auto in Mönchengladbach zulassen?",
        answer:
          "Das hängt vom Einzelfall ab. Die Stadt Mönchengladbach bittet bei importierten Fahrzeugen darum, die erforderlichen Unterlagen und die Vorgehensweise vorab zu klären, und verlangt in der Regel die Vorführung des Fahrzeugs. Schildern Sie uns Ihren Fall vor der Beauftragung – wir prüfen, ob und wie wir den Vorgang für Sie übernehmen können.",
      },
      {
        question: "Gilt der Service auch für Rheydt und die anderen Stadtteile?",
        answer:
          "Ja – Rheydt, Odenkirchen, Wickrath und alle übrigen Stadtteile gehören zur Stadt Mönchengladbach, zuständig ist dieselbe Zulassungsbehörde im Verwaltungsgebäude an der Alsstraße 126. Da der Vorgang digital läuft und die Kennzeichen per Versand kommen, spielt Ihr Stadtteil ohnehin keine Rolle. Außerhalb der Stadtgrenze ist eine andere Behörde zuständig: für Korschenbroich und Jüchen der Rhein-Kreis Neuss (Kürzel NE und GV), für Viersen, Willich und Schwalmtal der Kreis Viersen (VIE und KK) – auch dort wickeln wir Ihren Vorgang bei der zuständigen Stelle ab, der Ablauf bleibt für Sie derselbe.",
      },
      {
        question: "Brauche ich bei der Zulassungsbehörde Mönchengladbach einen Termin?",
        answer:
          "Wenn Sie selbst hingehen, für die meisten Anliegen ja: Nach Angaben der Stadt ist eine Bearbeitung ohne Termin nur für Anliegen des Sonderschalters möglich – dazu zählen unter anderem die Außerbetriebsetzung, die Adressänderung bei einem Umzug innerhalb Mönchengladbachs sowie Feinstaub- und Stempelplaketten. Für eine Zulassung oder Umschreibung vereinbaren Sie vorab einen Termin, das geht online über das Terminportal der Stadt. Beauftragen Sie uns, entfällt die Terminbuchung für Sie: Wir führen den Vorgang mit Ihrer Vollmacht digital bei der Behörde durch.",
      },
      {
        question: "Kann ich mein Auto in Mönchengladbach auch selbst online zulassen?",
        answer:
          `Ja. Die Stadt Mönchengladbach bietet die Online-Zulassung (i-Kfz) an. Sie brauchen dafür nach Angaben der Stadt einen Personalausweis mit aktivierter Online-Ausweisfunktion und ein BundID-Konto, bezahlt wird online per PayPal oder Kreditkarte. Wer das Portal sicher bedienen kann, zahlt dort nur die amtlichen Gebühren. Bei uns geben Sie den Vorgang stattdessen ab: Wir prüfen Ihre Unterlagen und stellen den Antrag mit Ihrer Vollmacht – zum Festpreis von ${P.zulassung}.`,
      },
      {
        question: "Kann eine Zulassung in Mönchengladbach an offenen Gebühren bei der Stadt scheitern?",
        answer:
          "Ja. Die Stadt Mönchengladbach weist darauf hin, dass ein Fahrzeug nur zugelassen werden kann, wenn bei der Stadtkasse keine Rückstände aus früheren Zulassungsvorgängen offen sind – gemeint sind Gebühren oder Auslagen. Bestehen solche Forderungen, klären Sie diese am besten vorab direkt mit der Stadtkasse. Das gilt auch dann, wenn wir den Vorgang für Sie einreichen.",
      },
      {
        question: "Was kostet die Zulassung in Mönchengladbach?",
        answer:
          `${P.zulassung} als Komplettpreis inklusive amtlicher Gebühren und versichertem Versand, MG-Kennzeichenschilder auf Wunsch zzgl. ${P.kennzeichen} pro Paar. Die Abmeldung kostet ${P.abmeldung} und ist meist ${ZEIT.abmeldung} erledigt.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Mönchengladbach",
      "Auto anmelden Mönchengladbach",
      "Zulassungsstelle Mönchengladbach ohne Termin",
      "Auto ummelden Mönchengladbach",
    ],
  },

  {
    slug: "gelsenkirchen",
    name: "Gelsenkirchen",
    inName: "in Gelsenkirchen",
    description:
      `Kfz-Zulassung in Gelsenkirchen ohne Behördengang: Zulassung, Umschreibung und Abmeldung digital bei der Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Im Ruhrgebiet verschwimmen die Stadtgrenzen: Wer in Gelsenkirchen wohnt, kauft sein Auto vielleicht in Essen, arbeitet in Herne – oder ist selbst erst aus einer anderen Stadt nach Buer oder Horst gezogen. Früher bedeuteten Autokauf und Umzug über die Stadtgrenze hinweg in der Regel neue Schilder – heute nicht mehr, denn Kennzeichen dürfen bei Umzug (seit 2015) und sogar beim Halterwechsel (seit 2019) bundesweit mitgenommen werden.",
      "Was bleibt, ist der Papierkram bei der Fahrzeug-Zulassungsstelle der Stadt Gelsenkirchen – und den übernehmen wir: Umschreibung nach dem Kauf in einer anderen Stadt, Adressänderung nach dem Umzug oder klassische Neuzulassung mit GE-Kennzeichen. Sie reichen alles digital als Foto ein, wir wickeln den Vorgang bei der zuständigen Behörde ab und senden Kennzeichen und Papiere versichert zu Ihnen.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "GE" },
      { label: "Zuständige Behörde", value: "Fahrzeug-Zulassungsstelle der Stadt Gelsenkirchen" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich ziehe von Essen nach Gelsenkirchen – brauche ich neue Kennzeichen?",
        answer:
          "Nein. Ihr E-Kennzeichen dürfen Sie dank bundesweiter Kennzeichenmitnahme behalten – geändert wird nur die Adresse in der Zulassungsbescheinigung. Wenn Sie lieber auf GE wechseln möchten, erledigen wir das im selben Vorgang mit.",
      },
      {
        question: "Kann ich bei der Zulassungsstelle Gelsenkirchen ohne Termin vorsprechen?",
        answer:
          "Nein. Nach Angaben der Stadt ist für alle Vorsprachen in der Fahrzeug-Zulassungsstelle an der Wildenbruchstraße 10 ein Termin nötig, den Sie online oder telefonisch vereinbaren. Zusätzliche Tagestermine gibt die Stadt täglich ab 7:30 Uhr frei, soweit verfügbar. Wenn Sie uns beauftragen, buchen Sie keinen eigenen Termin: Sie reichen Ihre Unterlagen digital ein, den Behördenteil übernehmen wir.",
      },
      {
        question: "Bietet die Stadt Gelsenkirchen die Kfz-Zulassung auch online an?",
        answer:
          `Ja. Über das Serviceportal der Stadt Gelsenkirchen lassen sich Fahrzeuge online zulassen, umschreiben und außer Betrieb setzen sowie Wunschkennzeichen reservieren (i-Kfz). Wenn Sie den Online-Antrag nicht selbst stellen möchten, übernehmen wir den Vorgang als privater Zulassungsdienst für Sie – die Zulassung zum Festpreis von ${P.zulassung}.`,
      },
      {
        question: "Ist die Gelsenkirchener Zulassungsstelle auch für Gladbeck oder Herten zuständig?",
        answer:
          "Nein. Die Fahrzeug-Zulassungsstelle der Stadt Gelsenkirchen ist für die Stadt Gelsenkirchen zuständig. Gladbeck und Herten gehören zum Kreis Recklinghausen – dort ist das Straßenverkehrsamt des Kreises in Marl zuständig, vergeben werden die Kürzel RE, CAS und GLA. Maßgeblich ist Ihr Wohnsitz; wir wickeln den Vorgang digital bei der jeweils zuständigen Behörde ab.",
      },
      {
        question: "Das Auto läuft noch auf meinen Partner – können wir es auf mich umschreiben?",
        answer:
          "Ja, das ist eine normale Halterumschreibung: Wir benötigen beide Zulassungsbescheinigungen, Ihren Ausweis und eine eVB-Nummer Ihrer Versicherung. Der Vorgang läuft digital bei der Gelsenkirchener Behörde, das Kennzeichen kann dabei bleiben.",
      },
      {
        question: "Mein altes Auto ist ein wirtschaftlicher Totalschaden – wie werde ich es los?",
        answer:
          `Erst abmelden, dann verwerten oder verkaufen: Die Außerbetriebsetzung erledigen wir für ${P.abmeldung} meist ${ZEIT.abmeldung}, damit Steuer und Versicherung nicht weiterlaufen. Bei Verschrottung reichen wir den Verwertungsnachweis des zertifizierten Betriebs mit ein.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Gelsenkirchen",
      "Auto anmelden Gelsenkirchen",
      "Auto umschreiben Gelsenkirchen",
      "Zulassungsstelle Gelsenkirchen ohne Termin",
      "Auto abmelden Gelsenkirchen",
    ],
  },
  {
    slug: "bremen",
    name: "Bremen",
    inName: "in Bremen",
    description:
      `Kfz-Zulassung in Bremen ohne Behördengang: Zulassung, Ummeldung und Abmeldung digital bei der Bremer Behörde erledigt – Zulassung zum Festpreis von ${P.zulassung}.`,
    intro: [
      "Bremen ist ein Bundesland aus zwei Städten – mit einer Besonderheit: Das Kürzel HB steht für die Hansestadt und gilt für Bremen wie für Bremerhaven. Wer in der Stadt Bremen als Privatperson ein Fahrzeug vor Ort anmelden will, braucht dafür einen Termin beim Bürgeramt – für viele zwischen Job, Familie und Alltag schlicht ein Termin zu viel.",
      "Diesen Termin nehmen wir Ihnen ab: Sie fotografieren Ihre Unterlagen, bestätigen die digitale Vollmacht, und wir wickeln den Vorgang bei der zuständigen Bremer Behörde ab. Ihre gestempelten HB-Kennzeichen und Papiere kommen versichert zu Ihnen – ob in die Neustadt, nach Schwachhausen oder nach Vegesack.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "HB" },
      { label: "Zuständige Behörde", value: "Bürgeramt Bremen – Kfz-Zulassung (BürgerServiceCenter Stresemannstraße und Nord)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Brauche ich für die Kfz-Zulassung beim Bürgeramt Bremen einen Termin?",
        answer:
          "Für den eigenen Behördengang ja: Laut Bürgeramt werden Kfz-Zulassungsanträge von Privatkundinnen und Privatkunden nur nach vorheriger Terminvereinbarung bearbeitet, und zwar in den BürgerServiceCentern Stresemannstraße und Bremen-Nord. Ausgenommen sind Außerbetriebsetzungen und Kurzzeitkennzeichen, die ohne Terminvereinbarung möglich sind. Wenn Sie uns beauftragen, brauchen Sie selbst keinen Termin: Sie reichen Ihre Unterlagen digital ein, den Behördenteil übernehmen wir.",
      },
      {
        question: "Wo sitzt die Kfz-Zulassungsstelle in Bremen – und haben Sie dort ein Büro?",
        answer:
          "Das Bürgeramt Bremen bearbeitet Zulassungen an zwei Standorten: im BürgerServiceCenter-Stresemannstraße (Stresemannstraße 48, 28207 Bremen), wo auch die Zentrale Kfz-Zulassungsbehörde sitzt, und im BürgerServiceCenter-Nord (Gerhard-Rohlfs-Straße 62, 28757 Bremen). Laut Bürgeramt ist das Behördenzentrum Stresemannstraße wegen einer Baustelle voraussichtlich bis Sommer 2028 nicht direkt von der Haltestelle Julius-Brecht-Allee (Linie 1) erreichbar, sondern über die Gartenstadt Vahr, Insterburger Straße. Wir selbst sind ein privater Zulassungsdienst ohne Niederlassung in Bremen – Ihren Vorgang wickeln wir digital bei der Behörde ab.",
      },
      {
        question: "Warum steht HB auf Bremer Kennzeichen – und gilt das auch für Bremerhaven?",
        answer:
          "HB steht für Hansestadt Bremen und wird im gesamten Land Bremen ausgegeben – also auch in Bremerhaven, dort ist allerdings die dortige Behörde zuständig. Wir wickeln Ihren Vorgang digital bei der jeweils zuständigen Stelle ab.",
      },
      {
        question: "Bietet die Stadt Bremen auch eine Online-Zulassung (i-Kfz) an?",
        answer:
          `Ja. Das Bürgeramt Bremen verweist auf seiner Serviceseite auf die Online-Fahrzeugzulassung (i-Kfz) der Stadt. Dort stellen Sie den Antrag selbst, weisen sich in der Regel elektronisch aus und zahlen nur die amtlichen Gebühren. Bei uns geben Sie den Vorgang ab: Wir prüfen Ihre Unterlagen und stellen den Antrag mit Ihrer Vollmacht bei der Bremer Behörde – die Zulassung zum Festpreis von ${P.zulassung}.`,
      },
      {
        question: "Ich ziehe aus Niedersachsen nach Bremen – muss ich neue Schilder kaufen?",
        answer:
          "Nein. Dank der bundesweiten Kennzeichenmitnahme dürfen Sie Ihr bisheriges Kennzeichen behalten, nur die Adresse in den Fahrzeugpapieren wird geändert. Wer lieber auf HB wechselt, bekommt die neuen Schilder von uns gleich mitgeliefert.",
      },
      {
        question: "Übernehmen Sie auch Fahrzeuge von Bremer Firmen und Selbstständigen?",
        answer:
          "Ja – vom einzelnen Handwerker-Transporter bis zur Flotte eines Logistikbetriebs rund um die Häfen. Die Zulassung auf die Firma erledigen wir mit Handelsregisterauszug bzw. Gewerbeanmeldung, komplett digital.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Bremen",
      "Auto anmelden Bremen",
      "Zulassungsstelle Bremen ohne Termin",
      "Auto ummelden Bremen",
      "Zulassungsservice Bremen",
    ],
  },

  {
    slug: "dresden",
    name: "Dresden",
    inName: "in Dresden",
    description:
      `Kfz-Zulassung in Dresden ohne Behördengang: Wir übernehmen Neuzulassung, Ummeldung und Abmeldung bei der Dresdner Behörde – digital, Festpreis ${P.zulassung}.`,
    intro: [
      "Wer in Dresden wohnt oder neu in die Stadt zieht, wendet sich für Zulassung, Umschreibung und Abmeldung an die Kfz-Zulassungsbehörde der Landeshauptstadt Dresden – ein Sachgebiet des Ordnungsamts in der Hauboldstraße 7. Der Zutritt ist dort nach Angaben der Stadt nur mit Terminvereinbarung möglich; Termine lassen sich online bis zu 14 Tage im Voraus buchen.",
      "Statt dort einen Termin zu buchen, reichen Sie Ihre Unterlagen bei uns als Foto ein und bestätigen die digitale Vollmacht. Wir führen Zulassung, Umschreibung oder Abmeldung bei der Dresdner Behörde durch und senden Ihnen DD-Kennzeichen und Papiere versichert nach Hause – gerade für frisch Zugezogene ein einfacher Weg, das Thema Auto abzuhaken.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "DD" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Landeshauptstadt Dresden" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich ziehe beruflich nach Dresden – wie schnell ist mein Auto umgemeldet?",
        answer:
          `In der Regel innerhalb von ${ZEIT.zulassungDativ} ab vollständigen Unterlagen, zuzüglich Versand. Sie müssen dafür weder einen Termin buchen noch persönlich erscheinen – der Vorgang läuft digital bei der Dresdner Behörde.`,
      },
      {
        question: "Brauche ich für die Kfz-Zulassungsbehörde in der Hauboldstraße einen Termin?",
        answer:
          "Für den Besuch vor Ort ja: Nach Angaben der Landeshauptstadt ist der Zutritt zur Kfz-Zulassungsbehörde in der Hauboldstraße 7 nur mit Terminvereinbarung möglich, auch persönliche Vorsprachen während der Öffnungszeiten setzen einen Termin voraus. Buchen lassen sich Termine online bis zu 14 Tage im Voraus. Beauftragen Sie uns, brauchen Sie keinen eigenen Behördentermin: Wir sind ein privater Zulassungsdienst ohne Standort in Dresden und wickeln Ihren Vorgang digital bei der Dresdner Behörde ab.",
      },
      {
        question: "Ich wohne nicht in Dresden, sondern in Pirna, Freital oder Meißen – ist die Dresdner Behörde trotzdem zuständig?",
        answer:
          "Nein. Die Kfz-Zulassungsbehörde der Landeshauptstadt ist für Antragsteller innerhalb der Stadt Dresden und bei einem Wohnsitzwechsel nach Dresden zuständig. Pirna und Freital sind Standorte der Kfz-Zulassung des Landratsamts Sächsische Schweiz-Osterzgebirge, in Meißen sitzt die Hauptstelle der Kfz-Zulassung des Landratsamts Meißen; dort gibt es Kürzel wie PIR, FTL oder MEI statt DD. Beauftragen können Sie uns in beiden Fällen: Wir wickeln den Vorgang digital bei der Behörde ab, die für Ihren Wohnsitz zuständig ist.",
      },
      {
        question: "Bietet die Stadt Dresden selbst eine Online-Zulassung über i-Kfz an?",
        answer:
          "Ja. Die Landeshauptstadt Dresden bietet die Online-Zulassung und Außerbetriebsetzung von Fahrzeugen über ein i-Kfz-Portal an. Nach Angaben der Stadt können dort auch Saison-, Oldtimer- und E-Kennzeichen vergeben werden, andere Sonderkennzeichen dagegen nicht. Möchten Sie den Antrag nicht selbst stellen, übernehmen wir den Vorgang für Sie – als privater Dienstleister, unabhängig von der Stadt.",
      },
      {
        question: "Kann ich mein altes Kennzeichen in Dresden weiterfahren?",
        answer:
          "Ja. Die Kennzeichenmitnahme gilt seit 2015 bundesweit bei Umzügen – Ihr bisheriges Kennzeichen bleibt auf Wunsch bestehen, nur die Adresse in den Papieren wird aktualisiert. Alternativ wechseln Sie auf ein DD-Kennzeichen.",
      },
      {
        question: "Bekomme ich ein DD-Wunschkennzeichen über Sie?",
        answer:
          `Ja – wir prüfen die Verfügbarkeit Ihrer Wunschkombination, reservieren sie und übernehmen die Zuteilung. Der Aufpreis beträgt ${P.wunschkennzeichen} inklusive der amtlichen Gebühr; geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Dresden",
      "Auto anmelden Dresden",
      "Zulassungsstelle Dresden ohne Termin",
      "Auto ummelden Dresden",
      "Zulassungsservice Dresden",
    ],
  },

  {
    slug: "chemnitz",
    name: "Chemnitz",
    inName: "in Chemnitz",
    description:
      `Kfz-Zulassung in Chemnitz ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung digital bei der Chemnitzer Behörde – zum Festpreis von ${P.zulassung}.`,
    intro: [
      "Chemnitz fährt mit einem der kürzesten Kennzeichen Deutschlands: ein einzelnes C. Wer hier ein Fahrzeug anmeldet, umschreibt oder abmeldet, wendet sich an die Kfz-Zulassungsbehörde der Stadt Chemnitz – eine Abteilung des Bürgeramts im Bürgerhaus am Wall (Düsseldorfer Platz 1). Die Stadt empfiehlt dafür eine vorherige Terminvereinbarung; mittwochs ist die Behörde geschlossen.",
      `Bei uns wird daraus ein Vorgang vom Sofa aus: Fahrzeugpapiere und Ausweis abfotografieren, digitale Vollmacht bestätigen – wir erledigen die Zulassung digital bei der Chemnitzer Behörde. Plaketten und Papiere erhalten Sie per Post, neue C-Kennzeichenschilder liefern wir auf Wunsch mit. Auch die Abmeldung eines Altfahrzeugs vor dem Verkauf nehmen wir Ihnen meist ${ZEIT.abmeldung} ab.`,
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "C" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Stadt Chemnitz" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich habe einen Gebrauchten im Erzgebirge gekauft – schreiben Sie ihn auf meine Chemnitzer Adresse um?",
        answer:
          "Ja. Wir schreiben das Fahrzeug bei der Chemnitzer Behörde auf Sie um, egal wo es zuvor zugelassen war. Das bisherige Kennzeichen, etwa ERZ aus dem Erzgebirgskreis oder Z aus dem Landkreis Zwickau, dürfen Sie seit 2019 auch beim Halterwechsel behalten, solange das Fahrzeug noch zugelassen ist – oder Sie wechseln auf C.",
      },
      {
        question: "Brauche ich bei der Kfz-Zulassungsbehörde im Bürgerhaus am Wall einen Termin?",
        answer:
          "Die Stadt Chemnitz empfiehlt eine vorherige Terminvereinbarung – online oder über die Behördenrufnummer 115. Während der Sprechzeiten ist am Düsseldorfer Platz 1 auch eine Vorsprache ohne Termin möglich; mittwochs ist die Behörde geschlossen. Wenn Sie uns beauftragen, entfällt der Weg dorthin: Wir sind ein privater Zulassungsdienst ohne Standort in Chemnitz und wickeln Ihren Vorgang digital bei der Behörde ab.",
      },
      {
        question: "Kann ich mein Auto in Chemnitz auch selbst online zulassen?",
        answer:
          "Ja. Die Stadt Chemnitz bietet die internetbasierte Fahrzeugzulassung i-Kfz an; darüber lassen sich Fahrzeuge laut Stadt online an-, ab- und ummelden. Für An- und Ummeldung weisen Sie sich dabei selbst online aus, etwa mit der Online-Funktion Ihres Personalausweises; für die Abmeldung ist das nicht nötig. Über uns brauchen Sie keinen Ausweis mit Online-Funktion: Für die Vollmacht bestätigen Sie Ihre Identität einmalig digital, den Vorgang führen wir für Sie durch.",
      },
      {
        question: "Ist ein Wunschkennzeichen mit dem kurzen C-Kürzel möglich?",
        answer:
          `Ja. Die Stadt Chemnitz bietet die Reservierung eines Wunschkennzeichens vor Ort und online an; eine Reservierung gilt sechs Monate, ein Anspruch auf eine bestimmte Kombination besteht laut Stadt nicht. Wir prüfen die Verfügbarkeit, reservieren Ihre Kombination und übernehmen die Zuteilung – für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr. Geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit.`,
      },
      {
        question: "Was kostet die Kfz-Zulassung in Chemnitz über Sie?",
        answer:
          `${P.zulassung} als Komplettpreis – amtliche Gebühren und versicherter Versand inklusive, Kennzeichenschilder zzgl. ${P.kennzeichen}. Eine Abmeldung kostet ${P.abmeldung} und ist meist ${ZEIT.abmeldung} erledigt.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Chemnitz",
      "Auto anmelden Chemnitz",
      "Zulassungsstelle Chemnitz ohne Termin",
      "Auto umschreiben Chemnitz",
      "Zulassungsservice Chemnitz",
    ],
  },

  {
    slug: "kiel",
    name: "Kiel",
    inName: "in Kiel",
    description:
      `Kfz-Zulassung in Kiel ohne Behördengang: Auto, Motorrad oder Anhänger digital bei der Kieler Behörde zulassen – zum Festpreis von ${P.zulassung}.`,
    intro: [
      "In der Fördestadt Kiel hat die Zulassung ihre eigenen Themen: Cabrios und Motorräder, die nur den Ostsee-Sommer sehen, Bootsanhänger für die Segelsaison, dazu jedes Semester neue Studierende, die ihr Auto mit in den Norden bringen. All das läuft über das Stadtamt der Landeshauptstadt Kiel (Fahrzeug-Zulassungen) in der Saarbrückenstraße – mit Online-Terminvergabe und einem Schnellschalter für einzelne Anliegen wie die Abmeldung.",
      "Wir kürzen den Weg ab: Unterlagen als Foto einreichen, digitale Vollmacht bestätigen, und wir wickeln den Vorgang bei der Kieler Behörde ab. Auf Wunsch richten wir dabei gleich ein Saisonkennzeichen für Ihren Sommerflitzer ein – die KI-Schilder und Papiere kommen versichert zu Ihnen an die Förde.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "KI" },
      { label: "Zuständige Behörde", value: "Stadtamt der Landeshauptstadt Kiel, Fahrzeug-Zulassungen" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Brauche ich für die Zulassung in Kiel einen Termin bei der Behörde?",
        answer:
          "Für den Behördengang vergibt das Stadtamt Online-Termine; eine Terminvereinbarung vor Ort ist nach Angaben der Stadt nicht möglich. Freigeschaltet werden die Termine montags um 7.30 Uhr für Montag bis Freitag, weitere kommen tagesaktuell um 7.30 Uhr hinzu – pro Termin ist eine Fahrzeug-Zulassungsangelegenheit vorgesehen. Daneben verweist die Stadt auf den Onlinedienst i-Kfz. Über uns brauchen Sie keinen eigenen Termin: Sie reichen Ihre Unterlagen digital ein, wir übernehmen den Behördenvorgang.",
      },
      {
        question: "Was lässt sich bei der Kieler Zulassungsbehörde ohne Termin erledigen?",
        answer:
          `Nach Angaben der Stadt gibt es einen Schnellschalter für Abmeldung, Adressänderung innerhalb Kiels, Kennzeichenreservierung und Bewohnerparkausweis. Aufrufmarken werden nur bis eine halbe Stunde vor Ende der Öffnungszeit ausgegeben, und die Gebühren zahlen Sie am Kassenautomaten ausschließlich mit EC- oder Kreditkarte. Wenn Sie sich den Weg in die Saarbrückenstraße sparen möchten: Die Abmeldung übernehmen wir digital für ${P.abmeldung}.`,
      },
      {
        question: "Ich wohne im Kieler Umland – ist die Zulassungsbehörde der Stadt Kiel für mich zuständig?",
        answer:
          "Nein. Das Stadtamt in der Saarbrückenstraße 147 ist für die Landeshauptstadt Kiel zuständig. Im Umland sind es die Kreise, etwa der Kreis Rendsburg-Eckernförde (Kennzeichen RD und ECK) mit einer Außenstelle in Altenholz oder der Kreis Plön (PLÖ) mit einer Außenstelle in Schwentinental. Maßgeblich ist bei Privatpersonen der Hauptwohnsitz – wir reichen den Vorgang bei der jeweils zuständigen Behörde ein.",
      },
      {
        question: "Kann ich mein Cabrio oder Motorrad in Kiel mit Saisonkennzeichen zulassen?",
        answer:
          "Ja. Ein Saisonkennzeichen gilt für einen festen Zeitraum von 2 bis 11 Monaten – etwa April bis Oktober für die Ostsee-Saison. Wir richten den Zeitraum direkt bei der Zulassung mit ein; außerhalb der Saison sparen Sie Steuer und Versicherung.",
      },
      {
        question: "Melden Sie auch Bootsanhänger in Kiel an?",
        answer:
          "Ja, Anhänger laufen bei uns über denselben digitalen Ablauf wie Pkw. Sie brauchen die Zulassungsbescheinigungen des Anhängers und eine eVB-Nummer – die Schilder kommen per Versand.",
      },
      {
        question: "Ich studiere in Kiel – kann ich mein Auto hier anmelden?",
        answer:
          "Entscheidend ist der Wohnsitz des Halters: Ist Kiel Ihr Hauptwohnsitz, wird das Fahrzeug hier zugelassen. Ihr bisheriges Kennzeichen dürfen Sie beim Umzug behalten oder gegen ein KI-Kennzeichen tauschen – beides erledigen wir digital.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Kiel",
      "Auto anmelden Kiel",
      "Zulassungsstelle Kiel ohne Termin",
      "Saisonkennzeichen Kiel",
      "Auto ummelden Kiel",
    ],
  },

  {
    slug: "halle",
    name: "Halle (Saale)",
    inName: "in Halle (Saale)",
    description:
      `Kfz-Zulassung in Halle (Saale) ohne Behördengang: Wir erledigen Zulassung, Ummeldung und Abmeldung digital bei der Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Zwischen Halle (Saale) und Leipzig verläuft die Landesgrenze von Sachsen-Anhalt und Sachsen: Wer von der einen in die andere Stadt zieht, wechselt damit auch die Zulassungsbehörde. Für Zulassung und Ummeldung ist in Halle die städtische Zulassungsbehörde zuständig – in der Stadtverwaltung heißt sie „Team Kfz – Zulassungsbehörde“. Sie sitzt Am Stadion 6 und öffnet nach Angaben der Stadt nur mit Termin.",
      "Mit uns bleibt der Gang zur Behörde aus: Sie fotografieren Ihre Unterlagen, bestätigen die digitale Vollmacht, und wir führen den Vorgang bei der halleschen Behörde durch. HAL-Kennzeichen und Papiere erreichen Sie per versichertem Versand – ob Sie am Reileck wohnen, in Halle-Neustadt oder auf dem Weinberg Campus arbeiten.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "HAL" },
      { label: "Zuständige Behörde", value: "Team Kfz – Zulassungsbehörde der Stadt Halle (Saale)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Wo sitzt die Zulassungsbehörde in Halle (Saale) – und geht es dort ohne Termin?",
        answer:
          "Das Team Kfz – Zulassungsbehörde der Stadt Halle (Saale) sitzt Am Stadion 6, 06122 Halle (Saale). Für alle Öffnungstage von Montag bis Freitag gibt die Stadt „nur mit Termin“ an; gebucht wird über die Online-Terminvergabe der Stadt. Wenn Sie uns beauftragen, brauchen Sie selbst keinen Behördentermin: Sie senden uns Ihre Unterlagen digital, und wir reichen den Antrag mit Ihrer Vollmacht bei der Behörde ein.",
      },
      {
        question: "Ich wohne im Saalekreis, nicht in der Stadt Halle – welche Zulassungsbehörde ist zuständig?",
        answer:
          "Die Zulassungsbehörde der Stadt Halle (Saale) ist für die kreisfreie Stadt zuständig; dort wird das Kürzel HAL zugeteilt. Liegt Ihr Hauptwohnsitz im Saalekreis, ist die Kfz-Zulassungsbehörde des Landkreises in Merseburg (Weißenfelser Straße 46 a-c) zuständig – mit dem Kürzel SK und den Altkennzeichen MER, MQ und QFT. Wir arbeiten bundesweit digital und reichen Ihren Vorgang bei der Behörde ein, die für Ihren Wohnsitz zuständig ist.",
      },
      {
        question: "Bietet die Stadt Halle (Saale) selbst eine Online-Zulassung (i-Kfz) an?",
        answer:
          "Ja, im Serviceportal der Stadt ist ein i-Kfz-Onlinedienst verlinkt. Die Stadt knüpft ihn an Bedingungen: Halterin oder Halter muss eine natürliche Person sein und die Online-Ausweisfunktion nutzen, für Firmen und Vereine ist die Online-Wiederzulassung laut Stadt momentan nicht möglich, und es dürfen keine Gebührenrückstände bei der Stadt Halle (Saale) bestehen. Wer den Onlineantrag nicht selbst stellen möchte, kann uns per Vollmacht beauftragen – über den Antrag entscheidet in jedem Fall die Behörde.",
      },
      {
        question: "Ich ziehe von Leipzig nach Halle – muss mein L-Kennzeichen weg?",
        answer:
          "Nein. Auch beim Umzug über die Landesgrenze von Sachsen nach Sachsen-Anhalt dürfen Sie Ihr Kennzeichen behalten – die Mitnahme gilt bundesweit. Wir aktualisieren nur die Adresse in den Papieren oder besorgen Ihnen auf Wunsch ein HAL-Kennzeichen.",
      },
      {
        question: "Ich übernehme das Auto meiner Eltern – wie läuft die Umschreibung in Halle?",
        answer:
          "Das Fahrzeug wird bei der halleschen Behörde auf Sie als neuen Halter umgeschrieben; Sie brauchen dafür beide Zulassungsbescheinigungen, Ihren Ausweis und eine eVB-Nummer. Seit 2019 darf sogar das bisherige Kennzeichen beim Halterwechsel bestehen bleiben.",
      },
      {
        question: "Wie lange dauert die Zulassung in Halle über KFZ-Zulassungsprofis?",
        answer:
          `In der Regel ${ZEIT.zulassung} ab vollständigen Unterlagen, dazu kommt der Versand der Kennzeichen. Abmeldungen schaffen wir meist ${ZEIT.abmeldung} – die Bestätigung erhalten Sie per E-Mail.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Halle Saale",
      "Auto anmelden Halle",
      "Zulassungsstelle Halle ohne Termin",
      "Auto ummelden Halle Saale",
      "Zulassungsservice Halle",
    ],
  },

  {
    slug: "magdeburg",
    name: "Magdeburg",
    inName: "in Magdeburg",
    description:
      `Kfz-Zulassung in Magdeburg ohne Behördengang: Neuzulassung, Ummeldung und Abmeldung bei der Magdeburger Behörde – digital, Festpreis ${P.zulassung}.`,
    intro: [
      "Magdeburg liegt an den Autobahnen A2 und A14 – die Elbestadt ist Landeshauptstadt und Logistikstandort zugleich. Zuständig ist die Kfz-Zulassungsbehörde der Landeshauptstadt Magdeburg: Privatpersonen lassen ihr Fahrzeug laut Stadt nach Terminvereinbarung in einem der BürgerBüros Mitte, West, Nord oder Süd zu, gewerbliche Zulassungen bearbeitet die Kfz-Zulassungsbehörde in der Tessenowstraße.",
      "Den Weg dorthin können Sie sich sparen: Wir übernehmen Neuzulassung, Umschreibung oder Abmeldung digital bei der Magdeburger Behörde – vom privaten Gebrauchtwagen bis zum Firmentransporter. Sie reichen die Unterlagen per Foto ein, wir kümmern uns um den Rest und senden MD-Kennzeichen samt Papieren versichert an Ihre Adresse.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "MD" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Landeshauptstadt Magdeburg" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Lassen Sie auch Transporter und Firmenfahrzeuge in Magdeburg zu?",
        answer:
          "Ja – Transporter, Anhänger und ganze Firmenflotten wickeln wir routiniert ab, inklusive Zulassung auf die Gesellschaft mit Handelsregisterauszug oder Gewerbeanmeldung. Bei mehreren Fahrzeugen bündeln wir die Vorgänge als Sammelabwicklung. Gut zu wissen: Gewerbliche Zulassungen bearbeitet in Magdeburg laut Stadt nicht das BürgerBüro, sondern die Kfz-Zulassungsbehörde in der Tessenowstraße 15 – die BürgerBüros nehmen Kfz-Vorgänge nur für Privatpersonen an.",
      },
      {
        question: "Mein Auto ist noch im Landkreis Börde zugelassen – können Sie es nach Magdeburg umschreiben?",
        answer:
          "Ja. Nach dem Umzug in die Stadt schreiben wir das Fahrzeug bei der Magdeburger Behörde auf Ihre neue Adresse um – zuständig ist dann die Kfz-Zulassungsbehörde der Landeshauptstadt, nicht mehr das Straßenverkehrsamt des Landkreises Börde. Ihr bisheriges Kennzeichen, etwa BK oder BÖ, dürfen Sie dabei behalten – oder Sie steigen auf MD um, die neuen Schilder liefern wir mit.",
      },
      {
        question: "Brauche ich für die Zulassung in einem Magdeburger BürgerBüro einen Termin?",
        answer:
          "Für Privatzulassungen in den BürgerBüros Mitte, West, Nord und Süd sieht die Stadt eine Terminvereinbarung vor – online oder über die Behördennummer 115; die Wahl des BürgerBüros ist dabei nicht an die Wohnanschrift gebunden. Montag bis Freitag ist laut Stadt zwischen 8 und 9 Uhr auch eine Vorsprache ohne Termin möglich, solange das Kontingent reicht. Samstags hat nur das BürgerBüro Mitte geöffnet – ausschließlich für Terminkunden und nicht am ersten Samstag im Monat. Wenn Sie uns beauftragen, brauchen Sie keinen eigenen Behördentermin: Sie reichen die Unterlagen digital ein, den Vorgang bei der Behörde übernehmen wir.",
      },
      {
        question: "Kann ich mein Auto in Magdeburg auch selbst online zulassen?",
        answer:
          "Ja. Die Landeshauptstadt Magdeburg bietet die internetbasierte Fahrzeugzulassung (i-Kfz) an; online beantragte Zulassungen bearbeitet laut Stadt die Kfz-Zulassungsbehörde in der Tessenowstraße. Den Antrag stellen Sie dabei selbst und weisen sich elektronisch aus, zum Beispiel mit dem Online-Ausweis oder der BundID. Möchten Sie das nicht selbst erledigen, übernehmen wir den Vorgang mit Ihrer Vollmacht.",
      },
      {
        question: "Wie schnell geht eine Abmeldung in Magdeburg?",
        answer:
          `Meist ${ZEIT.abmeldung}: Sie legen die Sicherheitscodes auf Zulassungsbescheinigung und Kennzeichen frei, fotografieren sie und senden uns die Bilder. Die Abmeldebestätigung kommt anschließend per E-Mail – für ${P.abmeldung}. Einen Termin in einem der Magdeburger BürgerBüros brauchen Sie dafür nicht.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Magdeburg",
      "Auto anmelden Magdeburg",
      "Zulassungsstelle Magdeburg ohne Termin",
      "Auto ummelden Magdeburg",
      "Zulassungsservice Magdeburg",
    ],
  },

  {
    slug: "luebeck",
    name: "Lübeck",
    inName: "in Lübeck",
    description:
      `Kfz-Zulassung in Lübeck ohne Behördengang: Pkw, Wohnmobil oder Motorrad digital bei der Lübecker Behörde zulassen – zum Festpreis von ${P.zulassung}.`,
    intro: [
      "Das HL auf Lübecker Schildern steht für Hansestadt Lübeck. Zuständig ist das Ordnungsamt der kreisfreien Stadt, das Kfz-Zulassungen in sieben Bürgerservicebüros bearbeitet – von der Innenstadt bis nach Travemünde. Ob Alltagsauto, Wohnmobil oder Motorrad: Wer für einen Behördentermin kaum Spielraum im Kalender hat, kann den Vorgang auch digital erledigen lassen.",
      "Genau dafür gibt es uns: Sie reichen Ihre Unterlagen als Foto ein und bestätigen die digitale Vollmacht – wir wickeln Zulassung, Ummeldung oder Abmeldung bei der Kfz-Zulassungsbehörde der Hansestadt Lübeck ab. Die fertigen HL-Kennzeichen kommen versichert zu Ihnen, auf Wunsch mit Saisonzeitraum für Ihr Freizeitfahrzeug.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "HL" },
      { label: "Zuständige Behörde", value: "Hansestadt Lübeck – Ordnungsamt (Kfz-Zulassung in den Bürgerservicebüros)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Wofür steht das HL auf dem Lübecker Kennzeichen?",
        answer:
          "Für Hansestadt Lübeck – HL ist das Kennzeichenkürzel der Hansestadt und wird bei neu zugeteilten Kennzeichen vergeben. Auf Wunsch liefern wir die geprägten HL-Schilder direkt mit.",
      },
      {
        question: "In welchen Bürgerservicebüros bearbeitet die Hansestadt Lübeck Kfz-Zulassungen?",
        answer:
          "In sieben: Innenstadt, St. Lorenz, St. Gertrud, Moisling, Kücknitz, Travemünde und Hochschulstadtteil – dort gibt es zusätzlich einen Händlerschalter. Termine vergibt die Stadt über ihre Online-Terminvergabe; für den Hochschulstadtteil weist sie darauf hin, dass die Vorsprache grundsätzlich nur nach vorheriger Terminvereinbarung möglich ist. In Travemünde gibt es keinen Schilderpräger; die Kennzeichenschilder müssen Sie dort bereits dabeihaben. Wenn Sie uns beauftragen, brauchen Sie keinen eigenen Termin: Wir reichen Ihren Vorgang digital bei der Lübecker Behörde ein.",
      },
      {
        question: "Lohnt sich ein Saisonkennzeichen für mein Wohnmobil in Lübeck?",
        answer:
          "Häufig ja: Ein Saisonkennzeichen von 2 bis 11 Monaten – etwa März bis Oktober – spart Steuer und Versicherung in den Wintermonaten, ohne dass Sie jedes Jahr an- und abmelden müssen. Wir richten den Zeitraum bei der Zulassung direkt mit ein.",
      },
      {
        question: "Ich arbeite in Hamburg, wohne aber in Lübeck – wo wird mein Auto zugelassen?",
        answer:
          "Am Wohnsitz des Halters, also in Lübeck – der Arbeitsort spielt für die Zulassung keine Rolle. Den Vorgang erledigen wir digital bei der Lübecker Behörde, ohne dass Sie sich dafür freinehmen müssen.",
      },
      {
        question: "Ich wohne in Bad Schwartau – ist für mich auch die Hansestadt Lübeck zuständig?",
        answer:
          "Nein. Die Hansestadt Lübeck ist als kreisfreie Stadt für Halterinnen und Halter mit Wohnort bzw. Hauptwohnung in Lübeck zuständig; bei Unternehmen zählt der Sitz oder die beteiligte Niederlassung. Für Bad Schwartau ist die Kfz-Zulassungsstelle des Kreises Ostholstein in Eutin zuständig, das Kürzel lautet dort OH statt HL. Wir reichen Ihren Vorgang digital bei der Behörde ein, die für Ihren Wohnsitz zuständig ist.",
      },
      {
        question: "Kann ich mein Fahrzeug in Lübeck auch selbst online zulassen?",
        answer:
          "Ja. Die Hansestadt Lübeck bietet die Online-Zulassung (i-Kfz) über das Behörden-Serviceportal an. Nach Angaben der Stadt benötigen Sie dafür unter anderem einen für die Online-Funktion freigeschalteten Personalausweis mit PIN und ein Konto bei der BundID. Möchten Sie das nicht selbst einrichten, übernehmen wir den Antrag: Sie senden Fotos Ihrer Unterlagen und bestätigen die digitale Vollmacht.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Lübeck",
      "Auto anmelden Lübeck",
      "Zulassungsstelle Lübeck ohne Termin",
      "Wohnmobil anmelden Lübeck",
      "Auto ummelden Lübeck",
    ],
  },

  {
    slug: "rostock",
    name: "Rostock",
    inName: "in Rostock",
    description:
      "Kfz-Zulassung in Rostock (HRO): Zuständigkeit, Terminregeln und Online-Verfahren der Stadt. Zulassung, Ummeldung oder Abmeldung bei uns anfragen.",
    intro: [
      "Rostock ist Hanse- und Universitätsstadt und als kreisfreie Stadt selbst für die Fahrzeugzulassung zuständig. Die Kfz-Zulassungsstelle ist Teil des Stadtamts und sitzt am Charles-Darwin-Ring 6. Anliegen bearbeitet sie nach eigenen Angaben nur nach vorheriger Terminbuchung; ausgenommen sind Außerbetriebsetzungen und Kurzzeitkennzeichen, die während der Öffnungszeiten auch ohne Termin bearbeitet werden.",
      "Wir sind ein privater Zulassungsdienst ohne Niederlassung in Rostock und arbeiten rein digital: Üblicherweise fotografieren Sie Ihre Unterlagen ab und bestätigen die digitale Vollmacht, den Behördenteil wickeln wir online ab. Wichtig für Rostock: Das Online-Zulassungsverfahren der Stadt (i-Kfz) steht nach deren Angaben derzeit nicht zur Verfügung, betroffen sind alle Vorgänge. Fragen Sie deshalb vor einer Beauftragung bei uns an, ob und auf welchem Weg wir Ihren Vorgang mit HRO-Kennzeichen – etwa eine Zulassung mit Saisonkennzeichen – derzeit übernehmen können; mehr dazu lesen Sie unten bei den Fragen.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "HRO" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Hanse- und Universitätsstadt Rostock (Stadtamt)" },
      { label: "Typische Dauer über uns", value: `${DAUER_UEBERSICHT} – in Rostock ggf. abweichend, solange das Online-Verfahren der Stadt nicht verfügbar ist` },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Wann schaltet die Zulassungsstelle Rostock neue Termine frei – und was geht ohne Termin?",
        answer:
          "Nach Angaben der Stadt werden neue Termine immer montags freigeschaltet; Anliegen bearbeitet die Kfz-Zulassungsstelle am Charles-Darwin-Ring 6 nur nach vorheriger Buchung. Zwei Ausnahmen nennt die Stadt: Außerbetriebsetzungen und die Beantragung von Kurzzeitkennzeichen werden während der Öffnungszeiten auch ohne Termin bearbeitet.",
      },
      {
        question: "Bietet die Stadt Rostock derzeit die Online-Zulassung (i-Kfz) an?",
        answer:
          "Nach Angaben der Stadt derzeit nicht: Das Online-Zulassungsverfahren steht nicht zur Verfügung, betroffen sind alle Vorgänge, unter anderem Umschreibungen, Neuzulassungen und Abmeldungen. Die Zulassungsstelle bearbeitet diese Vorgänge vor Ort und verweist dafür auf ihre Online-Terminvergabe. Solange das so ist, können Ablauf und Dauer bei Rostocker Vorgängen auch über uns von unseren üblichen Angaben abweichen. Fragen Sie deshalb vor der Beauftragung den aktuellen Stand bei uns an und legen Sie Sicherheitscodes auf Plaketten und Fahrzeugpapieren erst frei, wenn feststeht, auf welchem Weg Ihr Vorgang läuft.",
      },
      {
        question: "Was ist der Unterschied zwischen HRO und LRO?",
        answer:
          "HRO steht für die Hansestadt Rostock, LRO für den umliegenden Landkreis Rostock – zuständig sind zwei verschiedene Behörden. Die Zulassungsstelle der Stadt ist für Halter mit Wohnsitz oder Sitz in der kreisfreien Hanse- und Universitätsstadt zuständig; der Landkreis hat eine eigene Zulassungsbehörde mit Standorten in Güstrow und Bad Doberan. Welche der beiden Behörden Ihren Vorgang bearbeitet, richtet sich also nach Ihrem Wohnsitz, bei Firmen nach dem Sitz.",
      },
      {
        question: "Kann ich in der Stadt Rostock ein Kennzeichen mit ROS bekommen?",
        answer:
          "Nein. ROS ist ein Altkennzeichen des Landkreises Rostock und wird dort neben LRO, BÜZ, DBR, GÜ und TET vergeben. Die Hanse- und Universitätsstadt Rostock teilt ausschließlich HRO zu. Wer aus dem Landkreis in die Stadt zieht, kann sein bisheriges Kennzeichen bei der Ummeldung behalten.",
      },
      {
        question: "Ich verkaufe mein Auto in Rostock – sollte ich es vorher abmelden?",
        answer:
          `Empfehlenswert ist das, denn abgemeldet können auf Sie keine Steuern oder Verstöße des Käufers mehr zulaufen. In Rostock ist dafür laut Stadt kein Termin nötig: Außerbetriebsetzungen bearbeitet die Zulassungsstelle am Charles-Darwin-Ring während der Öffnungszeiten auch ohne Buchung. Möchten Sie den Weg nicht selbst machen, können Sie die Abmeldung für ${P.abmeldung} bei uns anfragen – beachten Sie dazu den Hinweis zum Online-Verfahren der Stadt.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Rostock",
      "Auto anmelden Rostock",
      "Zulassungsstelle Rostock ohne Termin",
      "Saisonkennzeichen Rostock",
      "Auto abmelden Rostock",
    ],
  },

  {
    slug: "erfurt",
    name: "Erfurt",
    inName: "in Erfurt",
    description:
      `Kfz-Zulassung in Erfurt ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung bei der Erfurter Behörde – digital, Zulassung zum Festpreis von ${P.zulassung}.`,
    intro: [
      "Erfurt ist Thüringer Landeshauptstadt und kreisfreie Stadt: Für Fahrzeuge von Erfurterinnen und Erfurtern ist deshalb die Kfz-Zulassungsbehörde der Landeshauptstadt Erfurt zuständig – sie gehört zum Bürgeramt und sitzt in der Bürgermeister-Wagner-Straße 1. Wer den Vorgang selbst erledigt, braucht dort einen Termin: Der Bereich Kfz-Angelegenheiten arbeitet nach Angabe der Stadt ausschließlich nach Terminvereinbarung, und zum Termin wird nur die gebuchte Leistung bearbeitet.",
      "Diesen Weg nehmen wir Ihnen ab: Sie senden uns Fotos Ihrer Unterlagen und bestätigen die digitale Vollmacht, wir erledigen Zulassung, Umschreibung oder Abmeldung digital bei der Erfurter Behörde. EF-Kennzeichen und Papiere kommen versichert an Ihre Adresse – während Sie Ihren Tag ganz normal weiterplanen.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "EF" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Landeshauptstadt Erfurt" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Arbeitet die Erfurter Zulassungsbehörde nur mit Termin?",
        answer:
          "Ja. Der Bereich Kfz-Angelegenheiten im Bürgeramt arbeitet nach Angabe der Stadt ausschließlich nach Terminvereinbarung, und zum Termin wird nur die gebuchte Leistung bearbeitet. Termine vergibt die Stadt 21 Tage im Voraus; durch Absagen und zu Arbeitsbeginn freigegebene Tagestermine sind auch kurzfristige Buchungen möglich. Wenn Sie uns beauftragen, buchen Sie selbst keinen Termin – wir übernehmen den Behördenvorgang digital für Sie.",
      },
      {
        question: "Ich bin neu in Erfurt – welche Fristen gelten für die Ummeldung meines Autos?",
        answer:
          "Nach dem Umzug muss die neue Adresse unverzüglich in die Fahrzeugpapiere eingetragen werden – konkrete Kulanzfristen nennt das Gesetz nicht, erledigen sollte man es also zeitnah. Zuständig ist die Erfurter Zulassungsbehörde, sobald Ihr Hauptwohnsitz in Erfurt liegt. Wir erledigen die Ummeldung digital bei der Erfurter Behörde; Ihr bisheriges Kennzeichen dürfen Sie dabei behalten.",
      },
      {
        question: "Können Sie Fahrzeuge für Erfurter Logistik- und Handwerksbetriebe zulassen?",
        answer:
          "Ja – vom einzelnen Sprinter bis zur Firmenflotte. Für Firmen mit Sitz in Erfurt ist ebenfalls die Zulassungsbehörde der Landeshauptstadt zuständig. Die Zulassung auf die Firma läuft mit Handelsregisterauszug oder Gewerbeanmeldung, mehrere Fahrzeuge bündeln wir zu einer Sammelabwicklung mit festen Ansprechpartnern.",
      },
      {
        question: "Bietet die Stadt Erfurt auch eine Online-Zulassung (i-Kfz) an?",
        answer:
          `Ja. Die Stadt Erfurt stellt ein i-Kfz-Portal bereit, über das Personen mit Hauptwohnsitz in Erfurt und Firmen mit Sitz in Erfurt Fahrzeuge online zulassen können. Die Stadt weist darauf hin, dass die Zulassungsbehörde dabei keine Kennzeichentafeln liefert – diese kaufen Sie bei privaten, nach DIN-Norm zertifizierten Kennzeichenprägern. Wenn Sie den Online-Antrag nicht selbst stellen möchten, übernehmen wir den Vorgang; geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit.`,
      },
      {
        question: "Gibt es Wunschkennzeichen mit EF?",
        answer:
          `Ja. Das Unterscheidungszeichen EF wird nur von der Stadt Erfurt vergeben. Nennen Sie uns Ihre Wunschkombination – wir prüfen die Verfügbarkeit, reservieren sie bei der Behörde und übernehmen die Zuteilung. Der Aufpreis beträgt ${P.wunschkennzeichen} inklusive der amtlichen Gebühr; geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Erfurt",
      "Auto anmelden Erfurt",
      "Zulassungsstelle Erfurt ohne Termin",
      "Auto ummelden Erfurt",
      "Zulassungsservice Thüringen",
    ],
  },

  {
    slug: "braunschweig",
    name: "Braunschweig",
    inName: "in Braunschweig",
    description:
      `Kfz-Zulassung in Braunschweig ohne Behördengang: Zulassung, Umschreibung und Abmeldung digital bei der Behörde erledigt – zum Festpreis von ${P.zulassung}.`,
    intro: [
      "Braunschweig ist kreisfreie Stadt mit eigenem Kürzel: BS steht allein für die Löwenstadt, und für Halter mit Wohnsitz hier ist die Zulassungsstelle der Stadt Braunschweig in der Porschestraße 5 zuständig. Ob Jahreswagen aus Wolfsburg oder Gebrauchter aus der Region – wer die Umschreibung selbst erledigt, braucht dort nach Angaben der Stadt eine vorherige Terminreservierung oder nutzt das städtische Online-Portal.",
      "Wir nehmen Ihnen diesen Weg ab: Kaufvertrag unterschrieben, Unterlagen fotografiert, digitale Vollmacht bestätigt – den Behördenvorgang erledigen wir und senden Ihnen die gestempelten BS-Kennzeichen samt Papieren versichert nach Hause. Als privater Zulassungsdienst arbeiten wir dabei rein digital und ohne eigenes Büro in Braunschweig.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "BS" },
      { label: "Zuständige Behörde", value: "Zulassungsstelle der Stadt Braunschweig" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich habe einen Jahreswagen aus Wolfsburg gekauft – wie läuft die Umschreibung nach Braunschweig?",
        answer:
          "Wir schreiben das Fahrzeug bei der Braunschweiger Behörde auf Ihre Adresse um – Sie brauchen beide Zulassungsbescheinigungen, Ihren Ausweis und eine eVB-Nummer. Ist der Wagen noch zugelassen, dürfen Sie das WOB-Kennzeichen seit 2019 sogar beim Halterwechsel behalten – oder Sie wechseln auf BS.",
      },
      {
        question: "Braucht man bei der Zulassungsstelle in der Porschestraße einen Termin?",
        answer:
          "Ja. Die Zulassungsstelle der Stadt Braunschweig (Porschestraße 5) arbeitet nach eigenem Hinweis nur mit vorheriger Terminreservierung; Termine vergibt die Stadt online oder über ihr Bürgertelefon. Eine Ausnahme nennt sie für normale Außerbetriebsetzungen: Die werden ohne vorab reservierten Termin bearbeitet – außer Kennzeichen oder Zulassungsbescheinigung Teil I sind verloren gegangen, dann ist auch für die Abmeldung ein Termin zwingend. Wenn Sie uns beauftragen, buchen Sie selbst keinen Termin; wir wickeln den Vorgang digital bei der Behörde ab.",
      },
      {
        question: "Ich wohne in Wolfenbüttel, Peine oder Gifhorn – ist für mich auch die Braunschweiger Zulassungsstelle zuständig?",
        answer:
          "Nein. Die Zulassungsstelle der Stadt Braunschweig ist für Halter mit Wohnsitz in Braunschweig zuständig – maßgeblich ist immer die Zulassungsbehörde des Wohnorts. Braunschweig ist kreisfreie Stadt, das Kürzel BS gilt nur für das Stadtgebiet. Die Landkreise Wolfenbüttel (WF), Peine (PE), Gifhorn (GF) und Helmstedt (HE) haben ebenso eigene Zulassungsstellen wie die Städte Salzgitter (SZ) und Wolfsburg (WOB). Als bundesweit arbeitender Dienst wickeln wir Ihren Vorgang bei der Behörde ab, die für Ihren Wohnsitz zuständig ist.",
      },
      {
        question: "Die Stadt Braunschweig hat ein eigenes Online-Portal für die Kfz-Zulassung – wozu dann ein Zulassungsdienst?",
        answer:
          "Die Stadt bietet tatsächlich eine Online-Kfz-Zulassung (i-Kfz) an: Möglich sind dort unter anderem Anmeldung, Abmeldung, Wiederzulassung, Umschreibung mit oder ohne Halterwechsel und Tageszulassung sowie die Auswahl von Elektro-, Saison- und Oldtimerkennzeichen. Außer bei der Abmeldung müssen Sie sich dafür laut Stadt online identifizieren, zum Beispiel mit dem Personalausweis mit Online-Funktion oder über die BundID. Wer den Antrag lieber abgibt, beauftragt uns: Sie schicken Fotos Ihrer Unterlagen, bestätigen die Vollmacht, und wir stellen den Antrag bei der Behörde. Wir sind ein privater Dienst – über den Antrag entscheidet die Zulassungsstelle.",
      },
      {
        question: "Muss ich für die Zulassung irgendwann persönlich erscheinen?",
        answer:
          "Nein. Der gesamte Vorgang läuft digital: Unterlagen als Foto, Vollmacht per Klick – wir führen die Zulassung bei der zuständigen Behörde durch und Sie erhalten Kennzeichen und Papiere per versichertem Versand mit Sendungsverfolgung.",
      },
      {
        question: "Was kostet die Kfz-Zulassung in Braunschweig über KFZ-Zulassungsprofis?",
        answer:
          `${P.zulassung} als Komplettpreis für Neuzulassung, Umschreibung oder Ummeldung – amtliche Gebühren und Versand inklusive, BS-Kennzeichenschilder zzgl. ${P.kennzeichen}. Die Abmeldung eines Fahrzeugs kostet ${P.abmeldung} und ist meist ${ZEIT.abmeldung} erledigt.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Braunschweig",
      "Auto anmelden Braunschweig",
      "Zulassungsstelle Braunschweig ohne Termin",
      "Auto umschreiben Braunschweig",
      "Zulassungsservice Braunschweig",
    ],
  },
  {
    slug: "mannheim",
    name: "Mannheim",
    inName: "in Mannheim",
    description:
      `Kfz-Zulassung in Mannheim ohne Behördengang: Neuzulassung, Ummeldung und Abmeldung digital bei der Mannheimer Behörde erledigt – Festpreis ${P.zulassung}.`,
    intro: [
      "In Mannheim gehört die Kfz-Zulassung zum Bürgerservice der Stadt (Fachbereich Bürgerdienste) – unter anderem an den Standorten Innenstadt (K 7), Waldhof, Neuhermsheim, Neckarstadt und Lindenhof. Wer morgens nach Ludwigshafen fährt oder abends aus Heidelberg zurückkommt, hat für eine persönliche Vorsprache dort allerdings selten Zeit.",
      "Deshalb erledigen wir das digital: Sie fotografieren Ihre Unterlagen, bestätigen die Vollmacht online, und wir führen Zulassung, Umschreibung oder Abmeldung bei der Mannheimer Behörde durch. Ihre MA-Kennzeichen kommen fertig geprägt und gestempelt per versichertem Versand – in die Quadrate genauso wie nach Neckarau oder Käfertal.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "MA" },
      { label: "Zuständige Behörde", value: "Stadt Mannheim, Fachbereich Bürgerdienste – Kfz-Zulassung im Bürgerservice" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Brauche ich beim Mannheimer Bürgerservice einen Termin für die Kfz-Zulassung?",
        answer:
          "Das hängt von Standort und Tag ab: Die Bürgerservice-Standorte haben Öffnungszeiten mit und ohne Termin, und die Stadt bittet, sich vorab zu informieren, ob am jeweiligen Standort eine Terminreservierung erforderlich ist. Termine vergibt sie online oder über die Behördennummer 115. Zulassungen mit Oldtimer-, Saison- oder Grünen Kennzeichen sind laut Stadt ausschließlich an den Standorten Innenstadt, Waldhof und Lindenhof möglich. Bei den Vorgängen, die wir für Sie übernehmen, entfällt die persönliche Vorsprache – wir wickeln sie digital bei der Stadt Mannheim ab.",
      },
      {
        question: "Ich ziehe von Ludwigshafen nach Mannheim – was ändert sich für mein Auto?",
        answer:
          "Mit dem Umzug wechselt die Zuständigkeit von Rheinland-Pfalz nach Baden-Württemberg: Sobald Ihr Hauptwohnsitz in Mannheim liegt, ist die Stadt Mannheim Ihre Zulassungsbehörde, und die neue Adresse muss in die Fahrzeugpapiere. Ihr LU-Kennzeichen dürfen Sie dank bundesweiter Kennzeichenmitnahme trotzdem behalten – oder Sie wechseln auf MA. Wir wickeln die Ummeldung komplett digital bei der Mannheimer Behörde ab.",
      },
      {
        question: "Können Sie ein in Heidelberg oder im Rhein-Neckar-Kreis gekauftes Auto auf mich umschreiben?",
        answer:
          "Ja, das ist ein Standardvorgang: Wir schreiben das Fahrzeug bei der Mannheimer Behörde auf Ihre Adresse um. Seit 2019 kann dabei sogar das bisherige Kennzeichen des Vorbesitzers übernommen werden, wenn Sie möchten – etwa ein HD-Kennzeichen, das sowohl die Stadt Heidelberg als auch der Rhein-Neckar-Kreis vergeben. Zuständig ist in jedem Fall die Stadt Mannheim, weil es auf Ihren Hauptwohnsitz ankommt und nicht auf den Kaufort.",
      },
      {
        question: "Bekomme ich über Sie ein MA-Wunschkennzeichen?",
        answer:
          `Ja. Das Kürzel MA wird nur für die Stadt Mannheim vergeben; der benachbarte Rhein-Neckar-Kreis hat eine eigene Zulassungsbehörde und andere Unterscheidungszeichen. Wir prüfen die Verfügbarkeit Ihrer Wunschkombination, reservieren sie und übernehmen die Zuteilung – für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr. Geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit. Nennen Sie am besten zwei bis drei Alternativen, falls die erste Wahl vergeben ist.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Mannheim",
      "Auto anmelden Mannheim",
      "Zulassungsstelle Mannheim ohne Termin",
      "Auto ummelden Mannheim",
      "Zulassungsservice Rhein-Neckar",
    ],
  },

  {
    slug: "karlsruhe",
    name: "Karlsruhe",
    inName: "in Karlsruhe",
    description:
      `Kfz-Zulassung in Karlsruhe ohne Behördengang: Wir erledigen Zulassung, Umschreibung und Abmeldung digital bei der Karlsruher Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "In Karlsruhe wird vieles digital gedacht – die klassische Fahrzeugzulassung am Schalter bedeutet aber nach wie vor: Termin buchen, hinfahren, vor Ort erledigen. Denn bei der Zulassungsstelle der Stadt im Servicezentrum Auto und Verkehr (Steinhäuserstraße 22) ist eine persönliche Vorsprache nur nach vorheriger Terminvereinbarung möglich; ohne Termin nimmt die Stadt dort lediglich bestimmte Anliegen wie die Abmeldung an. Eine Karlsruher Besonderheit: Das Kürzel KA tragen Stadt und Landkreis gleichermaßen, zuständig sind aber zwei getrennte Behörden – für den Stadtkreis die Stadt, für den Landkreis das Landratsamt mit Zulassungsstellen in Karlsruhe, Bruchsal, Bretten und Ettlingen.",
      "Wir bringen die Zulassung dorthin, wo Karlsruhe ohnehin arbeitet: ins Digitale. Unterlagen als Foto einreichen, Vollmacht online bestätigen – wir führen den Vorgang bei der zuständigen Behörde durch, ob Stadt oder Landkreis, und senden Ihnen KA-Kennzeichen und Papiere versichert nach Hause.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "KA" },
      { label: "Zuständige Behörde", value: "Servicezentrum Auto und Verkehr: Zulassungsstelle (Stadt Karlsruhe)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich wohne im Landkreis Karlsruhe – läuft mein Vorgang trotzdem über Sie?",
        answer:
          "Ja. Für den Landkreis ist nicht die Stadt, sondern das Landratsamt Karlsruhe zuständig – mit eigenen Kfz-Zulassungsstellen in Karlsruhe (Kriegsstraße 100), Bruchsal, Bretten und Ettlingen; das Kürzel KA bleibt dasselbe. Wir wickeln Ihren Vorgang automatisch bei der für Ihre Adresse zuständigen Stelle ab – der Ablauf ändert sich für Sie nicht.",
      },
      {
        question: "Brauche ich für die Zulassungsstelle der Stadt Karlsruhe einen Termin?",
        answer:
          "Für die persönliche Vorsprache ja: Bei der Zulassungsstelle im Servicezentrum Auto und Verkehr (Steinhäuserstraße 22) ist sie nach Angaben der Stadt nur nach vorheriger Terminvereinbarung möglich. Ohne Termin bearbeitet die Stadt am selben Standort nur bestimmte Anliegen – unter anderem die Abmeldung, die Anschriftenänderung bei einem Umzug innerhalb Karlsruhes, den Zuzug mit Beibehaltung des bisherigen Kennzeichens und die Neusiegelung. Wenn Sie uns beauftragen, entfällt der Behördengang: Sie reichen Ihre Unterlagen digital ein, den Behördenteil übernehmen wir.",
      },
      {
        question: "KA oder BR – welches Kennzeichen erhalte ich in Karlsruhe?",
        answer:
          `Im Stadtkreis Karlsruhe erhalten Sie das Kürzel KA. Dasselbe Kürzel vergibt auch der Landkreis Karlsruhe; ob Stadt oder Landkreis zugeteilt hat, lässt sich an der Buchstaben-Ziffern-Kombination unterscheiden. Das Altkennzeichen BR (Bruchsal) vergibt dagegen nur der Landkreis – es kommt also nur infrage, wenn Ihr Hauptwohnsitz oder Betriebssitz dort liegt. Unseren Wunschkennzeichen-Service können Sie bei der Beauftragung für ${P.wunschkennzeichen} hinzubuchen.`,
      },
      {
        question: "Kann ich mein Fahrzeug bei der Stadt Karlsruhe auch selbst online zulassen?",
        answer:
          "Ja. Die Stadt Karlsruhe bietet die internetbasierte Fahrzeugzulassung (i-Kfz) an und verlinkt den Onlineantrag auf der Seite ihrer Zulassungsstelle; eine persönliche Vorsprache ist dafür nicht erforderlich. Voraussetzung ist laut Stadt ein Personalausweis mit freigeschalteter eID-Funktion oder ein entsprechender Aufenthaltstitel. Wenn Sie den Antrag nicht selbst stellen möchten, können Sie uns als privaten Dienstleister beauftragen – Sie reichen Fotos Ihrer Unterlagen ein und erteilen uns die Vollmacht.",
      },
      {
        question: "Kann ich mein Elektroauto in Karlsruhe mit E-Kennzeichen zulassen?",
        answer:
          "Ja. Reine Elektrofahrzeuge und qualifizierte Plug-in-Hybride erhalten auf Antrag das E am Ende des Kennzeichens, das lokale Privilegien wie Parkvorteile ermöglichen kann. Wir beantragen es beim Zulassungsvorgang einfach mit – sagen Sie uns nur Bescheid.",
      },
      {
        question: "Wie läuft die Umschreibung nach einem Gebrauchtwagenkauf in der Region?",
        answer:
          "Sie senden uns Fotos von Zulassungsbescheinigung Teil I und II, Ausweis, eVB-Nummer und SEPA-Mandat – wir schreiben das Fahrzeug bei der Karlsruher Behörde auf Sie um. Ob der Wagen vorher in Pforzheim, Rastatt oder Baden-Baden lief, spielt keine Rolle.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Karlsruhe",
      "Auto anmelden Karlsruhe",
      "Zulassungsstelle Karlsruhe ohne Termin",
      "Auto ummelden Karlsruhe",
      "Zulassungsservice Karlsruhe",
    ],
  },

  {
    slug: "augsburg",
    name: "Augsburg",
    inName: "in Augsburg",
    description:
      `Kfz-Zulassung in Augsburg ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung digital beim Bürgeramt der Stadt – Zulassung zum Festpreis ${P.zulassung}.`,
    intro: [
      "Augsburg fährt mit einem der kürzesten Kennzeichen Deutschlands: dem einzelnen A. Zuständig für Einwohner der kreisfreien Stadt ist das Bürgeramt der Stadt Augsburg, das Zulassung, Umschreibung und Außerbetriebsetzung in seinen Bürgerbüros bearbeitet – darunter Stadtmitte (An der Blauen Kappe), Haunstetten, Lechhausen, Kriegshaber und Hochzoll. Eine Vorsprache ist dort laut Stadt nur nach Terminvereinbarung möglich.",
      "Bei uns entfällt der Gang zur Behörde komplett: Sie reichen Ihre Unterlagen als Foto ein und bestätigen die digitale Vollmacht, wir führen den Vorgang bei der Augsburger Behörde durch. Auf Wunsch reservieren wir dabei eine freie A-Wunschkombination und senden Ihnen die geprägten Schilder gestempelt per Post zu.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "A" },
      { label: "Zuständige Behörde", value: "Bürgeramt der Stadt Augsburg – KFZ-Zulassung in den Bürgerbüros" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Wie stehen die Chancen auf eine kurze A-Wunschkombination?",
        answer:
          "Das einstellige Kürzel A vergeben sowohl die Stadt Augsburg als auch der Landkreis Augsburg. Welche Kombinationen frei sind, zeigt erst die Abfrage bei der für Sie zuständigen Zulassungsbehörde – eine Zusage vorab können wir nicht geben. Wir prüfen die Verfügbarkeit und reservieren die beste freie Variante – nennen Sie uns am besten mehrere Wunschkombinationen in Ihrer bevorzugten Reihenfolge.",
      },
      {
        question: "Gilt der Service auch für den Landkreis Augsburg?",
        answer:
          "Ja. Der Landkreis führt ebenfalls das Kürzel A, zuständig ist dort das Landratsamt Augsburg mit seinen Kfz-Zulassungsstellen in Gersthofen und Schwabmünchen. Wir wickeln Ihren Vorgang bei der für Ihren Wohnort zuständigen Behörde ab – für Sie bleibt der Ablauf identisch.",
      },
      {
        question: "Brauche ich für die Kfz-Zulassung in einem Augsburger Bürgerbüro einen Termin?",
        answer:
          "Für den Besuch vor Ort ja: Die Stadt Augsburg gibt für ihre Bürgerbüros an, dass eine Vorsprache nur nach Terminvereinbarung möglich ist. Gebucht wird über die Online-Terminreservierung der Stadt; zusätzliche Online-Termine schaltet sie nach eigenen Angaben täglich ab 7:30 Uhr frei. Daneben bietet die Stadt die internetbasierte Zulassung (i-Kfz) an; für An- und Ummeldungen setzt sie dabei eine elektronische Identifizierung voraus, etwa mit dem Online-Ausweis (eID). Wenn Sie uns beauftragen, benötigen Sie keinen eigenen Termin: Sie reichen Ihre Unterlagen digital ein, den Behördenvorgang übernehmen wir.",
      },
      {
        question: "Kann ich mein Auto in Augsburg auch ohne Termin selbst abmelden?",
        answer:
          `Ja, die Stadt Augsburg nennt dafür zwei Wege: Die Außerbetriebsetzung kann über die Online-Zulassung der Stadt (i-Kfz) beantragt werden, laut Stadt auch ohne Online-Ausweis (eID). Außerdem können Sie Kennzeichenschilder und Zulassungsbescheinigung Teil I zusammen mit dem Formular „Einwurf Außerbetriebsetzung“ in den Briefkasten „KFZ-Außerbetriebsetzungen“ vor dem Bürgerbüro Stadtmitte (An der Blauen Kappe 18) einwerfen. Wer das nicht selbst erledigen möchte, gibt die Abmeldung für ${P.abmeldung} an uns ab.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Augsburg",
      "Auto anmelden Augsburg",
      "Zulassungsstelle Augsburg ohne Termin",
      "Wunschkennzeichen Augsburg",
      "Auto ummelden Augsburg",
    ],
  },

  {
    slug: "wiesbaden",
    name: "Wiesbaden",
    inName: "in Wiesbaden",
    description:
      `Kfz-Zulassung in Wiesbaden ohne Behördengang: Zulassung, Ummeldung und Abmeldung digital bei der Wiesbadener Behörde erledigt – Festpreis ${P.zulassung}.`,
    intro: [
      "Wiesbaden und Mainz trennt nur der Rhein – aber verwaltungstechnisch liegt dazwischen eine Landesgrenze. Wer in der hessischen Landeshauptstadt wohnt und drüben in Rheinland-Pfalz arbeitet, jongliert ohnehin genug Termine, da muss der Gang zur Zulassungsbehörde der Landeshauptstadt Wiesbaden nicht auch noch sein – zumal eine persönliche Vorsprache dort laut Stadt nur mit Termin möglich ist.",
      "Wir übernehmen den Vorgang vollständig digital: Fotos der Unterlagen hochladen, Vollmacht bestätigen – wir führen Zulassung, Ummeldung oder Abmeldung bei der Wiesbadener Behörde durch und senden Ihre WI-Kennzeichen versichert zu Ihnen. Das funktioniert vom Westend bis Biebrich, und auch Firmen- und Dienstwagen in der Landeshauptstadt melden wir auf diesem Weg an.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "WI" },
      { label: "Zuständige Behörde", value: "Zulassungsbehörde der Landeshauptstadt Wiesbaden (Stadtamt)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ist bei der Zulassungsbehörde Wiesbaden eine Vorsprache ohne Termin möglich?",
        answer:
          "Nein. Laut Stadt ist eine persönliche Vorsprache in der Zulassungsbehörde (Stielstraße 3, 65201 Wiesbaden) nur mit Termin möglich; Termine werden online vereinbart. Sind alle Termine vergeben, rät die Stadt, es an den Folgetagen ab 7 Uhr erneut zu versuchen, da regelmäßig Termine freigeschaltet werden. Wenn Sie uns beauftragen, brauchen Sie keinen eigenen Termin: Sie laden Ihre Unterlagen hoch und bestätigen die Vollmacht, den Behördenteil übernehmen wir.",
      },
      {
        question: "Ich wohne im Rheingau-Taunus-Kreis oder im Main-Taunus-Kreis – ist die Wiesbadener Zulassungsbehörde auch für mich zuständig?",
        answer:
          "Nein. Die Zulassungsbehörde der Landeshauptstadt Wiesbaden ist für Fahrzeughalterinnen und Fahrzeughalter mit Hauptwohnsitz in Wiesbaden sowie für Firmen mit Standort in Wiesbaden zuständig, und das Kürzel WI wird nur für die Stadt Wiesbaden vergeben. Der Rheingau-Taunus-Kreis hat eine eigene Zulassungsbehörde mit Standorten in Bad Schwalbach, Idstein und Rüdesheim am Rhein (Kürzel RÜD und SWA), im Main-Taunus-Kreis ist das Straßenverkehrsamt in Hofheim am Taunus zuständig (Kürzel MTK). Wir wickeln Ihren Vorgang bei der Behörde ab, die für Ihren Hauptwohnsitz zuständig ist.",
      },
      {
        question: "Ich ziehe von Mainz nach Wiesbaden – muss ich mein MZ-Kennzeichen abgeben?",
        answer:
          "Nein. Auch beim Wechsel des Bundeslands von Rheinland-Pfalz nach Hessen dürfen Sie Ihr Kennzeichen dank bundesweiter Mitnahmeregelung behalten – nur die Adresse in den Fahrzeugpapieren wird aktualisiert. Wer lieber WI fahren möchte, bekommt von uns neue Schilder inklusive Prägung.",
      },
      {
        question: "Kann ich mein Fahrzeug in Wiesbaden auch selbst online zulassen oder abmelden?",
        answer:
          `Ja. Die Zulassungsbehörde verweist auf ihrer Seite auf Online-Dienstleistungen und eine Online-Abmeldung, über die Sie Anträge im Bereich Kfz-Zulassung selbst stellen können (i-Kfz). Für die Online-Zulassung weisen Sie sich in der Regel elektronisch aus; die Online-Abmeldung ist laut Stadt ohne freigeschalteten Personalausweis möglich. Sie zahlen jeweils nur die amtlichen Gebühren. Möchten Sie den Vorgang lieber abgeben, übernehmen wir ihn für Sie: die Zulassung zum Festpreis von ${P.zulassung}, die Abmeldung für ${P.abmeldung}.`,
      },
      {
        question: "Übernehmen Sie auch die Zulassung von Firmen- und Dienstwagen in Wiesbaden?",
        answer:
          "Ja, von der einzelnen Zulassung auf eine GmbH mit Handelsregisterauszug bis zur Sammelabwicklung für Fuhrparks. Welche Nachweise je Rechtsform verlangt werden, führt die Wiesbadener Zulassungsbehörde in einem eigenen Merkblatt für Firmenzulassungen auf – wir prüfen Ihre Unterlagen vorab.",
      },
      {
        question: "Wie schnell ist eine Abmeldung in Wiesbaden erledigt?",
        answer:
          `Meist ${ZEIT.abmeldung}. Sie legen die Sicherheitscodes auf Fahrzeugschein und Kennzeichen frei, fotografieren sie und senden uns die Bilder – die Abmeldebestätigung erhalten Sie per E-Mail, für ${P.abmeldung}.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Wiesbaden",
      "Auto anmelden Wiesbaden",
      "Zulassungsstelle Wiesbaden ohne Termin",
      "Auto ummelden Wiesbaden",
      "Zulassungsservice Wiesbaden",
    ],
  },

  {
    slug: "aachen",
    name: "Aachen",
    inName: "in Aachen",
    description:
      `Kfz-Zulassung in Aachen ohne Behördengang: Zulassung, Ummeldung und Abmeldung digital beim Straßenverkehrsamt der StädteRegion erledigt – Festpreis ${P.zulassung}.`,
    intro: [
      "In Aachen sind die Niederlande und Belgien Nachbarn, der Autokauf jenseits der Grenze liegt entsprechend nahe. Nur die Zulassung des Importfahrzeugs bleibt ein deutscher Behördenvorgang – und eine eigene Kfz-Zulassungsstelle hat die Stadt Aachen nicht: Zuständig ist das Straßenverkehrsamt der StädteRegion Aachen mit Hauptstandort in Würselen.",
      "Genau dabei helfen wir: Sie senden uns die Fahrzeugunterlagen als Foto und erteilen die digitale Vollmacht. Wir führen den Vorgang bei der zuständigen Behörde durch und liefern Ihre AC-Kennzeichen gestempelt und versandversichert nach Hause. Bei Importfahrzeugen klären wir vorab, welche Nachweise und Originale das Straßenverkehrsamt verlangt und ob wir den Vorgang für Sie übernehmen können.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "AC – die StädteRegion vergibt außerdem das Altkennzeichen MON" },
      { label: "Zuständige Behörde", value: "Straßenverkehrsamt der StädteRegion Aachen (Hauptstandort Würselen)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich habe ein Auto in den Niederlanden oder Belgien gekauft – was brauche ich für die Zulassung in Aachen?",
        answer:
          "Das Straßenverkehrsamt der StädteRegion Aachen verlangt für eingeführte Fahrzeuge vor allem die EG-Übereinstimmungsbescheinigung (CoC-Papier) und eine eVB-Nummer, bei Gebrauchtwagen zusätzlich die vollständigen ausländischen Fahrzeugpapiere und den Kaufvertrag im Original. Liegt keine EG-Typgenehmigung vor, ist ein Vollgutachten nötig. Zwei Hinweise der Behörde: Fahrzeuge aus den Niederlanden müssen dort grundsätzlich vor der Ausfuhr abgemeldet werden, und die ausländischen Papiere und Kennzeichenschilder werden bei der Zulassung eingezogen – belgische Schilder ausgenommen, weil sie personengebunden sind. Wir prüfen Ihre Unterlagen vorab und sagen Ihnen, was fehlt und ob wir den Vorgang für Sie übernehmen können.",
      },
      {
        question: "Warum ist für Aachen die StädteRegion zuständig und nicht die Stadt?",
        answer:
          "Die Kfz-Zulassung ist in der StädteRegion Aachen regional organisiert: Die Stadt Aachen hat keine eigene Zulassungsstelle, zuständig ist das Straßenverkehrsamt der StädteRegion – nach eigener Angabe „für das gesamte Städteregions- und Stadtgebiet Aachen“. Der Hauptstandort liegt in Würselen (Carlo-Schmid-Straße 4), eine Außenstelle gibt es in Monschau. Für Sie ist das ohne Belang: Wir wickeln den Vorgang bei der zuständigen Stelle ab, das Kürzel AC bleibt.",
      },
      {
        question: "Brauche ich beim Straßenverkehrsamt in Würselen einen Termin?",
        answer:
          "Wenn Sie selbst hingehen, in der Regel ja: Die StädteRegion bittet darum, vor dem Besuch einen Termin zu vereinbaren. Ohne Termin ist nur der Schnellschalter für Abmeldungen, Feinstaub- und E-Plaketten vorgesehen, und für Samstagsbesuche erhebt die Behörde seit dem 01.04.2026 eine zusätzliche Benutzungsgebühr je Besuch. Über uns brauchen Sie keinen eigenen Termin – Sie reichen alles digital ein, den Behördenteil übernehmen wir.",
      },
      {
        question: "Die StädteRegion Aachen hat ein eigenes Online-Portal – wozu dann ein Zulassungsdienst?",
        answer:
          "Über das i-Kfz-Portal der StädteRegion können Sie Abmeldung und Zulassung selbst online beantragen und zahlen dann nur die amtlichen Gebühren; laut StädteRegion ist die Zahlung dort nur noch per PayPal möglich. Wir übernehmen dagegen den ganzen Vorgang für Sie: Unterlagen prüfen, Antrag mit Ihrer Vollmacht stellen, Rückfragen klären – zum Festpreis; für die Zulassung brauchen Sie bei uns keine Online-Ausweisfunktion. Wer mit dem Portal gut zurechtkommt, fährt dort günstiger.",
      },
      {
        question: "Ich pendle nach Maastricht oder Lüttich – kann mein Auto in Deutschland zugelassen bleiben?",
        answer:
          "Ja, solange Sie in Aachen wohnen. Die StädteRegion weist darauf hin: Wer umzieht und seinen Wohnort dauerhaft in die Niederlande oder nach Belgien verlegt, muss das Fahrzeug dort zulassen. Ummeldungen nach einem Umzug innerhalb Deutschlands erledigen wir ebenfalls digital.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Aachen",
      "Auto anmelden Aachen",
      "Auto Import Niederlande zulassen",
      "EU-Import Zulassung Aachen",
      "Auto ummelden Aachen",
    ],
  },

  {
    slug: "freiburg",
    name: "Freiburg im Breisgau",
    inName: "in Freiburg",
    description:
      `Kfz-Zulassung in Freiburg ohne Behördengang: Zulassung, Saisonkennzeichen und Abmeldung digital bei der Freiburger Behörde erledigt – Festpreis ${P.zulassung}.`,
    intro: [
      "In Freiburg teilen sich zwei Behörden ein Kürzel: Die Stadt Freiburg im Breisgau und der Landkreis Breisgau-Hochschwarzwald vergeben beide FR-Kennzeichen. Für Einwohner der Stadt und ihrer Teilorte ist der Bürgerservice der Stadt zuständig – die Kfz-Zulassung sitzt im Bürgerservicezentrum im Rathaus im Stühlinger, für das die Stadt eine Terminvereinbarung als erforderlich angibt.",
      "Als privater Zulassungsdienst nehmen wir Ihnen den Vorgang ab, ohne dass Sie einen Fuß in eine Behörde setzen: Unterlagen abfotografieren, digitale Vollmacht bestätigen – wir führen ihn bei der Freiburger Behörde durch, von der Ummeldung bis zum Saisonkennzeichen für die Schwarzwald-Ausfahrt. FR-Kennzeichen und Papiere kommen versichert zu Ihnen, ob in die Stadt oder in einen der Teilorte.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "FR" },
      { label: "Zuständige Behörde", value: "Stadt Freiburg im Breisgau – Bürgerservice (Kfz-Zulassung)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Stadt Freiburg oder Landkreis Breisgau-Hochschwarzwald – wer ist für mein FR-Kennzeichen zuständig?",
        answer:
          "Das entscheidet Ihr Wohnort, nicht das Kürzel. Für Einwohner der Stadt Freiburg einschließlich ihrer Teilorte ist der Bürgerservice der Stadt zuständig, für die Gemeinden des Landkreises Breisgau-Hochschwarzwald die Kfz-Zulassungsstelle des Landratsamts mit Standorten in Freiburg (Stadtstraße 2), Müllheim und Titisee-Neustadt. Beide vergeben FR; der Landkreis gibt zusätzlich die Altkennzeichen MÜL und NEU aus. Wir wickeln Ihren Vorgang bei der für Ihre Adresse zuständigen Behörde ab.",
      },
      {
        question: "Wo sitzt die Kfz-Zulassung der Stadt Freiburg – und brauche ich dort einen Termin?",
        answer:
          "Die Kfz-Zulassung gehört zum Bürgerservice der Stadt und befindet sich im Bürgerservicezentrum im Rathaus im Stühlinger, Fehrenbachallee 12. Die Stadt gibt für das Bürgerservicezentrum an, dass eine Terminvereinbarung erforderlich ist. Beauftragen Sie uns, brauchen Sie keinen eigenen Termin: Wir sind ein privater Zulassungsdienst ohne Standort in Freiburg und wickeln den Vorgang digital bei der Behörde ab.",
      },
      {
        question: "Bietet die Stadt Freiburg selbst eine Online-Zulassung an?",
        answer:
          "Ja, über das i-Kfz-Verfahren: Dort lassen sich laut Stadt unter anderem Neuzulassung, Ummeldung, Wiederzulassung, Abmeldung und Adressänderung online beantragen, und die Gebühren sind nach Angaben der Stadt niedriger als vor Ort. Kurzzeitkennzeichen, Ausfuhrkennzeichen und Namensänderungen gibt es laut Stadt dagegen nur vor Ort. Wenn Sie den Online-Antrag nicht selbst stellen möchten, übernehmen wir den Vorgang als privater Dienst für Sie – wir sind keine Behörde.",
      },
      {
        question: "Ich habe ein Auto im Elsass gekauft – können Sie es in Freiburg zulassen?",
        answer:
          "Das hängt vom Fahrzeug ab. Die Erstzulassung eines Gebrauchtfahrzeugs aus dem Ausland zählt die Stadt Freiburg zu den Vorgängen, die nur vor Ort und nicht online möglich sind – rein digital lässt sich ein solcher Import deshalb nicht abwickeln. Senden Sie uns CoC-Papier, die französischen Fahrzeugdokumente (Carte Grise) und den Kaufvertrag: Wir prüfen die Unterlagen vorab und sagen Ihnen, ob wir den Vorgang für Sie übernehmen können.",
      },
      {
        question: "Lohnt sich ein Saisonkennzeichen für mein Cabrio in Freiburg?",
        answer:
          "Häufig ja: Sie wählen einen festen Zeitraum von 2 bis 11 Monaten, in dem das Fahrzeug zugelassen ist, und sparen außerhalb davon Steuer und Versicherung. Wir richten den Saisonzeitraum direkt beim Zulassungsvorgang mit ein – ohne jährliches An- und Abmelden.",
      },
      {
        question: "Ich arbeite in Basel, wohne aber in Freiburg – wo melde ich mein Auto an?",
        answer:
          "An Ihrem Wohnsitz, also in Freiburg: Zuständig ist die Stadt für ihre Einwohner einschließlich der Teilorte, der Arbeitsort spielt dafür keine Rolle. Das Pendeln in die Schweiz ändert an der deutschen Zulassung nichts – und die erledigen wir komplett digital für Sie.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Freiburg",
      "Auto anmelden Freiburg",
      "Zulassungsstelle Freiburg ohne Termin",
      "Auto Import Frankreich zulassen",
      "Saisonkennzeichen Freiburg",
    ],
  },

  {
    slug: "krefeld",
    name: "Krefeld",
    inName: "in Krefeld",
    description:
      `Kfz-Zulassung in Krefeld ohne Gang zur Elbestraße: Wir erledigen Zulassung, Umschreibung und Abmeldung digital – Zulassung zum Festpreis von ${P.zulassung}.`,
    intro: [
      "Krefeld ist kreisfreie Stadt und hat eine eigene Kfz-Zulassungsstelle: Sie sitzt an der Elbestraße 7 und ist für Halter mit Wohnsitz in Krefeld zuständig – Tönisvorst, Willich oder Kempen gehören dagegen zum Kreis Viersen. Für persönliche Vorsprachen empfiehlt die Stadt ausdrücklich eine vorherige Terminvereinbarung; Tagestickets für Laufkunden ohne Termin sind nach ihren Angaben begrenzt.",
      "Wir machen den Behördengang überflüssig: Unterlagen als Foto einreichen, Vollmacht digital erteilen, fertig. Wir führen Umschreibung, Neuzulassung oder Abmeldung bei der Krefelder Behörde durch und senden Ihnen die gestempelten KR-Kennzeichen versichert zu – nach Uerdingen, Fischeln oder in die Innenstadt.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "KR" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Stadt Krefeld" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Brauche ich für die Kfz-Zulassungsstelle in Krefeld einen Termin?",
        answer:
          "Die Stadt Krefeld empfiehlt für persönliche Vorsprachen in der Kfz-Zulassungsstelle an der Elbestraße 7 (Eingang C) ausdrücklich eine vorherige Terminvereinbarung. Tagestickets für Laufkunden ohne Termin gibt es nach Angaben der Stadt nur begrenzt. Wenn Sie uns beauftragen, entfällt die persönliche Vorsprache: Wir wickeln Ihren Vorgang digital bei der Krefelder Behörde ab.",
      },
      {
        question: "Ich wohne in Tönisvorst, Willich oder Kempen – ist die Krefelder Zulassungsstelle für mich zuständig?",
        answer:
          "Nein, maßgeblich ist Ihr Wohnsitz. Die Kfz-Zulassungsstelle der Stadt Krefeld ist für Halter mit Wohnsitz in Krefeld zuständig. Tönisvorst, Willich und Kempen gehören zum Kreis Viersen; dessen Zulassungsstelle hat ihre Hauptstelle in Viersen-Dülken und eine Nebenstelle in Kempen. Wir übernehmen Ihren Vorgang bei der Behörde, die für Ihren Wohnort zuständig ist.",
      },
      {
        question: "Ich habe einen Gebrauchten bei einem Händler in Mönchengladbach oder Viersen gekauft – wie läuft die Umschreibung?",
        answer:
          "Sie senden uns Fotos von Zulassungsbescheinigung Teil I und II, Kaufvertrag, Ausweis und eVB-Nummer – wir schreiben das Fahrzeug bei der Krefelder Behörde auf Sie um. Seit 2019 dürfen Sie dabei auf Wunsch sogar das Kennzeichen des Vorbesitzers weiterfahren.",
      },
      {
        question: "Mein Auto ist verkauft – wie melde ich es in Krefeld ab?",
        answer:
          `Bequem über uns: Sicherheitscodes auf Fahrzeugschein und Kennzeichen freilegen, fotografieren, senden – die Abmeldung ist meist ${ZEIT.abmeldung} erledigt und kostet ${P.abmeldung}. Die Bestätigung fürs Kaufvertrags-Protokoll und die Versicherung erhalten Sie per E-Mail.`,
      },
      {
        question: "KR oder KK – welches Kürzel bekomme ich in Krefeld, und geht auch ein Wunschkennzeichen?",
        answer:
          `In Krefeld wird KR zugeteilt; das Kürzel gilt allein für die Stadt. KK steht zwar für Kempen/Krefeld, ist aber ein Altkennzeichen, das der Kreis Viersen neben VIE vergibt. Ihre KR-Wunschkombination prüfen wir auf Verfügbarkeit, reservieren sie bei der Behörde und übernehmen die Zuteilung – für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr. Fertig geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit.`,
      },
      {
        question: "Bietet die Stadt Krefeld auch eine Online-Zulassung über i-Kfz an?",
        answer:
          "Ja, die Stadt Krefeld stellt ein i-Kfz-Portal bereit. Nach ihren Angaben muss das Fahrzeug dafür nach dem 01.01.2015 zugelassen worden sein; für eine Umschreibung mit Halterwechsel ist außerdem eine Zulassungsbescheinigung Teil II in der Ausfertigung nach dem 01.01.2018 mit Code nötig. Als Privatperson weisen Sie sich dort mit der eID-Funktion von Personalausweis oder elektronischem Aufenthaltstitel über die BundID oder mit einem persönlichen ELSTER-Zertifikat aus. Wer den Antrag nicht selbst online stellen möchte, kann uns beauftragen – wir stellen ihn mit Ihrer Vollmacht.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Krefeld",
      "Auto anmelden Krefeld",
      "Zulassungsstelle Krefeld ohne Termin",
      "Auto ummelden Krefeld",
      "Auto abmelden Krefeld",
    ],
  },

  {
    slug: "mainz",
    name: "Mainz",
    inName: "in Mainz",
    description:
      `Kfz-Zulassung in Mainz ohne Behördengang: Wir erledigen Zulassung, Ummeldung und Abmeldung digital bei der Mainzer Behörde – Festpreis ${P.zulassung}.`,
    intro: [
      "Nach Mainz, in die Landeshauptstadt von Rheinland-Pfalz, zieht man aus vielen Gründen – zum Studium an der Gutenberg-Universität, für eine Stelle in Medien oder Verwaltung, als Berufspendler. Wer sein Auto mitbringt, steht dann vor der Frage, wie sich die Ummeldung bei der Kfz-Zulassungsbehörde der Landeshauptstadt Mainz in den Alltag quetschen lässt.",
      "Die Antwort: gar nicht – wir übernehmen das. Sie reichen die Unterlagen als Foto ein und bestätigen die digitale Vollmacht, wir führen den Vorgang bei der Mainzer Behörde durch. MZ-Kennzeichen und aktualisierte Papiere kommen versichert zu Ihnen – in die Neustadt, nach Gonsenheim oder auf Wunsch auf die andere Rheinseite ins Büro.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "MZ" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsbehörde der Landeshauptstadt Mainz" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich ziehe zum Studium nach Mainz – muss ich mein Auto überhaupt ummelden?",
        answer:
          "Ja, sobald Mainz Ihr Hauptwohnsitz ist, muss die neue Adresse in die Fahrzeugpapiere. Ihr bisheriges Kennzeichen dürfen Sie dabei behalten – die bundesweite Kennzeichenmitnahme gilt seit 2015. Wir erledigen die Ummeldung digital, ohne dass Sie einen Termin brauchen.",
      },
      {
        question: "Ich wechsle von Wiesbaden nach Mainz – ist der Bundesland-Wechsel ein Problem?",
        answer:
          "Nein. Dass zwischen den beiden Landeshauptstädten die Grenze zwischen Hessen und Rheinland-Pfalz verläuft, macht den Vorgang nicht komplizierter: Wir melden Ihr Fahrzeug bei der Mainzer Behörde um, Ihr WI-Kennzeichen können Sie behalten oder gegen MZ tauschen.",
      },
      {
        question: "Kann ich bei der Zulassungsstelle in Mainz ohne Termin vorsprechen?",
        answer:
          "Nein. Laut Stadt Mainz können Sie Termine bei der Kfz-Zulassungsbehörde in der Elly-Beinhorn-Straße 16 nur nach vorheriger Online-Terminvereinbarung wahrnehmen. Wenn Sie uns beauftragen, brauchen Sie keinen eigenen Behördentermin: Sie reichen Ihre Unterlagen digital ein, wir übernehmen den Behördenvorgang. Über die Zulassung selbst entscheidet immer die Behörde.",
      },
      {
        question: "Ich wohne im Landkreis Mainz-Bingen – ist die Mainzer Zulassungsstelle auch für mich zuständig?",
        answer:
          "Nein. Die Kfz-Zulassungsbehörde der Stadt ist nach eigenen Angaben nur für das Stadtgebiet der Landeshauptstadt Mainz zuständig. Der Landkreis Mainz-Bingen betreibt eigene Zulassungsstellen in Bingen und Oppenheim; dort gibt es neben MZ auch das Kürzel BIN. Beauftragen können Sie uns trotzdem: Als privater, digital arbeitender Zulassungsdienst wickeln wir Ihren Vorgang bei der für Ihren Wohnsitz zuständigen Behörde ab.",
      },
      {
        question: "Bietet die Stadt Mainz auch eine Online-Zulassung an?",
        answer:
          "Ja. Auf ihrer Seite zur Neuzulassung verlinkt die Stadt Mainz unter „Online-Services“ den Online-Antrag „Kraftfahrzeug zulassen oder ummelden“ (i-Kfz). Wer den Antrag nicht selbst stellen möchte, kann uns beauftragen: Sie senden Fotos Ihrer Unterlagen und erteilen die digitale Vollmacht, wir führen den Vorgang bei der Mainzer Behörde durch. Einen Personalausweis mit Online-Funktion brauchen Sie bei uns nicht.",
      },
    ],
    keywords: [
      "Kfz-Zulassung Mainz",
      "Auto anmelden Mainz",
      "Zulassungsstelle Mainz ohne Termin",
      "Auto ummelden Mainz",
      "Zulassungsservice Mainz",
    ],
  },

  {
    slug: "kassel",
    name: "Kassel",
    inName: "in Kassel",
    description:
      `Kfz-Zulassung in Kassel ohne Behördengang: Neuzulassung, Umschreibung und Abmeldung digital bei der Kasseler Behörde erledigt – Festpreis ${P.zulassung}.`,
    intro: [
      "Kassel liegt mitten in Deutschland – ideal für den überregionalen Autokauf: Wer online einen Wagen in Hamburg oder Frankfurt findet, kann ihn über die A7 selbst abholen. Zurück in Kassel steht dann die Umschreibung bei der gemeinsamen Zulassungsbehörde für Stadt und Landkreis Kassel an – und dort ist die Vorsprache nur mit vorheriger Terminvereinbarung möglich.",
      "Mit uns sparen Sie sich Terminbuchung und Schaltergang: Unterlagen fotografieren, digitale Vollmacht bestätigen – wir führen die Umschreibung, Neuzulassung oder Abmeldung bei der Kasseler Behörde durch. Die gestempelten KS-Kennzeichen kommen versichert zu Ihnen, ob nach Wehlheiden, Kirchditmold oder in den Vorderen Westen.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "KS" },
      { label: "Zuständige Behörde", value: "Gemeinsame Zulassungsbehörde für Stadt und Landkreis Kassel (Bürgeramt der Stadt Kassel)" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich habe ein Auto am anderen Ende Deutschlands gekauft – können Sie es in Kassel anmelden?",
        answer:
          "Ja, genau dafür ist der digitale Weg gemacht: Wo das Fahrzeug bisher zugelassen war, spielt keine Rolle. Wir schreiben es bei der Kasseler Behörde auf Ihre Adresse um; das bisherige Kennzeichen kann seit 2019 auf Wunsch sogar übernommen werden.",
      },
      {
        question: "Das gekaufte Fahrzeug ist bereits abgemeldet – geht die Zulassung trotzdem?",
        answer:
          "Ja. Für die Wiederzulassung eines außer Betrieb gesetzten Fahrzeugs brauchen wir Zulassungsbescheinigung Teil I und II, eine gültige HU und Ihre eVB-Nummer. Beachten Sie nur: Ein abgemeldetes Fahrzeug darf bis zur Zulassung nicht auf öffentlichen Straßen gefahren werden.",
      },
      {
        question: "Wohne ich im Landkreis Kassel richtig bei Ihnen?",
        answer:
          "Ja. Stadt und Landkreis Kassel haben eine gemeinsame Zulassungsbehörde, deren Dienstleistungen die Stadt Kassel erbringt – mit Standorten in Kassel, Wolfhagen, Hofgeismar und Baunatal. Auch der Landkreis führt das Kürzel KS. Wir wickeln Ihren Vorgang bei dieser Behörde ab – der Ablauf bleibt für Sie gleich.",
      },
      {
        question: "Brauche ich bei der Kfz-Zulassungsstelle Kassel im Ölmühlenweg einen Termin?",
        answer:
          "Wenn Sie selbst vorsprechen, ja: Nach Angaben der Stadt Kassel bedient die Zulassungsstelle im Ölmühlenweg 4 montags bis samstags nur mit vorheriger Terminvereinbarung. Termine gibt es online oder über die Behördennummer 115; alle Anliegen müssen schon bei der Buchung angegeben werden, zusätzliche Leistungen ohne Anmeldung werden nicht bearbeitet. Beauftragen Sie uns, entfällt die eigene Terminbuchung – Sie reichen Ihre Unterlagen digital ein, wir übernehmen den Behördenvorgang.",
      },
      {
        question: "Gibt es in Kassel neben KS auch die Kennzeichen HOG und WOH?",
        answer:
          `Das Kürzel KS führen Stadt und Landkreis Kassel gemeinsam; HOG (Hofgeismar) und WOH (Wolfhagen) sind Altkennzeichen aus dem Landkreis Kassel. Über den Wunschkennzeichen-Service der Stadt Kassel lassen sich Kombinationen mit KS, WOH oder HOG online unverbindlich reservieren – mit getrennten Reservierungslinks für den Hauptwohnsitz in der Stadt und im Landkreis. Wenn Sie uns Ihre Wunschkombination nennen, übernehmen wir Prüfung, Reservierung und Zuteilung für ${P.wunschkennzeichen} Aufpreis inklusive der amtlichen Gebühr.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Kassel",
      "Auto anmelden Kassel",
      "Zulassungsstelle Kassel ohne Termin",
      "Auto ummelden Kassel",
      "Zulassungsservice Nordhessen",
    ],
  },

  {
    slug: "oberhausen",
    name: "Oberhausen",
    inName: "in Oberhausen",
    description:
      `Kfz-Zulassung in Oberhausen ohne Behördengang: Zulassung, Ummeldung und Abmeldung digital bei der Oberhausener Behörde erledigt – Festpreis ${P.zulassung}.`,
    intro: [
      "Im Ruhrgebiet ist die nächste Stadtgrenze nie weit: Essen, Duisburg, Mülheim und Bottrop haben wie Oberhausen jeweils ihre eigene Zulassungsbehörde – und mit jedem Autokauf oder Umzug im Städtenetz wird eine davon fällig. Die Kfz-Zulassungsstelle der Stadt Oberhausen sitzt seit Februar 2026 im Technischen Rathaus in Sterkrade und erledigt Zulassungsangelegenheiten ausschließlich nach vorheriger Terminvereinbarung.",
      "Wir kürzen das ab: Statt Behördentermin gibt es bei uns einen digitalen Vorgang – Unterlagen als Foto, Vollmacht per Klick, und wir erledigen Zulassung, Umschreibung oder Abmeldung bei der Oberhausener Behörde. Ihre OB-Kennzeichen kommen fertig gestempelt per versichertem Versand, ob nach Sterkrade, Osterfeld oder in die Innenstadt.",
    ],
    facts: [
      { label: "Kennzeichen-Kürzel", value: "OB" },
      { label: "Zuständige Behörde", value: "Kfz-Zulassungsstelle der Stadt Oberhausen" },
      { label: "Typische Dauer über uns", value: DAUER_UEBERSICHT },
      { label: "Preis", value: `${P.zulassung} inkl. Gebühren & Versand, zzgl. Kennzeichen ${P.kennzeichen}` },
    ],
    faq: [
      {
        question: "Ich habe ein Auto in Essen oder Duisburg gekauft – wie bekomme ich es auf OB umgeschrieben?",
        answer:
          "Sie senden uns die Fahrzeugpapiere, Ihren Ausweis und die eVB-Nummer als Foto – wir schreiben das Fahrzeug bei der Oberhausener Behörde auf Sie um. Die neuen OB-Kennzeichen erhalten Sie anschließend per versichertem Versand.",
      },
      {
        question: "Ich ziehe innerhalb des Ruhrgebiets nach Oberhausen – muss ich neue Schilder kaufen?",
        answer:
          "Nein. Seit 2015 gilt die Kennzeichenmitnahme bundesweit, also erst recht zwischen Revierstädten – nur die Adresse in den Fahrzeugpapieren muss aktualisiert werden. Diese Ummeldung erledigen wir komplett digital für Sie.",
      },
      {
        question: "Kann ich im Technischen Rathaus in Sterkrade auch ohne Termin zur Zulassungsstelle gehen?",
        answer:
          "Nein. Nach Angaben der Stadt Oberhausen werden Kfz-Zulassungsangelegenheiten ausschließlich nach vorheriger Terminvereinbarung erledigt; den Termin buchen Sie über die Online-Terminvergabe der Stadt. Wenn Sie uns beauftragen, brauchen Sie keinen eigenen Behördentermin: Sie reichen Ihre Unterlagen digital ein, den Behördenvorgang übernehmen wir.",
      },
      {
        question: "Die Zulassungsstelle Oberhausen ist umgezogen – wo ist sie jetzt?",
        answer:
          "Die Führerschein- und Kfz-Zulassungsstelle der Stadt Oberhausen ist im Februar 2026 vom bisherigen Standort Am Förderturm 28 ins Technische Rathaus an der Bahnhofstraße 66 in Sterkrade umgezogen; seit dem 19. Februar 2026 werden alle Leistungen dort angeboten. Für einen Auftrag bei uns ist der Weg dorthin nicht nötig – wir sind ein privater Zulassungsdienst ohne Standort in Oberhausen und wickeln den Vorgang digital bei der Behörde ab.",
      },
      {
        question: "Kann ich mein Auto bei der Stadt Oberhausen auch selbst online über i-Kfz zulassen?",
        answer:
          "Ja, die Stadt Oberhausen bietet die internetbasierte Fahrzeugzulassung (i-Kfz) über ihr Online-Portal an. Nach Angaben der Stadt müssen Sie dabei den Zulassungsbescheid und den vorläufigen Zulassungsnachweis innerhalb einer kurzen Frist herunterladen und sichtbar im Fahrzeug anbringen; mit diesem Nachweis darf das Fahrzeug nur befristet genutzt werden. Möchten Sie den Online-Antrag nicht selbst durchlaufen, übernehmen wir den Behördenvorgang für Sie.",
      },
      {
        question: "Was kostet die Kfz-Zulassung in Oberhausen über KFZ-Zulassungsprofis?",
        answer:
          `${P.zulassung} als Komplettpreis – amtliche Gebühren und versicherter Versand sind enthalten, geprägte Kennzeichenschilder kommen mit ${P.kennzeichen} pro Paar dazu. Die Abmeldung kostet ${P.abmeldung} und ist meist ${ZEIT.abmeldung} erledigt.`,
      },
    ],
    keywords: [
      "Kfz-Zulassung Oberhausen",
      "Auto anmelden Oberhausen",
      "Zulassungsstelle Oberhausen ohne Termin",
      "Auto ummelden Oberhausen",
      "Zulassungsservice Ruhrgebiet",
    ],
  },
];

export function getCity(slug: string): City | undefined {
  return cities.find((c) => c.slug === slug);
}
