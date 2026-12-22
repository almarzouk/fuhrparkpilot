'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Plate } from '@/components/car';
import { DueDate, QueryBlock } from '@/components/fleet';
import { LinkButton } from '@/components/ui';
import { Panel, Sheet, Trend } from '@/components/viz';
import { api } from '@/lib/api';
import { fmt, today } from '@/lib/format';
import type { Page } from '@/lib/types';
import { DEADLINE_TYPES, type DeadlineRow } from './data';

interface Item {
  id: number;
  type: string;
  due_on: string;
  overdue: boolean;
  vehicle?: { id: number; plate: string; name: string };
}
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Workload of the coming twelve weeks by type; everything overdue stands in the first column. */
export function DeadlinesPanel({ rows, location, busy }: { rows: DeadlineRow[]; location: number | null; busy: boolean }) {
  const t = useTranslations('dashboard');
  const te = useTranslations('enums.deadline');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [open, setOpen] = useState<number | null>(null);

  const now = Date.parse(today());
  const monday = now - ((new Date(now).getUTCDay() + 6) % 7) * DAY;
  // Column 0: overdue. Columns 1 to 12: calendar weeks starting with the current one.
  const weeks = [{ from: null as string | null, to: iso(now - DAY) }, ...Array.from({ length: 12 }, (_, i) => ({ from: iso(i ? monday + i * 7 * DAY : now), to: iso(monday + i * 7 * DAY + 6 * DAY) }))];
  const here = rows.filter((r) => location === null || r.location_id === location);
  const at = (i: number, type?: string) => here.reduce((s, r) => ((!weeks[i].from || r.due_on >= weeks[i].from!) && r.due_on <= weeks[i].to && (!type || r.type === type) ? s + r.count : s), 0);
  const day = (d: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'de-DE', { day: 'numeric', month: locale === 'en' ? 'short' : 'numeric', timeZone: 'UTC' }).format(new Date(d));
  const name = (i: number) => (i ? t('week', { from: day(weeks[i].from!), to: day(weeks[i].to) }) : t('lot.overdue'));

  const q = useQuery({
    queryKey: ['deadlines', 'week', open === null ? null : weeks[open]],
    enabled: open !== null,
    queryFn: () => api<Page<Item>>('/deadlines', { query: { from: weeks[open!].from ?? undefined, to: weeks[open!].to, per_page: 100 } }),
  });

  return (
    <Panel
      title={t('deadlinesTitle')}
      note={t('deadlinesNote')}
      tableLabel={t('asTable')}
      chartLabel={t('asChart')}
      table={{ head: [t('weekHead'), ...DEADLINE_TYPES.map((d) => te(d.key)), t('total')], rows: weeks.map((_, i) => [name(i), ...DEADLINE_TYPES.map((d) => at(i, d.key)), at(i)]) }}
      className="xl:col-span-2"
    >
      <Trend
        label={t('deadlinesTitle')}
        kind="stacked"
        height={330}
        busy={busy}
        x={weeks.map((w, i) => (i ? day(w.from!) : t('late')))}
        xLong={weeks.map((_, i) => name(i))}
        series={DEADLINE_TYPES.map((d) => ({ key: d.key, label: te(d.key), color: d.color, values: weeks.map((_, i) => at(i, d.key)) }))}
        format={(v) => fmt.number(Math.round(v), locale)}
        totalLabel={t('total')}
        onPick={(i) => at(i) > 0 && setOpen(i)}
      />
      <Sheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open === null ? '' : name(open)}
        note={open === null ? undefined : t('dueCount', { n: at(open) })}
        close={tc('close')}
        footer={
          <LinkButton href={open === 0 ? '/app/fristen?overdue=1' : '/app/fristen'} variant="secondary" className="w-full">
            {t('allDeadlines')}
          </LinkButton>
        }
      >
        <QueryBlock query={q} rows={8}>
          {(page) => (
            <ul className="divide-y divide-line">
              {page.data.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0">
                    {d.vehicle && (
                      <Link href={`/app/fahrzeuge/${d.vehicle.id}`} aria-label={`${d.vehicle.plate}, ${d.vehicle.name}`}>
                        <Plate>{d.vehicle.plate}</Plate>
                      </Link>
                    )}
                    <span className="mt-1 block text-sm text-muted">{d.vehicle?.name}</span>
                  </span>
                  <span className="text-end text-[0.9375rem]">
                    <b className="block">{te(d.type as 'hu')}</b>
                    <DueDate date={d.due_on} overdue={d.overdue} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </QueryBlock>
      </Sheet>
    </Panel>
  );
}
