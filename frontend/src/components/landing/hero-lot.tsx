'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Car, Plate } from '@/components/car';
import { cx } from '@/components/viz';

const CARS = [
  { plate: 'HB-NL 2041', type: 'pkw', color: '#eef2f4', tag: 'ok', dot: '#37cf9e' },
  { plate: 'HH-NL 7833', type: 'transporter', color: '#2cc0f5', tag: 'pool', dot: '#2cc0f5' },
  { plate: 'H-NL 1190', type: 'pkw', color: '#ff4a3a', tag: 'hu', dot: '#ff4a3a' },
  { plate: 'HH-NL 4434', type: 'transporter', color: '#eef2f4', tag: 'uvv', dot: '#37cf9e' },
  { plate: 'HB-NL 5607', type: 'pkw', color: '#ffc533', tag: 'arriving', dot: '#ffc533', arrives: true },
  { plate: 'HB-NL 9276', type: 'lkw', color: '#2cc0f5', tag: 'class', dot: '#2cc0f5' },
  { plate: 'H-NL 3320', type: 'pkw', color: '#8d99a5', tag: 'tyres', dot: '#ffc533' },
  { plate: 'HH-NL 6018', type: 'pkw', color: '#eef2f4', tag: 'charging', dot: '#37cf9e' },
  { plate: 'H-NL 1421', type: 'transporter', color: '#eef2f4', tag: 'damage', dot: '#ff4a3a' },
  { plate: 'HB-NL 7712', type: 'pkw', color: '#2cc0f5', tag: 'free', dot: '#2cc0f5' },
  { plate: 'HH-NL 2975', type: 'pkw', color: '#eef2f4', tag: 'leasing', dot: '#ffc533' },
  { plate: 'H-NL 8054', type: 'transporter', color: '#8d99a5', tag: 'workshop', dot: '#ff9a1f' },
] as const;

/** A row of the car park. Every car tells what the system knows about it; the row plays by itself until someone takes over. */
export function HeroLot() {
  const t = useTranslations('home.lot');
  const [on, setOn] = useState(4);
  const taken = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Starts once the arriving car has parked.
    const id = setInterval(() => !taken.current && !document.hidden && setOn((i) => (i + 5) % CARS.length), 3200);
    return () => clearInterval(id);
  }, []);
  // On narrow screens the row is wider than the page: keep the car that is talking in view.
  const first = useRef(true);
  useEffect(() => {
    const el = box.current;
    const bay = el?.querySelectorAll<HTMLElement>('.hero-bay')[on];
    if (!el || !bay || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: bay.offsetLeft - (el.clientWidth - bay.offsetWidth) / 2, behavior: first.current ? 'instant' : 'smooth' });
    first.current = false;
  }, [on]);
  const take = (i: number) => {
    taken.current = true;
    setOn(i);
  };
  return (
    <div ref={box} className="hero-lot" role="group" aria-label={t('label')}>
      <div className="hero-row">
        {CARS.map((c, i) => (
          <button key={c.plate} type="button" className="hero-bay" aria-pressed={on === i} onClick={() => take(i)} onFocus={() => take(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && take(i)}>
            <span className="sr-only">
              {c.plate}: {t(c.tag)}
            </span>
            <Car type={c.type} color={c.color} className={'arrives' in c ? 'arrives' : undefined} />
            <span className={cx('hero-tag', i > CARS.length - 3 && 'hero-tag-end', i < 1 && 'hero-tag-start')} aria-hidden>
              <Plate className="text-[1.0625rem]">{c.plate}</Plate>
              <span className="flex items-center gap-2 pt-0.5 font-semibold">
                <i className="-mt-0.5 size-2.5 shrink-0 rounded-full" style={{ background: c.dot }} />
                {t(c.tag)}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
