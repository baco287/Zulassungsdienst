import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { site } from "@/lib/site";
import { analyticsProvider, gadsId } from "@/lib/analytics";
import { ConsentReset } from "@/components/Analytics";
import { eigeneAnalyseAktiv } from "@/lib/eigeneAnalyse";
import { STRIPE_ENABLED } from "@/lib/payment";
import { META_PIXEL_ID } from "@/lib/metaPixel";
import { GADS_LABEL_BEZAHLT, KLICK_AN } from "@/lib/googleAds";

export const metadata: Metadata = {
  title: "Datenschutzerklärung",
  robots: { index: false },
};

export default function DatenschutzPage() {
  return (
    <LegalPage title="Datenschutzerklärung" placeholder={false}>
      <section>
        <h2>1. Verantwortlicher</h2>
        <p>
          {site.company.legalName}, {site.company.street}, {site.company.zipCity},
          E-Mail: {site.contact.email}, Telefon: {site.contact.phoneDisplay}.
        </p>
        <p>{site.company.brandNote}</p>
      </section>
      <section>
        <h2>2. Hosting und Server-Logfiles</h2>
        <p>
          Diese Website wird bei der ALL-INKL.COM – Neue Medien Münnich (Hauptstraße 68,
          02742 Friedersdorf, Deutschland) gehostet. Mit dem Hoster besteht ein Vertrag
          über Auftragsverarbeitung nach Art. 28 DSGVO. Beim Aufruf der Website
          verarbeitet der Hoster automatisch Informationen in sogenannten
          Server-Logfiles (IP-Adresse, Datum und Uhrzeit des Zugriffs, aufgerufene
          Seite, Browsertyp und Betriebssystem, Referrer-URL). Die Verarbeitung erfolgt
          auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO zur Sicherstellung eines
          störungsfreien und sicheren Betriebs. Die Logfiles werden nach den beim Hoster
          üblichen Fristen automatisch gelöscht.
        </p>
        <p>
          Schriftarten werden lokal von unserem Server geladen (Self-Hosting); es
          findet keine Verbindung zu Google Fonts oder anderen externen
          Schriftdiensten statt.{" "}
          {analyticsProvider || gadsId || META_PIXEL_ID || eigeneAnalyseAktiv
            ? "Welche Analyse- und Messdienste wir einsetzen, beschreibt der Abschnitt „Webanalyse und Werbemessung“."
            : "Diese Website verwendet keine Cookies, keine Analyse-Dienste und keine Tracking-Technologien."}
        </p>
      </section>
      {(analyticsProvider || gadsId || META_PIXEL_ID || eigeneAnalyseAktiv) && (
        <section>
          <h2>2a. Webanalyse und Werbemessung</h2>
          {eigeneAnalyseAktiv && (
            <>
              <h3>Eigene Reichweitenmessung</h3>
              <p>
                Wir werten die Nutzung dieser Website mit einer eigenen Auswertung aus, die vollständig auf unserem
                Webserver bei ALL-INKL.COM läuft; es werden keine Daten an Dritte übermittelt. Dabei werden keine
                Cookies gesetzt und keine Informationen auf Ihrem Gerät gespeichert. Für die Dauer Ihres Besuchs
                erzeugt die Seite eine zufällige Sitzungskennung, die nur im Arbeitsspeicher des geöffneten
                Browser-Tabs liegt und beim Schließen oder Neuladen verloren geht. So können wir Seitenaufrufe eines
                Besuchs zusammenfassen, ohne Sie wiederzuerkennen.
              </p>
              <p>
                Erfasst werden: aufgerufene Seiten (ohne Parameter in der Adresse), Verweildauer, Scrolltiefe und
                Ladezeit, der Gerätetyp (Smartphone, Tablet oder Computer), die Domain der Website, von der Sie zu uns
                gekommen sind, Kampagnenangaben in der Adresse (utm-Parameter), technische Fehlermeldungen sowie
                anonyme Ereignisse wie Klicks auf „Jetzt zulassen“, WhatsApp, Telefon oder E-Mail, die gewählte
                Leistung und der Fortschritt im Auftrags-Assistenten. Nicht erfasst werden Namen, Kontakt-,
                Fahrzeug- und Ausweisdaten, Formularinhalte und Referenznummern. Ihre IP-Adresse wird nicht
                gespeichert; sie wird nur für wenige Minuten als nicht umkehrbarer Prüfwert verwendet, um Missbrauch
                abzuwehren. Die Daten werden nach spätestens 25 Monaten automatisch gelöscht.
                Rechtsgrundlage ist unser berechtigtes Interesse an einer bedarfsgerechten und technisch
                fehlerfreien Website (Art. 6 Abs. 1 lit. f DSGVO).
              </p>
            </>
          )}
          {analyticsProvider === "plausible" && (
            <p>
              Wir nutzen Plausible Analytics (Plausible Insights OÜ, Tartu, Estland) zur anonymen Reichweitenmessung.
              Plausible setzt keine Cookies und speichert keine IP-Adressen; erfasst werden aggregierte Angaben wie
              aufgerufene Seiten, Referrer, Gerätetyp und Land. Zusätzlich zählen wir anonyme Ereignisse wie den Start
              einer Anfrage oder einen Klick auf WhatsApp – ohne Namen, Kontakt-, Fahrzeug- oder Zahlungsdaten.
              Rechtsgrundlage ist unser berechtigtes Interesse an einer bedarfsgerechten Gestaltung der Website (Art. 6
              Abs. 1 lit. f DSGVO).
            </p>
          )}
          {analyticsProvider === "matomo" && (
            <p>
              Wir nutzen die Open-Source-Software Matomo, die auf unserem eigenen Server läuft, im cookielosen Modus.
              IP-Adressen werden vor der Speicherung gekürzt. Erfasst werden aggregierte Seitenaufrufe und anonyme
              Ereignisse wie der Start einer Anfrage – ohne Namen, Kontakt-, Fahrzeug- oder Zahlungsdaten.
              Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.
            </p>
          )}
          {gadsId && (
            <>
              <p>
                Nur wenn Sie im Hinweisfenster ausdrücklich einwilligen, laden wir das Conversion-Tracking von Google
                Ads (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland). Es setzt ein Cookie, um zu
                erkennen, ob Sie über eine Anzeige zu uns gekommen sind und eine Anfrage gesendet haben. Dabei kann es
                zu einer Übermittlung in die USA kommen. Rechtsgrundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a
                DSGVO, § 25 Abs. 1 TDDDG), die Sie jederzeit widerrufen können.
              </p>
              {/* Die beiden folgenden Absätze erscheinen nur, wenn die Messung eingeschaltet ist (lib/googleAds.ts). */}
              {GADS_LABEL_BEZAHLT && (
                <p>
                  Haben Sie eingewilligt und online bezahlt, melden wir Google außerdem, dass eine Zahlung eingegangen
                  ist, mit Betrag und Auftragsnummer. Namen, Kontakt-, Ausweis- oder Fahrzeugdaten übermitteln wir
                  dabei nicht.
                </p>
              )}
              {KLICK_AN && (
                <p>
                  Kommen Sie über eine unserer Google-Anzeigen zu uns und haben Sie eingewilligt, speichern wir die
                  Kennung dieses Klicks (Google Click ID) bis zu 90 Tage in Ihrem Browser. Bestellen Sie in dieser
                  Zeit, legen wir die Kennung zu Ihrer Auftragsnummer auf unserem Server ab (höchstens 100 Tage) und
                  halten bei einem bezahlten Auftrag Zeitpunkt, Betrag, Leistung und Kennung in einem internen
                  Protokoll fest (höchstens 400 Tage). So erkennen wir, welche Anzeige zu einem Auftrag geführt hat.
                  Die Kennung geben wir weder an unseren Zahlungsdienstleister noch per E-Mail weiter. Widerrufen Sie
                  Ihre Einwilligung, löschen wir die Kennung in Ihrem Browser.
                </p>
              )}
            </>
          )}
          {META_PIXEL_ID && (
            <>
              <h3>Meta-Pixel (Facebook und Instagram)</h3>
              <p>
                Nur wenn du im Hinweisfenster ausdrücklich einwilligst, laden wir das Meta-Pixel der Meta Platforms
                Ireland Limited (Merrion Road, Dublin 4, D04 X2K5, Irland). Es setzt Cookies und meldet Meta, ob du
                über eine unserer Anzeigen auf Facebook oder Instagram zu uns gekommen bist, ob du uns per WhatsApp
                oder Telefon kontaktiert hast, ob du einen Auftrag gesendet hast und ob eine Online-Zahlung
                abgeschlossen wurde (mit Betrag und Auftragsnummer). Namen, Kontakt-, Fahrzeug- oder
                Ausweisdaten geben wir dabei nicht weiter. Meta kann diese Angaben mit deinem Facebook- oder
                Instagram-Konto verknüpfen. Wir nutzen sie, um zu messen, ob unsere Anzeigen wirken, und um sie
                Menschen zu zeigen, die unseren Dienst wahrscheinlich brauchen.
              </p>
              <p>
                Für die Erhebung und Übermittlung der Daten an Meta sind wir und Meta gemeinsam verantwortlich (Art.
                26 DSGVO); die Vereinbarung dazu ist der Meta-Zusatz für Verantwortliche
                (facebook.com/legal/controller_addendum). Für die weitere Verarbeitung ist Meta allein verantwortlich
                (facebook.com/privacy/policy). Dabei können Daten in die USA übertragen werden; Meta Platforms, Inc.
                ist nach dem EU-U.S. Data Privacy Framework zertifiziert. Das Cookie „_fbp“ wird nach spätestens 90
                Tagen gelöscht. Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1
                TDDDG). Du kannst sie jederzeit mit Wirkung für die Zukunft widerrufen.
              </p>
            </>
          )}
          {(gadsId || META_PIXEL_ID) && <ConsentReset />}
        </section>
      )}
      <section>
        <h2>3. Anfrage- und Auftragsdaten</h2>
        <p>
          Bei Nutzung unseres Auftrags-Assistenten oder bei Kontaktaufnahme verarbeiten
          wir die von Ihnen angegebenen Daten (Name, Kontaktdaten, Fahrzeug- und
          Auftragsdaten sowie übermittelte Dokumente) ausschließlich zur Bearbeitung
          Ihrer Anfrage und zur Durchführung des Zulassungsauftrags (Art. 6 Abs. 1
          lit. b DSGVO).
        </p>
        <p>
          Wenn Sie das Formular absenden, werden Ihre Angaben verschlüsselt (TLS) an
          unseren Webserver übertragen und von dort unmittelbar als E-Mail an unser
          Postfach zugestellt. Sie erhalten dabei eine Referenznummer, über die Ihr
          Vorgang zugeordnet wird. Alternativ können Sie uns Ihre Anfrage weiterhin
          direkt per WhatsApp oder E-Mail senden.
        </p>
        <h3>Hochgeladene Unterlagen</h3>
        <p>
          Sie können uns Ihre Unterlagen (z. B. Zulassungsbescheinigung, Ausweisdokument,
          eVB-Nachweis) als Foto oder PDF über das Auftragsformular oder über die Seite
          „Unterlagen hochladen“ übermitteln. Diese Dateien werden{" "}
          <strong>nicht auf dem Webserver gespeichert</strong>: Sie werden während der
          Übertragung nur flüchtig verarbeitet, direkt an das genannte Postfach
          weitergeleitet und anschließend serverseitig verworfen. Ein Dokumentenarchiv
          auf dem Webserver besteht nicht.
        </p>
        <p>
          Die Übermittlung der Unterlagen erfolgt freiwillig auf Grundlage Ihrer
          Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) sowie zur Vertragsdurchführung
          (Art. 6 Abs. 1 lit. b DSGVO); soweit Ausweisdaten betroffen sind, stützt sich
          die Verarbeitung zusätzlich auf § 20 PAuswG. Sie können Ihre Einwilligung
          jederzeit mit Wirkung für die Zukunft widerrufen. Sie sind nicht verpflichtet,
          Unterlagen über die Website zu übermitteln – der Versand per WhatsApp, E-Mail
          oder Post ist gleichwertig möglich.
        </p>
      </section>
      <section id="kennzeichenassistent" className="scroll-mt-24">
        <h2>3a. KI-Kennzeichenassistent</h2>
        <p>
          Mit dem Kennzeichenassistenten (Wunschkennzeichen-Generator) können Sie ohne Anmeldung Ideen für ein
          Wunschkennzeichen entwickeln. Die Nutzung ist freiwillig.
        </p>
        <h3>Verarbeitung in Ihrem Browser</h3>
        <p>
          Initialen, Namen, Daten und Zahlen, die der Assistent erkennt, verarbeitet er in Ihrem Browser; daraus werden
          nur Buchstaben und Ziffern für die Vorschläge gebildet. Was Sie über die Schaltflächen „Meine Initialen“, „Mein
          Name“, „Geburtstag oder Jahrestag“, „Meine Glückszahl“ und „Für uns zwei“ eingeben, verlässt Ihren Browser
          nicht. Den Zulassungsbezirk, den Sie wählen, zählen wir ohne Bezug zu Ihrer Person für unsere
          Reichweitenmessung; Kombinationen zählen wir dabei nicht.
        </p>
        <p>
          Wenn Sie Kennzeichen merken, speichert Ihr Browser die Merkliste lokal auf Ihrem Gerät (Kombination und
          Bezirk, höchstens zwölf Einträge). Wählen Sie ein Kennzeichen aus, legt der Browser die Auswahl bis zum
          Schließen des Tabs ab, höchstens zwei Stunden lang, damit das Auftragsformular sie übernehmen kann. Beides
          dient ausschließlich der von Ihnen gewünschten Funktion (§ 25 Abs. 2 Nr. 2 TDDDG); Sie können die Merkliste
          jederzeit über „Merkliste leeren“ löschen.
        </p>
        <h3>KI-Ideen über einen Dienstleister</h3>
        <p>
          Tippen Sie einen Wunsch frei ein, den der Assistent nicht selbst versteht (etwa ein Hobby), oder nutzen Sie
          „KI, überrasche mich!“, lassen wir Ideen von einem KI-Sprachmodell erstellen. Dazu überträgt unser Webserver an
          Anthropic (Claude API): den nicht verstandenen Teil Ihres Textes (höchstens 300 Zeichen), das gewählte
          Kennzeichenkürzel, den gewünschten Stil und die bereits genannten Buchstaben und Ziffern. Vom Assistenten
          erkannte Namen und Datumsangaben schneiden wir vorher heraus; erkannte E-Mail-Adressen, Internetadressen und
          Telefonnummern werden entfernt oder die Anfrage wird abgelehnt. Ihre IP-Adresse und Kontaktdaten übermitteln
          wir nicht. Bitte tippen Sie keine Adressen und keine Namen anderer Personen ein – was der Assistent nicht als
          Name erkennt, kann im übertragenen Text stehen bleiben.
        </p>
        <p>
          Anthropic verarbeitet die Daten in unserem Auftrag (Art. 28 DSGVO). Dabei kann eine Übermittlung in die USA
          stattfinden; sie ist durch Standardvertragsklauseln der EU-Kommission abgesichert. Rechtsgrundlage ist unser
          berechtigtes Interesse, Ihnen eine komfortable Ideenfindung anzubieten (Art. 6 Abs. 1 lit. f DSGVO). Die
          Vorschläge der KI sind unverbindliche Ideen; eine automatisierte Entscheidung mit rechtlicher Wirkung findet
          nicht statt.
        </p>
        <h3>Was wir speichern</h3>
        <p>
          Wir speichern weder Ihre Texte noch die Ihnen vorgeschlagenen oder von Ihnen gewählten Kombinationen. Für
          „KI, überrasche mich!“ halten wir je Kennzeichenkürzel, Stil und Kennzeichenart bis zu 30 Tage einen
          allgemeinen Vorrat an KI-Ideen vor – ohne Bezug zu einer Anfrage oder Person. Zur Kostenkontrolle
          protokollieren wir je KI-Anfrage den Zeitpunkt, das Kennzeichenkürzel, den Stil, den Umfang (Anzahl der
          verarbeiteten Textbausteine), die geschätzten Kosten und das Ergebnis. Diese Einträge löschen wir automatisch,
          sobald sie älter als 14 Monate sind (bei der nächsten Nutzung des Assistenten oder unserer Auswertung). Zum
          Schutz vor Missbrauch zählt der Server Anfragen je Anschluss über einen nicht rückrechenbaren Kennwert; er
          wird nach Ablauf seines Zeitfensters (höchstens 24 Stunden) bei der nächsten Anfrage gelöscht.
        </p>
      </section>
      <section id="ki-email" className="scroll-mt-24">
        <h2>3b. KI-gestützte Bearbeitung von E-Mail-Anfragen</h2>
        <p>
          Damit wir E-Mails an {site.contact.email} zügig beantworten können, setzen wir
          ein KI-Sprachmodell ein. Es ordnet eingehende Nachrichten ein (zum Beispiel
          als Frage zu Preisen, Unterlagen oder einem laufenden Auftrag) und bereitet
          einen Antwort-Entwurf vor.{" "}
          <strong>
            Jede Antwort wird vor dem Versand von einer Mitarbeiterin oder einem
            Mitarbeiter gelesen, bei Bedarf geändert und freigegeben.
          </strong>{" "}
          Die KI versendet nichts selbst; eine automatisierte Entscheidung im Sinne
          von Art. 22 DSGVO findet nicht statt.
        </p>
        <h3>Eingesetzter Dienst</h3>
        <p>
          Wir nutzen dafür den KI-Dienst „Claude“ des Anbieters Anthropic.
          Vertragspartner für Kunden im Europäischen Wirtschaftsraum ist die Anthropic
          Ireland, Limited (Irland); die Verarbeitung erfolgt auf Servern in den USA.
          Mit dem Anbieter besteht ein Vertrag über Auftragsverarbeitung nach Art. 28
          DSGVO als Bestandteil seiner Geschäftsbedingungen. Die Übermittlung in die USA
          erfolgt auf Grundlage der Standardvertragsklauseln der Europäischen Kommission
          (Art. 46 Abs. 2 lit. c DSGVO). Nach Angaben von Anthropic werden die
          übermittelten Inhalte nicht zum Training von KI-Modellen verwendet und in der
          Regel nach 30 Tagen gelöscht.
        </p>
        <h3>Welche Daten übermittelt werden – und welche nicht</h3>
        <ul>
          <li>Übermittelt werden der Betreff und der Text Ihrer E-Mail (ohne zitierte
            frühere Nachrichten, sehr lange Texte gekürzt) – bei einem laufenden
            Schriftwechsel auch Kurzfassungen früherer Nachrichten, unsere letzte Antwort
            und noch unbeantwortete frühere E-Mails von Ihnen. Sehr kurze Antworten wie
            „Danke“ oder „Ja, bitte“ gehen nicht an den KI-Dienst.</li>
          <li>Anhänge, zum Beispiel Ausweis- oder Fahrzeugdokumente, werden nicht
            übermittelt – auch angehängte Textdateien nicht. Das Modell erfährt lediglich,
            ob und welche Art von Anhang (etwa Bild oder PDF) beigefügt ist.</li>
          <li>Kontonummern (IBAN), Fahrzeug-Identifizierungsnummern (am Stück oder mit
            vorangestelltem Stichwort wie „FIN“ auch gegliedert geschrieben) und lange
            Ziffernfolgen werden vor der Übermittlung unkenntlich gemacht.</li>
          <li>Name und E-Mail-Adresse aus dem Absender Ihrer E-Mail werden nicht
            übermittelt. Grußformel und Signatur am Ende Ihrer Nachricht (etwa Name,
            Anschrift, Telefonnummer) entfernen wir vorher, soweit sie sich erkennen
            lassen. Namen und Angaben, die Sie im Text selbst nennen, können übermittelt
            werden.</li>
          <li>Anfragen, die über unser Auftragsformular eingehen, werden nicht an den
            KI-Dienst übermittelt.</li>
        </ul>
        <h3>Speicherung bei uns</h3>
        <p>
          Zu den E-Mails, die in unserem Postfach eingehen, speichern wir Absender,
          Betreff, den bereinigten und gekürzten Text (ohne Zitate, ohne erkennbare
          Grußformel und Signatur; Kontonummern und Fahrzeug-Identifizierungsnummern
          unkenntlich gemacht), die Einordnung und – sofern
          einer erstellt wurde – den Antwort-Entwurf in einer Datenbank auf unserem
          Webserver in Deutschland (siehe Abschnitt 2), damit unsere Mitarbeiter die
          Nachricht einordnen und den Entwurf prüfen können. Spätestens nach 90 Tagen
          werden diese Angaben vollständig gelöscht; übrig bleiben nur Kostenzahlen der
          KI-Aufrufe und ein Protokoll unserer Arbeitsschritte, beides ohne Bezug zu Ihrer
          Nachricht. Anhänge werden dabei nicht gespeichert. Ihre E-Mail selbst bleibt wie
          jede andere E-Mail in unserem Postfach. Haben Sie der KI-Bearbeitung
          widersprochen oder sortieren wir E-Mails Ihrer Adresse dauerhaft aus (etwa
          Werbung), speichern wir Ihre E-Mail-Adresse in einer Liste, solange das dafür
          erforderlich ist.
        </p>
        <h3>Rechtsgrundlage und Widerspruch</h3>
        <p>
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, soweit Ihre Nachricht einen
          Auftrag oder dessen Anbahnung betrifft, im Übrigen unser berechtigtes Interesse
          an einer zügigen und einheitlichen Beantwortung von Anfragen (Art. 6 Abs. 1
          lit. f DSGVO). Wenn Sie nicht möchten, dass Ihre Nachrichten mit
          KI-Unterstützung bearbeitet werden, können Sie dem jederzeit formlos
          widersprechen – eine kurze E-Mail an {site.contact.email} genügt. Ihre
          weiteren Nachrichten bearbeiten dann ausschließlich unsere Mitarbeiter; das
          gilt auch für Nachrichten, die zu diesem Zeitpunkt schon bei uns eingegangen
          sind.
        </p>
      </section>
      <section id="partner-akquise" className="scroll-mt-24">
        <h2>3c. Geschäftliche Kontaktaufnahme mit Autohäusern und Kfz-Händlern</h2>
        <p>
          Wir stellen Autohäusern und Kfz-Händlern unseren Zulassungsservice für Händler
          per E-Mail vor, um eine Geschäftsbeziehung anzubahnen. Dieser Abschnitt
          informiert die angeschriebenen Betriebe und ihre Ansprechpersonen nach
          Art. 14 DSGVO.
        </p>
        <h3>Welche Daten wir verarbeiten und woher sie stammen</h3>
        <ul>
          <li>Angaben zum Betrieb: Name, Anschrift, Telefonnummer, Website,
            Rechtsform und die geschäftliche E-Mail-Adresse.</li>
          <li>Name und Funktion der Geschäftsführung oder Inhaberin bzw. des Inhabers,
            soweit sie im Impressum genannt sind, sowie die Anrede, wenn sie dort
            angegeben ist.</li>
          <li>Unseren Schriftwechsel mit Ihnen: unsere Nachrichten, Ihre Antworten und
            Vermerke dazu, etwa ein gewünschter Rückruf.</li>
        </ul>
        <p>
          Die Angaben stammen aus öffentlich zugänglichen Quellen: aus dem Impressum und
          den Seiten Ihrer Website sowie aus OpenStreetMap (© OpenStreetMap-Mitwirkende,
          Open Database License).
        </p>
        <h3>Zweck und Rechtsgrundlage</h3>
        <p>
          Wir verarbeiten die Angaben, um Ihnen unser Angebot für Händler vorzustellen,
          Ihre Rückmeldung zu beantworten und auf Wunsch ein Telefonat zu vereinbaren.
          Rechtsgrundlage ist unser berechtigtes Interesse an der Vorstellung unserer
          Leistungen gegenüber Unternehmen (Art. 6 Abs. 1 lit. f DSGVO,
          Erwägungsgrund 47).
        </p>
        <h3>Wie die Nachrichten entstehen</h3>
        <p>
          Die Verarbeitung findet auf einem Rechner in unserem Betrieb statt; die
          E-Mails versenden und empfangen wir über unseren Mailserver bei ALL-INKL.COM
          in Deutschland. Beim Formulieren unserer Nachrichten und beim Einordnen Ihrer
          Antworten unterstützt uns der KI-Dienst „Claude“ von Anthropic (Vertragspartner
          Anthropic Ireland, Limited; Verarbeitung auf Servern in den USA auf Grundlage
          der Standardvertragsklauseln nach Art. 46 Abs. 2 lit. c DSGVO; Vertrag über
          Auftragsverarbeitung als Teil der Geschäftsbedingungen des Anbieters, siehe
          auch Abschnitt 3b). Dabei werden die oben genannten geschäftlichen Angaben und
          Ihre Antworten übermittelt. Jede erste Nachricht an einen Betrieb wird vor dem
          Versand von einem Mitarbeiter gelesen und freigegeben. Antworten auf Ihre
          Rückmeldungen können automatisch erstellt und versendet werden; sie sind dann
          als mit KI-Unterstützung erstellt gekennzeichnet, und ein Mitarbeiter liest
          mit. Eine automatisierte Entscheidung im Sinne von Art. 22 DSGVO findet nicht
          statt.
        </p>
        <h3>Speicherdauer und Widerspruch</h3>
        <p>
          Wir speichern die Angaben, solange sie für die Kontaktaufnahme erforderlich
          sind; entsteht eine Geschäftsbeziehung, gelten die Fristen aus Abschnitt 6.
          Sie können der Verwendung Ihrer Daten für diese Ansprache jederzeit
          widersprechen (Art. 21 Abs. 2 DSGVO) – eine kurze Antwort mit „Abmelden“ auf
          unsere E-Mail oder eine Nachricht an {site.contact.email} genügt. Danach
          schreiben wir Sie nicht mehr an. Damit das so bleibt, vermerken wir Ihre
          E-Mail-Adresse bzw. die Domain Ihres Betriebs in einer Sperrliste (Art. 6
          Abs. 1 lit. f DSGVO). Ihre weiteren Rechte stehen in Abschnitt 7.
        </p>
      </section>
      {STRIPE_ENABLED && (
        <section id="stripe" className="scroll-mt-24">
          <h2>3d. Online-Zahlung über Stripe</h2>
          <p>
            Wenn Sie online bezahlen, leiten wir Sie zur Zahlungsseite der Stripe Payments Europe, Ltd., 1 Grand Canal
            Street Lower, Dublin 2, Irland, weiter. Stripe verarbeitet Ihre Zahlungsdaten (z. B. Karten- oder
            PayPal-Daten), Ihre E-Mail-Adresse sowie den Betrag und unsere Auftragsreferenz, um die Zahlung abzuwickeln
            und Betrug zu verhindern. Wir erhalten keine vollständigen Karten- oder Kontodaten, nur die Bestätigung der
            Zahlung.
          </p>
          <p>
            Auch Zahlungen mit PayPal oder Klarna wickeln wir über Stripe ab. Wählen Sie PayPal, Klarna, Apple Pay oder
            Google Pay, verarbeitet zusätzlich der jeweilige Anbieter die für die Zahlung nötigen Daten nach seinen
            eigenen Datenschutzbestimmungen.
          </p>
          <p>
            Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung) sowie Art. 6 Abs. 1 lit. c DSGVO
            (gesetzliche Aufbewahrungspflichten). Stripe kann Daten in die USA übermitteln. Stripe ist unter dem EU-US
            Data Privacy Framework zertifiziert. Weitere Informationen:{" "}
            <a href="https://stripe.com/de/privacy" className="font-semibold text-brand-700 underline" rel="noopener noreferrer" target="_blank">
              https://stripe.com/de/privacy
            </a>
          </p>
        </section>
      )}
      <section>
        <h2>4. WhatsApp-Kommunikation</h2>
        <p>
          Wenn Sie uns über WhatsApp kontaktieren, verarbeitet WhatsApp (Meta Platforms
          Ireland Ltd., Dublin, Irland) Ihre Daten nach eigenen Datenschutzbestimmungen;
          dabei kann es zu einer Übermittlung in Drittländer (USA) kommen. Die Nutzung
          von WhatsApp ist freiwillig – Sie können uns alternativ jederzeit per E-Mail
          oder Telefon erreichen. Übermitteln Sie sensible Dokumente über WhatsApp nur,
          wenn Sie mit dieser Verarbeitung einverstanden sind (Art. 6 Abs. 1 lit. a
          DSGVO).
        </p>
      </section>
      <section>
        <h2>5. Weitergabe an Behörden und Dienstleister</h2>
        <p>
          Zur Durchführung des Auftrags übermitteln wir erforderliche Daten an
          (Art. 6 Abs. 1 lit. b DSGVO):
        </p>
        <ul>
          <li>den Anbieter unserer Zulassungssoftware, über die wir Anträge
            elektronisch einreichen (Auftragsverarbeitung nach Art. 28 DSGVO),</li>
          <li>den Vertrauensdiensteanbieter, über den Sie Ihre Identität bestätigen
            und die Vollmacht qualifiziert elektronisch signieren (§ 38 FZV),</li>
          <li>das Kraftfahrt-Bundesamt, das Anträge über seine
            Großkundenschnittstelle an die Zulassungsbehörde weiterleitet,</li>
          <li>die zuständige Zulassungsbehörde sowie</li>
          {STRIPE_ENABLED && (
            <li>bei Online-Zahlung den Zahlungsdienstleister Stripe (Abschnitt 3d),</li>
          )}
          <li>gegebenenfalls Versanddienstleister und Kennzeichenhersteller.</li>
        </ul>
        <p>
          Für den Kennzeichenassistenten, die Bearbeitung von E-Mail-Anfragen und die Kontaktaufnahme mit
          Autohäusern setzen wir zusätzlich einen KI-Dienstleister ein; Einzelheiten stehen in den Abschnitten 3a,
          3b und 3c.
        </p>
        <p>
          Eine Weitergabe zu anderen Zwecken, etwa zu Werbezwecken, erfolgt nicht.
        </p>
      </section>
      <section>
        <h2>6. Speicherdauer</h2>
        <p>
          Auftrags- und Rechnungsdaten speichern wir für die Dauer der Abwicklung und
          anschließend im Rahmen der gesetzlichen Aufbewahrungspflichten (§ 147 AO,
          § 257 HGB: sechs bzw. zehn Jahre). Anfragedaten, aus denen kein Auftrag
          entsteht, löschen wir spätestens sechs Monate nach der letzten Kommunikation.
          Kopien von Ausweisdokumenten und Vollmachten löschen wir nach Abschluss des
          Auftrags, soweit keine gesetzliche Aufbewahrungspflicht besteht.
        </p>
      </section>
      <section>
        <h2>7. Ihre Rechte</h2>
        <p>
          Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16),
          Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18),
          Datenübertragbarkeit (Art. 20) sowie Widerspruch gegen Verarbeitungen auf
          Grundlage von Art. 6 Abs. 1 lit. f DSGVO (Art. 21). Erteilte Einwilligungen
          können Sie jederzeit mit Wirkung für die Zukunft widerrufen. Sie haben
          außerdem das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren;
          für uns zuständig ist die Berliner Beauftragte für Datenschutz und
          Informationsfreiheit, Alt-Moabit 59–61, 10555 Berlin.
        </p>
      </section>
    </LegalPage>
  );
}
