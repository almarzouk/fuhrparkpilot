'use client';

import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Car, Plate } from '@/components/car';
import { cx } from '@/components/viz';

const DRIVERS = [
  { key: 'mara', name: 'Mara Voss', classes: ['B'], check: true },
  { key: 'timo', name: 'Timo Brandt', classes: ['B'], check: false },
  { key: 'ilse', name: 'Ilse Kramer', classes: ['B', 'C1'], check: true },
] as const;
const VEHICLES = [
  { key: 'golf', plate: 'HH-NL 6018', type: 'pkw', color: '#2cc0f5', needs: 'B', uvv: true },
  { key: 'truck', plate: 'HB-NL 9276', type: 'lkw', color: '#ffc533', needs: 'C1', uvv: true },
  { key: 'van', plate: 'H-NL 1421', type: 'transporter', color: '#eef2f4', needs: 'B', uvv: false },
] as const;

/** The central rule to try out: no valid check, no key. */
export function Gate() {
  const t = useTranslations('home.gate');
  const [d, setD] = useState(0);
  const [v, setV] = useState(0);
  const driver = DRIVERS[d];
  const car = VEHICLES[v];
  const checks = [
    { key: 'check', ok: driver.check },
    { key: 'class', ok: (driver.classes as readonly string[]).includes(car.needs) },
    { key: 'uvv', ok: car.uvv },
  ] as const;
  const open = checks.every((c) => c.ok);
  return (
    <div className="grid overflow-hidden rounded-[1.75rem] lg:grid-cols-[1fr_1.1fr]">
      <div className="bg-white p-6 sm:p-9">
        <Pick legend={t('driver')} name="gate-driver" value={d} onChange={setD} options={DRIVERS.map((x) => ({ key: x.key, label: x.name, note: t(`drivers.${x.key}`) }))} />
        <div className="h-7" />
        <Pick legend={t('vehicle')} name="gate-vehicle" value={v} onChange={setV} options={VEHICLES.map((x) => ({ key: x.key, label: t(`vehicles.${x.key}.0`), note: t(`vehicles.${x.key}.1`) }))} />
      </div>
      <div className="on-asphalt asphalt relative flex min-h-[25rem] flex-col overflow-hidden text-white" data-open={open}>
        <div className="gate-road" aria-hidden>
          <Car key={car.key} type={car.type} color={car.color} className="gate-car" />
          <i className="gate-arm" />
          <i className="gate-lamp" />
        </div>
        <div className="grid gap-5 p-6 sm:grid-cols-[1fr_auto] sm:items-end sm:p-9">
          <ul className="space-y-2.5">
            {checks.map((c) => (
              <li key={c.key} className="flex items-center gap-3 font-semibold">
                <span className={cx('grid size-6 shrink-0 place-items-center rounded-full', c.ok ? 'bg-[#37cf9e] text-asphalt' : 'bg-[#ff6b5e] text-asphalt')}>
                  {c.ok ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <X className="size-4" strokeWidth={3} aria-hidden />}
                </span>
                <span className="pt-0.5">{t(`${c.key}.${c.ok ? 0 : 1}`)}</span>
              </li>
            ))}
          </ul>
          <Plate className="hidden text-xl sm:inline-flex">{car.plate}</Plate>
        </div>
        <p role="status" className={cx('px-6 pt-4 pb-3.5 text-lg font-extrabold sm:px-9', open ? 'bg-[#37cf9e] text-asphalt' : 'bg-[#ff6b5e] text-asphalt')}>
          {t(open ? 'open' : 'closed')}
        </p>
      </div>
    </div>
  );
}

function Pick({ legend, name, value, onChange, options }: { legend: string; name: string; value: number; onChange: (i: number) => void; options: { key: string; label: string; note: string }[] }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-lg font-bold">{legend}</legend>
      <div className="grid gap-2">
        {options.map((o, i) => (
          <label key={o.key} className="flex cursor-pointer items-center gap-4 rounded-2xl bg-surface px-4 py-3 transition-colors has-checked:bg-asphalt has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600">
            <input type="radio" name={name} checked={value === i} onChange={() => onChange(i)} className="size-5 shrink-0 accent-brand-400" />
            <span className="leading-snug">
              <span className="block font-bold">{o.label}</span>
              <span className={cx('block text-[0.9375rem]', value === i ? 'text-chalk' : 'text-muted')}>{o.note}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
