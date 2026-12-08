import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { FictionNote, Prose } from '@/components/prose';

export const metadata: Metadata = { title: 'Datenschutzerklärung' };

const DE = (
  <>
    <h2>1. Verantwortlicher</h2>
    <p>
      Verantwortlich für diese Website ist die im Impressum genannte (fiktive) FuhrparkPilot Software GmbH. Für die Fahrer- und Fahrzeugdaten ist jeweils das
      Unternehmen verantwortlich, das FuhrparkPilot einsetzt; FuhrparkPilot verarbeitet diese Daten in dessen Auftrag (Art. 28 DSGVO).
    </p>
    <h2>2. Welche Daten verarbeitet werden</h2>
    <ul>
      <li>Stammdaten der Fahrerinnen und Fahrer: Name, Personalnummer, dienstliche Kontaktdaten, Standort und Kostenstelle</li>
      <li>Führerscheindaten: Dokumentart, Ausstellungsdatum, Gültigkeit, Klassen und Schlüsselzahlen</li>
      <li>Nachweise der Führerscheinkontrolle: Datum, prüfende Person, eingesehene Klassen und Ergebnis</li>
      <li>Fahrzeugnutzung: Zuordnungen, Poolbuchungen, Übergabeprotokolle mit Kilometerstand, Schadenmeldungen mit Fotos, Tankdaten</li>
    </ul>
    <p>
      Es wird <strong>keine Kopie und kein Foto des Führerscheins</strong> gespeichert. Die Sichtprüfung des Originals wird nur als Nachweis vermerkt
      (Datenminimierung nach Art. 5 Abs. 1 lit. c DSGVO). Es gibt kein GPS-Tracking und keine Fahrtenbuch- oder Bewegungsprofile.
    </p>
    <h2>3. Rechtsgrundlagen</h2>
    <p>
      Die Führerscheinkontrolle erfüllt die Pflicht des Halters nach § 21 StVG, niemanden ohne Fahrerlaubnis fahren zu lassen (Art. 6 Abs. 1 lit. c DSGVO,
      § 26 BDSG). Die übrigen Daten sind für die Durchführung des Beschäftigungsverhältnisses und den Betrieb des Fuhrparks erforderlich (§ 26 BDSG). Die
      jährliche Unterweisung erfolgt nach § 12 ArbSchG.
    </p>
    <h2>4. Wer die Daten sieht</h2>
    <p>
      Der Zugriff folgt dem Need-to-know-Prinzip: Führerscheindaten sehen nur Fuhrparkleitung und Disposition. Das Controlling sieht Kosten und Kennzahlen,
      aber keine Führerscheindaten. Fahrerinnen und Fahrer sehen ihre eigenen Daten; bei Poolbuchungen anderer sehen sie nur, dass ein Fahrzeug belegt ist.
      Prüfer sehen die ihnen zugewiesenen Prüf- und Werkstattaufträge.
    </p>
    <h2>5. Speicherdauer und Löschung</h2>
    <p>
      Kontrollnachweise werden für die im Unternehmen eingestellte Frist (Standard fünf Jahre) aufbewahrt. Nach dem Ausscheiden werden Fahrerdaten nach der
      eingestellten Löschfrist (Standard 36 Monate) automatisch anonymisiert. Statistiken bleiben ohne Personenbezug erhalten.
    </p>
    <h2>6. Cookies und externe Dienste</h2>
    <p>
      Es werden nur technisch notwendige Cookies verwendet: das Sitzungs-Cookie für die Anmeldung (httpOnly), ein Schutz-Cookie gegen Cross-Site-Request-Forgery
      und die gewählte Sprache. Es gibt keine Analyse- oder Marketing-Cookies, keine Tracking-Pixel und keine Einbindung von Drittanbietern.
    </p>
    <h2>7. Hosting</h2>
    <p>Die Anwendung wird auf einem Server in der EU betrieben. Die Verbindung ist per TLS verschlüsselt.</p>
    <h2>8. Ihre Rechte</h2>
    <p>
      Sie haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20) und
      Widerspruch (Art. 21) sowie auf Beschwerde bei einer Aufsichtsbehörde. Eine Datenauskunft als Datei können Sie im Profil selbst herunterladen.
    </p>
  </>
);

const EN = (
  <>
    <h2>1. Controller</h2>
    <p>
      The (fictitious) FuhrparkPilot Software GmbH named in the legal notice is responsible for this website. The company using FuhrparkPilot is the controller
      for driver and vehicle data; FuhrparkPilot processes it on that company&apos;s behalf (Art. 28 GDPR).
    </p>
    <h2>2. Data processed</h2>
    <ul>
      <li>Driver master data: name, personnel number, business contact details, location and cost centre</li>
      <li>Licence data: document type, issue date, validity, classes and codes</li>
      <li>Licence check records: date, checking person, classes seen and result</li>
      <li>Vehicle use: assignments, pool bookings, handover protocols with mileage, damage reports with photos, fuel data</li>
    </ul>
    <p>
      <strong>No copy or photo of the licence</strong> is stored. The visual check of the original is only recorded as proof (data minimisation, Art. 5(1)(c)
      GDPR). There is no GPS tracking and no movement profiles.
    </p>
    <h2>3. Legal basis</h2>
    <p>
      The licence check fulfils the owner&apos;s duty under § 21 StVG not to let anyone drive without a licence (Art. 6(1)(c) GDPR, § 26 BDSG). The other data
      is needed to carry out the employment relationship and run the fleet (§ 26 BDSG). The annual instruction follows § 12 ArbSchG.
    </p>
    <h2>4. Who sees the data</h2>
    <p>
      Access follows need-to-know: only the fleet manager and dispatchers see licence data. Controlling sees costs and figures but no licence data. Drivers see
      their own data; for other people&apos;s pool bookings they only see that a vehicle is taken. Inspectors see the orders assigned to them.
    </p>
    <h2>5. Retention and deletion</h2>
    <p>
      Check records are kept for the period set by the company (default five years). After leaving, driver data is anonymised automatically after the set
      period (default 36 months). Statistics remain without personal reference.
    </p>
    <h2>6. Cookies and third parties</h2>
    <p>
      Only technically necessary cookies are used: the session cookie for sign-in (httpOnly), a cross-site request forgery protection cookie and your
      language. There are no analytics or marketing cookies, no tracking pixels and no third-party embeds.
    </p>
    <h2>7. Hosting</h2>
    <p>The application runs on a server in the EU. Connections are encrypted with TLS.</p>
    <h2>8. Your rights</h2>
    <p>
      You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction (Art. 18), data portability (Art. 20) and objection
      (Art. 21), and you may lodge a complaint with a supervisory authority. You can download a data export yourself in your profile.
    </p>
  </>
);

export default async function Datenschutz() {
  const de = (await getLocale()) === 'de';
  return (
    <Prose title={de ? 'Datenschutzerklärung' : 'Privacy policy'}>
      <FictionNote de={de} />
      {de ? DE : EN}
    </Prose>
  );
}
