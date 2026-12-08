import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { Prose } from '@/components/prose';

export const metadata: Metadata = { title: 'Barrierefreiheit' };

export default async function Barrierefreiheit() {
  const de = (await getLocale()) === 'de';
  return de ? (
    <Prose title="Erklärung zur Barrierefreiheit">
      <p>FuhrparkPilot soll für alle Beschäftigten nutzbar sein, im Büro und unterwegs auf dem Smartphone. Ziel ist die Konformität mit WCAG 2.1 Stufe AA.</p>
      <h2>Was umgesetzt ist</h2>
      <ul>
        <li>Vollständige Bedienung per Tastatur mit sichtbarem Fokus und einem Link zum Überspringen der Navigation</li>
        <li>Formularfelder mit Beschriftungen, Pflichtangaben und Fehlermeldungen, die von Screenreadern vorgelesen werden</li>
        <li>Farbkontraste von mindestens 4,5 : 1 für Text; Status wird immer auch als Text angezeigt, nie nur über Farbe</li>
        <li>Mobile Ansicht für Fahrerinnen und Fahrer, die Schäden unterwegs melden</li>
        <li>Automatische Prüfung der Hauptseiten mit axe-core bei jeder Änderung</li>
      </ul>
      <h2>Bekannte Einschränkungen</h2>
      <p>PDF-Prüfberichte und Übergabeprotokolle sind noch nicht vollständig getaggt. Die Inhalte stehen aber auch in der Oberfläche zur Verfügung.</p>
      <h2>Feedback</h2>
      <p>Wenn Sie auf eine Barriere stoßen, schreiben Sie bitte an barrierefreiheit@fuhrparkpilot.example.</p>
    </Prose>
  ) : (
    <Prose title="Accessibility statement">
      <p>FuhrparkPilot is meant to be usable by all employees, in the office and on the phone. The target is WCAG 2.1 level AA.</p>
      <h2>What has been done</h2>
      <ul>
        <li>Full keyboard operation with visible focus and a skip link</li>
        <li>Labelled form fields, required markers and error messages announced by screen readers</li>
        <li>Text contrast of at least 4.5:1; status is always shown as text, never by colour alone</li>
        <li>Mobile view for drivers who report damage on the road</li>
        <li>Automated axe-core checks of the main pages on every change</li>
      </ul>
      <h2>Known limitations</h2>
      <p>PDF inspection reports and handover protocols are not yet fully tagged. Their content is also available in the interface.</p>
      <h2>Feedback</h2>
      <p>If you meet a barrier, please write to barrierefreiheit@fuhrparkpilot.example.</p>
    </Prose>
  );
}
