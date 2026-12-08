import { ArrowRight, CalendarClock, CarFront, IdCard, ReceiptEuro, ShieldCheck, Wrench } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { DEMO } from '@/components/chrome';
import { DemoLogins } from '@/components/demo-logins';
import { DEMO_PASSWORD } from '@/lib/demo';

const FEATURES = [
  { key: 'checks', icon: IdCard },
  { key: 'deadlines', icon: CalendarClock },
  { key: 'pool', icon: CarFront },
  { key: 'damages', icon: Wrench },
  { key: 'costs', icon: ReceiptEuro },
  { key: 'privacy', icon: ShieldCheck },
] as const;

export default async function Landing() {
  const t = await getTranslations('home');
  const tc = await getTranslations('chrome');
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-20">
          <p className="text-sm font-semibold tracking-wide text-brand-700 uppercase">{t('eyebrow')}</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">{t('title')}</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">{t('lead')}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href="/login" className="inline-flex h-12 items-center gap-2 rounded-lg bg-brand-600 px-6 font-medium text-white shadow-sm hover:bg-brand-700">
              {tc('login')} <ArrowRight className="size-4" aria-hidden />
            </Link>
            <span className="text-sm text-muted">{t('tech')}</span>
          </div>
        </div>
      </section>

      {DEMO && (
        <section className="mx-auto max-w-6xl px-4 pt-12" aria-labelledby="demo-heading">
          <h2 id="demo-heading" className="text-xl font-semibold">
            {t('demoTitle')}
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">{t('demoLead', { password: DEMO_PASSWORD })}</p>
          <DemoLogins />
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-12" aria-label={t('eyebrow')}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ key, icon: Icon }) => (
            <li key={key} className="rounded-card border border-line bg-white p-5">
              <Icon className="size-6 text-brand-600" aria-hidden />
              <h3 className="mt-3 font-semibold">{t(`features.${key}.0`)}</h3>
              <p className="mt-1 text-sm text-muted">{t(`features.${key}.1`)}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
