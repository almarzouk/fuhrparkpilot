'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Plate } from '@/components/car';
import { QueryBlock } from '@/components/fleet';
import { LinkButton } from '@/components/ui';
import { Panel, RankBars, Sheet, Split, Trend } from '@/components/viz';
import { api } from '@/lib/api';
import { fmt, today } from '@/lib/format';
import type { Page } from '@/lib/types';
import { COST_GROUPS, MONTH, lastDay, lastMonths, type CostGroup, type CostRow } from './data';

interface Entry {
  id: number;
  category: string;
  amount_cents: number;
  booked_on: string;
  description: string;
  vehicle: { id: number; plate: string; name: string };
}

/** Costs over time. A click on a month opens its bookings, dragging picks a period, the cost type filters. */
export function CostsPanel({ rows, months: count, location, busy }: { rows: CostRow[]; months: number; location: number | null; busy: boolean }) {
  const t = useTranslations('dashboard');
  const tc = useTranslations('common');
  const te = useTranslations('enums.cost');
  const locale = useLocale();
  const [group, setGroup] = useState<CostGroup | null>(null);
  const [span, setSpan] = useState<[string, string] | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  const months = lastMonths(count, today());
  const here = rows.filter((r) => location === null || r.location_id === location);
  const sum = (from: string, to: string, g: (typeof COST_GROUPS)[number] | null) =>
    here.reduce((s, r) => (r.month >= from && r.month <= to && (!g || (g.of as readonly string[]).includes(r.category)) ? s + r.cents : s), 0);
  const chosen = COST_GROUPS.find((g) => g.key === group) ?? null;
  const valid = span && months.includes(span[0]) && months.includes(span[1]) ? span : null;
  const [from, to] = valid ?? [months[0], months[months.length - 1]];
  const total = sum(from, to, chosen);

  const shift = (m: string) => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`;
  const oldest = lastMonths(24, today())[0];
  // The running month is not over yet, so it is left out of the comparison with the year before.
  const done = to === months[months.length - 1] && from !== to ? months[months.length - 2] : to;
  const before = shift(from) >= oldest ? sum(shift(from), shift(done), chosen) : 0;
  const change = before ? sum(from, done, chosen) / before - 1 : null;

  const eur = (c: number) => fmt.centsShort(c, locale);
  const short = (c: number) => (Math.abs(c) >= 100_000 ? `${fmt.number(Math.round(c / 100_000), locale)} T€` : eur(c));
  const shown = COST_GROUPS.filter((g) => !chosen || g.key === chosen.key);
  const period = from === to ? MONTH(from, locale, true) : `${MONTH(from, locale, true)} – ${MONTH(to, locale, true)}`;

  return (
    <>
      <Panel
        title={chosen ? `${t('costsTitle')}: ${t(`groups.${chosen.key}`)}` : t('costsTitle')}
        note={t('costsNote')}
        tableLabel={t('asTable')}
        chartLabel={t('asChart')}
        table={{ head: [t('month'), ...shown.map((g) => t(`groups.${g.key}`)), t('total')], rows: months.map((m) => [MONTH(m, locale, true), ...shown.map((g) => eur(sum(m, m, g))), eur(sum(m, m, chosen))]) }}
        className="xl:col-span-2"
      >
        <div className="mb-5 flex flex-wrap items-end gap-x-5 gap-y-1">
          <p className="text-4xl font-extrabold tracking-tight">{eur(total)}</p>
          <p className="pb-1 text-[0.9375rem] text-muted">
            {period}
            {change !== null && (
              <span className={change > 0.005 ? 'font-semibold text-danger' : change < -0.005 ? 'font-semibold text-success' : undefined}>
                {' '}
                · {t('vsYear', { v: `${change > 0 ? '+' : ''}${fmt.percent(change, locale)}` })}
              </span>
            )}
          </p>
          {valid && (
            <button type="button" onClick={() => setSpan(null)} className="rounded-full bg-brand-50 px-3.5 pt-1.5 pb-1 text-sm font-semibold text-brand-800 hover:bg-brand-100">
              {t('resetSpan')}
            </button>
          )}
        </div>
        <Trend
          label={t('costsTitle')}
          kind="stacked"
          height={290}
          busy={busy}
          x={months.map((m) => MONTH(m, locale))}
          xLong={months.map((m) => MONTH(m, locale, true))}
          series={shown.map((g) => ({ key: g.key, label: t(`groups.${g.key}`), color: g.color, values: months.map((m) => sum(m, m, g)) }))}
          format={eur}
          axisFormat={short}
          totalLabel={t('total')}
          onPick={(i) => setMonth(months[i])}
          onSpan={(a, b) => setSpan([months[a], months[b]])}
          span={valid ? [months.indexOf(valid[0]), months.indexOf(valid[1])] : null}
        />
      </Panel>
      <Panel title={t('costsSplit')} note={period}>
        <Split
          label={t('costsSplit')}
          format={eur}
          picked={group}
          onPick={(k) => setGroup(group === k ? null : (k as CostGroup))}
          parts={COST_GROUPS.map((g) => ({ key: g.key, label: t(`groups.${g.key}`), color: g.color, value: sum(from, to, g) })).filter((p) => p.value > 0 || p.key === group)}
        />
      </Panel>
      <MonthSheet month={month} group={chosen} onClose={() => setMonth(null)} title={month ? MONTH(month, locale, true) : ''} close={tc('close')} te={te} />
    </>
  );
}

function MonthSheet({ month, group, onClose, title, close, te }: { month: string | null; group: (typeof COST_GROUPS)[number] | null; onClose: () => void; title: string; close: string; te: (k: 'fuel') => string }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const only = group?.of.length === 1 ? group.of[0] : undefined;
  const q = useQuery({
    queryKey: ['costs', 'month', month, only],
    enabled: month !== null,
    queryFn: () => api<Page<Entry>>('/costs', { query: { from: `${month}-01`, to: lastDay(month!), category: only, per_page: 40, sort: '-amount_cents' } }),
  });
  return (
    <Sheet
      open={month !== null}
      onClose={onClose}
      title={`${t('costsTitle')} ${title}`}
      note={q.data && t('bookings', { n: q.data.meta.total, v: fmt.centsShort(q.data.meta.sum_cents ?? 0, locale) })}
      close={close}
      footer={
        month && (
          <LinkButton href={`/app/kosten?from=${month}-01&to=${lastDay(month)}${only ? `&category=${only}` : ''}`} variant="secondary" className="w-full">
            {t('allBookings')}
          </LinkButton>
        )
      }
    >
      <p className="mt-3 text-sm text-muted">{t('largestFirst')}</p>
      <QueryBlock query={q} rows={8}>
        {(page) => (
          <ul className="divide-y divide-line">
            {page.data.map((c) => (
              <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3">
                <Link href={`/app/fahrzeuge/${c.vehicle.id}`} className="w-fit" aria-label={`${c.vehicle.plate}, ${c.vehicle.name}`}>
                  <Plate>{c.vehicle.plate}</Plate>
                </Link>
                <b>{fmt.cents(c.amount_cents, locale)}</b>
                <span className="col-span-2 text-sm text-muted">
                  {te(c.category as 'fuel')} · {c.description} · {fmt.date(c.booked_on, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </QueryBlock>
    </Sheet>
  );
}

/** Most expensive vehicles of the last twelve months. */
export function TopVehicles({ parts, onPick }: { parts: { key: string; label: string; note: string; value: number }[]; onPick: (plate: string) => void }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  return (
    <Panel title={t('topTitle')} note={t('topNote')}>
      <RankBars parts={parts} format={(c) => fmt.centsShort(c, locale)} onPick={onPick} />
    </Panel>
  );
}
