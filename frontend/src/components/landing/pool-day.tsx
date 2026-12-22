'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Car, Plate } from '@/components/car';
import { Choice, cx } from '@/components/viz';

const FROM = 7;
const TO = 19;
const POOL = [
  { plate: 'HH-NL 6018', type: 'pkw', color: '#0094c6', busy: [[7.5, 10], [13, 16.5]] },
  { plate: 'HB-NL 2041', type: 'pkw', color: '#dfe5e8', busy: [[9, 12]] },
  { plate: 'HH-NL 7833', type: 'transporter', color: '#dfe5e8', busy: [[7, 9], [11, 13], [16, 18]] },
  { plate: 'H-NL 3320', type: 'pkw', color: '#8d99a5', busy: [[8, 17]] },
  { plate: 'HB-NL 7712', type: 'pkw', color: '#ffc533', busy: [[14, 18.5]] },
] as const;
const at = (h: number) => `${((h - FROM) / (TO - FROM)) * 100}%`;
const clock = (h: number) => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;

/** Moves a trip across the day; whatever is taken in that window drops out by itself. */
export function PoolDay() {
  const t = useTranslations('home.pool');
  const [start, setStart] = useState(10);
  const [hours, setHours] = useState<'2' | '4' | '8'>('2');
  const len = Number(hours);
  const from = Math.min(start, TO - len);
  const free = POOL.map((p) => p.busy.every(([a, b]) => b <= from || a >= from + len));
  const n = free.filter(Boolean).length;
  return (
    <div className="rounded-[1.75rem] bg-white p-5 sm:p-9">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <p role="status" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t('result', { from: clock(from), to: clock(from + len), n })}
        </p>
        <Choice label={t('duration')} value={hours} onChange={setHours} options={(['2', '4', '8'] as const).map((value) => ({ value, label: t('hours', { n: Number(value) }) }))} />
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 sm:gap-x-7">
        {POOL.map((p, i) => (
          <div key={p.plate} className="contents">
            <div className="flex items-center gap-4 py-1.5">
              <Car type={p.type} color={p.color} className={cx('-my-3 hidden h-16 w-8 rotate-90 transition-opacity sm:mx-4 sm:block', !free[i] && 'opacity-30')} />
              <Plate className={cx('text-sm sm:text-lg', !free[i] && 'line-through decoration-2')}>{p.plate}</Plate>
            </div>
            <div className="relative h-14 border-b border-line">
              <i className={cx('absolute inset-y-1 rounded-xl transition-all duration-300', free[i] ? 'bg-[#ffc533]' : 'bg-[#ffc533]/25')} style={{ left: at(from), width: `calc(${at(from + len)} - ${at(from)})` }} aria-hidden />
              {p.busy.map(([a, b]) => (
                <span key={a} className="absolute inset-y-2.5 grid place-items-center overflow-hidden rounded-lg bg-asphalt text-xs font-semibold text-white" style={{ left: at(a), width: `calc(${at(b)} - ${at(a)} - 2px)` }}>
                  <span className="hidden pt-0.5 md:block">
                    {clock(a)} – {clock(b)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ))}
        <span className="pt-4 text-[0.9375rem] font-bold sm:text-end" id="pool-start">
          {t('start')}
        </span>
        <div className="pt-5">
          <input type="range" min={FROM} max={TO - len} step={0.5} value={from} onChange={(e) => setStart(Number(e.target.value))} aria-labelledby="pool-start" aria-valuetext={clock(from)} className="pool-range" style={{ width: `calc(${at(TO - len)} + 28px)` }} />
          <div className="relative mt-1 h-5 text-xs font-medium text-muted" aria-hidden>
            {[7, 9, 11, 13, 15, 17, 19].map((h) => (
              <span key={h} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full max-sm:even:hidden" style={{ left: at(h) }}>
                {h}:00
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
