import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { FictionNote, Prose } from '@/components/prose';

export const metadata: Metadata = { title: 'Impressum' };

export default async function Impressum() {
  const de = (await getLocale()) === 'de';
  const fict = de ? 'fiktiv' : 'fictitious';
  return (
    <Prose title={de ? 'Impressum' : 'Legal notice'}>
      <FictionNote de={de} />
      <h2>{de ? 'Angaben gemäß § 5 DDG' : 'Information according to § 5 DDG'}</h2>
      <p>
        FuhrparkPilot Software GmbH ({fict})
        <br />
        Beispielweg 7
        <br />
        20095 Hamburg
      </p>
      <p>
        {de ? 'Vertreten durch die Geschäftsführung' : 'Represented by the management'}: Jonas Muster ({fict})
        <br />
        {de ? 'Registergericht' : 'Register court'}: Amtsgericht Hamburg, HRB 000000 ({fict})
      </p>
      <h2>{de ? 'Kontakt' : 'Contact'}</h2>
      <p>E-Mail: kontakt@fuhrparkpilot.example</p>
      <h2>{de ? 'Verantwortlich für das Portfolio-Projekt' : 'Responsible for the portfolio project'}</h2>
      <p>
        {de
          ? 'Portfolio-Projekt zur Softwareentwicklung. Der Quellcode ist öffentlich auf GitHub einsehbar; Kontaktangaben stehen im dortigen Profil.'
          : 'Software development portfolio project. The source code is public on GitHub; contact details are in the profile there.'}
      </p>
      <h2>{de ? 'Haftung für Inhalte' : 'Liability for content'}</h2>
      <p>
        {de
          ? 'Diese Demo dient ausschließlich der Vorführung. Sie ersetzt keine Rechtsberatung zu Halterpflichten. E-Mails werden nicht versendet, sondern nur in der Oberfläche angezeigt. Die Daten werden jede Nacht zurückgesetzt.'
          : 'This demo is for demonstration only and is not legal advice on fleet owner duties. E-mails are not sent; they are only shown in the interface. The data is reset every night.'}
      </p>
    </Prose>
  );
}
