'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Car, Plate } from '@/components/car';
import { COST_GROUPS, MONTH } from '@/components/dashboard/data';
import { cx, Split, Trend, useCountUp } from '@/components/viz';
import { fmt } from '@/lib/format';

const MONTHS = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
const flat = (v: number) => MONTHS.map(() => v);
const only = (at: Record<number, number>) => MONTHS.map((_, i) => at[i] ?? 0);
// Invented figures in euros, in the size the demo data has them.
const CARS = [
  { key: 'e', plate: 'HH-NL 6018', type: 'pkw', color: '#2cc0f5', km: 21_400, of: { leasing: flat(329), repair: only({ 4: 148 }), fuel: [92, 88, 81, 74, 70, 68, 71, 69, 72, 79, 86, 91], insurance: only({ 0: 712 }), tyres: only({ 9: 118 }) } },
  { key: 'diesel', plate: 'HB-NL 5607', type: 'pkw', color: '#eef2f4', km: 34_800, of: { leasing: flat(389), repair: only({ 2: 412, 8: 268 }), fuel: [286, 271, 302, 294, 318, 309, 254, 231, 312, 325, 298, 263], insurance: only({ 0: 1106 }), tyres: only({ 3: 92, 9: 484 }) } },
  { key: 'van', plate: 'HH-NL 7833', type: 'transporter', color: '#ffc533', km: 41_200, of: { leasing: flat(548), repair: only({ 1: 356, 5: 1240, 10: 284 }), fuel: [482, 468, 511, 498, 524, 507, 446, 402, 519, 533, 508, 431], insurance: only({ 0: 1684 }), tyres: only({ 3: 128, 9: 732 }) } },
] as const;

/** What one vehicle really costs, month by month and per kilometre. */
export function CostYear() {
  const t = useTranslations('home.costs');
  const td = useTranslations('dashboard');
  const locale = useLocale();
  const [i, setI] = useState(1);
  const car = CARS[i];
  const eur = (v: number) => fmt.centsShort(v * 100, locale);
  const groups = COST_GROUPS.filter((g) => g.key !== 'other').map((g) => ({ key: g.key, label: td(`groups.${g.key}`), color: g.color, values: [...car.of[g.key as 'leasing']] }));
  const total = groups.reduce((s, g) => s + g.values.reduce((a, b) => a + b, 0), 0);
  const perKm = useCountUp((total / car.km) * 100);
  return (
    <div className="grid gap-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[19rem_minmax(0,1fr)]">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1" role="group" aria-label={t('pick')}>
        {CARS.map((c, n) => (
          <button key={c.key} type="button" aria-pressed={n === i} onClick={() => setI(n)} className={cx('on-asphalt flex items-center gap-4 overflow-hidden rounded-[1.25rem] px-5 py-4 text-start transition-colors', n === i ? 'asphalt text-white' : 'bg-white hover:bg-brand-50')}>
            <Car type={c.type} color={n === i || c.color !== '#eef2f4' ? c.color : '#dfe5e8'} className="h-20 shrink-0" />
            <span>
              <Plate className="text-[0.9375rem]">{c.plate}</Plate>
              <span className={cx('mt-2 block text-[0.9375rem] leading-snug font-semibold', n === i ? 'text-white' : 'text-ink')}>{t(`cars.${c.key}`)}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="rounded-[1.75rem] bg-white p-5 sm:p-8">
        <div className="mb-7 flex flex-wrap items-end gap-x-10 gap-y-3">
          <p>
            <span className="block text-5xl font-extrabold tracking-tight tabular">{fmt.cents(Math.round(perKm), locale)}</span>
            <span className="font-semibold text-muted">{t('perKm', { km: fmt.number(car.km, locale) })}</span>
          </p>
          <div className="min-w-52 flex-1">
            <Split label={t('split')} legend={false} format={eur} parts={groups.map((g) => ({ key: g.key, label: g.label, color: g.color, value: g.values.reduce((a, b) => a + b, 0) }))} />
          </div>
        </div>
        <Trend label={t('chart')} kind="stacked" height={270} x={MONTHS.map((m) => MONTH(m, locale))} xLong={MONTHS.map((m) => MONTH(m, locale, true))} series={groups} format={eur} totalLabel={td('total')} />
      </div>
    </div>
  );
}
