import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { DEMO } from '@/components/chrome';
import { DemoLogins } from '@/components/demo-logins';
import { CostYear } from '@/components/landing/cost-year';
import { Gate } from '@/components/landing/gate';
import { HeroLot } from '@/components/landing/hero-lot';
import { PoolDay } from '@/components/landing/pool-day';
import { DEMO_PASSWORD } from '@/lib/demo';

const ALSO = ['deadlines', 'damages', 'privacy'] as const;

export default async function Landing() {
  const t = await getTranslations('home');
  const tc = await getTranslations('chrome');
  return (
    <>
      <section className="on-asphalt asphalt overflow-hidden text-white">
        <div className="mx-auto grid max-w-[82rem] items-center gap-x-14 gap-y-10 px-5 pt-8 pb-10 lg:grid-cols-[1.15fr_1fr] lg:pt-11">
          <div>
            <h1 className="max-w-[13ch] text-[clamp(2.75rem,5.6vw,5.25rem)] leading-[0.98] font-extrabold tracking-[-0.035em] text-balance">{t('title')}</h1>
            <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-chalk">{t('lead')}</p>
            {!DEMO && (
              <Link href="/login" className="mt-8 inline-flex h-13 items-center gap-2.5 rounded-2xl bg-brand-400 px-7 pt-0.5 text-lg font-bold text-asphalt transition-colors hover:bg-white">
                {tc('login')} <ArrowRight className="size-5" aria-hidden />
              </Link>
            )}
          </div>
          {DEMO && (
            <div aria-labelledby="demo-heading" role="group">
              <h2 id="demo-heading" className="text-xl font-bold">
                {t('demoTitle')}
              </h2>
              <p className="mt-1 mb-4 text-[0.9375rem] text-chalk">{t('demoLead')}</p>
              <DemoLogins />
            </div>
          )}
        </div>
        <HeroLot />
      </section>

      <Part title={t('gate.title')} text={t('gate.text')}>
        <Gate />
      </Part>
      <Part title={t('pool.title')} text={t('pool.text')}>
        <PoolDay />
      </Part>
      <Part title={t('costs.title')} text={t('costs.text')}>
        <CostYear />
      </Part>

      <section className="mx-auto max-w-[82rem] px-5 py-16 sm:py-24" aria-label={t('eyebrow')}>
        <ul className="grid gap-x-14 gap-y-10 md:grid-cols-3">
          {ALSO.map((key) => (
            <li key={key}>
              <h3 className="text-2xl font-extrabold tracking-tight">{t(`features.${key}.0`)}</h3>
              <p className="mt-2 text-[1.0625rem] leading-relaxed text-muted">{t(`features.${key}.1`)}</p>
            </li>
          ))}
        </ul>
        <p className="mt-14 text-[0.9375rem] text-muted">
          {t('tech')}
          {DEMO && ` · ${t('demoPassword', { password: DEMO_PASSWORD })}`}
        </p>
      </section>
    </>
  );
}

function Part({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-[82rem] px-5 pt-16 sm:pt-24">
      <div className="mb-8 grid items-end gap-x-14 gap-y-3 lg:grid-cols-[1.15fr_1fr]">
        <h2 className="max-w-[18ch] text-4xl leading-[1.04] font-extrabold tracking-[-0.025em] text-balance sm:text-5xl">{title}</h2>
        <p className="max-w-[56ch] text-lg leading-relaxed text-muted">{text}</p>
      </div>
      {children}
    </section>
  );
}
