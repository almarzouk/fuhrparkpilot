'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Car, Plate } from '@/components/car';
import { Choice, cx } from '@/components/viz';
import { fmt, today } from '@/lib/format';
import type { Vehicle } from '@/lib/types';
import { LEGEND, paint, type LotView, type NextDue } from './data';

/** The whole fleet as a car park: one bay per vehicle, painted by the question asked. */
export function Lot({ vehicles, next, view, onView, costs, onOpen, busy }: { vehicles: Vehicle[]; next: Map<number, NextDue>; view: LotView; onView: (v: LotView) => void; costs: Map<string, number>; onOpen: (v: Vehicle) => void; busy?: boolean }) {
  const t = useTranslations('dashboard');
  const te = useTranslations('enums');
  const locale = useLocale();
  const [only, setOnly] = useState<string | null>(null);
  const [tip, setTip] = useState<{ v: Vehicle; x: number; y: number } | null>(null);
  const [stop, setStop] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const now = today();

  const sorted = vehicles.map((v) => costs.get(v.plate) ?? 0).sort((a, b) => a - b);
  const step = (q: number) => Math.round((sorted[Math.floor(sorted.length * q)] ?? 0) / 50_000) * 50_000;
  const bounds = [step(0.25), step(0.5), step(0.8)];
  const look = new Map(vehicles.map((v) => [v.id, paint(view, v, next.get(v.id), now, (p) => costs.get(p) ?? 0, bounds)]));
  const picked = only && LEGEND[view].includes(only) ? only : null;

  const eur = (c: number) => fmt.centsShort(c, locale);
  const legendText = (key: string) => {
    if (view === 'fuel') return te(`fuel_type.${key}` as 'fuel_type.diesel');
    if (view === 'cost') return key === 'q0' ? t('lot.under', { v: eur(bounds[0]) }) : key === 'q3' ? t('lot.over', { v: eur(bounds[2]) }) : `${eur(bounds[key === 'q1' ? 0 : 1])} – ${eur(bounds[key === 'q1' ? 1 : 2])}`;
    return t(`lot.${key}` as 'lot.overdue');
  };
  const legend = LEGEND[view].map((key) => {
    const cars = vehicles.filter((v) => look.get(v.id)?.key === key);
    return { key, count: cars.length, color: cars.length ? look.get(cars[0].id)?.color : undefined };
  });
  const due = (v: Vehicle) => {
    const d = next.get(v.id) ?? v.next_deadline;
    return d && `${te(`deadline.${d.type}` as 'deadline.hu')} ${fmt.date(d.due_on, locale)}`;
  };
  const describe = (v: Vehicle) =>
    [`${v.make} ${v.model}`, v.driver?.name, due(v), view === 'cost' && t('lot.perYear', { v: eur(costs.get(v.plate) ?? 0) })].filter(Boolean) as string[];

  const places = [...new Map(vehicles.map((v) => [v.location?.id ?? 0, v.location?.name ?? t('lot.noPlace')])).entries()].sort((a, b) => Number(!a[0]) - Number(!b[0]) || a[1].localeCompare(b[1]));
  const order = places.flatMap(([id]) => vehicles.filter((v) => (v.location?.id ?? 0) === id));
  const current = order.some((v) => v.id === stop) ? stop : order[0]?.id;

  // One tab stop for the whole car park, arrow keys move from bay to bay.
  const move = (e: KeyboardEvent) => {
    const bays = [...(root.current?.querySelectorAll<HTMLButtonElement>('.bay') ?? [])];
    const i = bays.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const perRow = bays.filter((b) => b.offsetTop === bays[i].offsetTop && b.offsetParent === bays[i].offsetParent).length || 1;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + perRow, ArrowUp: i - perRow, Home: 0, End: bays.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    bays[Math.min(bays.length - 1, Math.max(0, next))]?.focus();
  };
  const show = (v: Vehicle, el: HTMLElement) => {
    const a = el.getBoundingClientRect();
    const b = root.current!.getBoundingClientRect();
    setTip({ v, x: Math.min(b.width - 130, Math.max(130, a.left - b.left + a.width / 2)), y: a.top - b.top });
  };

  return (
    <section className="on-asphalt asphalt rounded-[1.75rem] p-5 text-white sm:p-7" aria-labelledby="lot-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="lot-title" className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {t('lot.title', { n: vehicles.length })}
          </h2>
          <p className="mt-1 max-w-[60ch] text-[0.9375rem] text-chalk">{t(view === 'due' ? 'lot.leadDue' : 'lot.lead')}</p>
        </div>
        <div className="lot-choice">
          <Choice
            label={t('lot.paintBy')}
            value={view}
            onChange={(v) => {
              setOnly(null);
              onView(v);
            }}
            options={(['due', 'use', 'fuel', 'cost'] as const).map((value) => ({ value, label: t(`lot.by.${value}`) }))}
          />
        </div>
      </div>

      <ul className="mt-5 flex flex-wrap gap-2" aria-label={t('lot.legend')}>
        {legend.map((l) => (
          <li key={l.key}>
            <button
              type="button"
              disabled={!l.count}
              aria-pressed={picked === l.key}
              onClick={() => setOnly(picked === l.key ? null : l.key)}
              className={cx(
                'inline-flex min-h-10 items-center gap-2.5 rounded-full px-4 pt-0.5 text-[0.9375rem] font-semibold transition-colors',
                picked === l.key ? 'bg-white text-asphalt' : 'bg-white/10 text-white enabled:hover:bg-white/20 disabled:text-chalk',
              )}
            >
              <i className="-mt-0.5 h-4 w-2.5 rounded-[4px]" style={{ background: l.color ?? '#56616d' }} aria-hidden />
              {legendText(l.key)}
              <span className="tabular">{l.count}</span>
            </button>
          </li>
        ))}
      </ul>

      <div ref={root} className={cx('relative mt-6 grid gap-x-8 gap-y-7 transition-opacity', places.length > 1 && 'md:grid-cols-2 xl:grid-cols-3', busy && 'opacity-60')} onKeyDown={move} onPointerLeave={() => setTip(null)}>
        {places.map(([id, name]) => {
          const cars = order.filter((v) => (v.location?.id ?? 0) === id);
          return (
            <div key={id}>
              <p className="mb-2 flex items-baseline justify-between gap-3 text-lg font-bold">
                {name}
                <span className="text-[0.9375rem] font-medium text-chalk">{t('lot.count', { n: cars.length })}</span>
              </p>
              <div className={cx('bays', places.length === 1 && 'bays-wide')} role="group" aria-label={name}>
                {cars.map((v, i) => {
                  const p = look.get(v.id)!;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className="bay"
                      tabIndex={v.id === current ? 0 : -1}
                      data-dim={Boolean(picked && picked !== p.key)}
                      aria-label={`${v.plate}, ${describe(v).join(', ')}`}
                      onClick={() => onOpen(v)}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && show(v, e.currentTarget)}
                      onFocus={(e) => {
                        setStop(v.id);
                        if (e.currentTarget.matches(':focus-visible')) show(v, e.currentTarget);
                      }}
                      onBlur={() => setTip(null)}
                    >
                      <Car type={v.vehicle_type} color={p.color} className="rise" style={{ '--i': i % 24 } as React.CSSProperties} />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {tip && (
          <div className="pointer-events-none absolute z-10 w-max max-w-64 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-2xl bg-white px-4 py-3 text-sm text-ink shadow-2xl" style={{ left: tip.x, top: tip.y }} aria-hidden>
            <Plate className="text-base">{tip.v.plate}</Plate>
            {describe(tip.v).map((line, i) => (
              <span key={line} className={cx('mt-1.5 block leading-snug', i ? 'text-muted' : 'mt-2 font-bold')}>
                {line}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
