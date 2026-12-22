'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, ClipboardCheck, IdCard, RefreshCcw, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { CostsPanel, TopVehicles } from '@/components/dashboard/costs';
import { paint, type CostRow, type Dash, type DeadlineRow, type LotView, type NextDue } from '@/components/dashboard/data';
import { DeadlinesPanel } from '@/components/dashboard/deadlines';
import { Lot } from '@/components/dashboard/lot';
import { VehicleSheet } from '@/components/dashboard/vehicle-sheet';
import { QueryBlock } from '@/components/fleet';
import { PageHeader } from '@/components/ui';
import { Choice, Figure, Live, Meter, Panel, useUrlState } from '@/components/viz';
import { api } from '@/lib/api';
import { fmt, today } from '@/lib/format';
import { useLocations } from '@/lib/lookups';
import { can, homeFor, useMe } from '@/lib/session';
import type { Page, Vehicle } from '@/lib/types';

const VIEWS = ['due', 'use', 'fuel', 'cost'] as const;
const RANGES = ['6', '12', '24'] as const;
const REFRESH = 60_000;

export default function Dashboard() {
  const t = useTranslations('dashboard');
  const tc = useTranslations('common');
  const locale = useLocale();
  const me = useMe();
  const router = useRouter();
  const role = me.data?.role;
  const allowed = can.office(role);
  useEffect(() => {
    if (role && !allowed) router.replace(homeFor(role));
  }, [role, allowed, router]);

  const [place, setPlace] = useUrlState<string>('standort', '');
  const [range, setRange] = useUrlState('monate', '12', RANGES);
  const [view, setView] = useUrlState<LotView>('ansicht', 'due', VIEWS);
  const [car, setCar] = useState<Vehicle | null>(null);

  const common = { enabled: allowed, refetchInterval: REFRESH, placeholderData: keepPreviousData };
  const locations = useLocations();
  const dash = useQuery({ ...common, queryKey: ['dashboard'], queryFn: () => api<{ data: Dash }>('/dashboard').then((r) => r.data) });
  const series = useQuery({ ...common, queryKey: ['dashboard', 'series'], queryFn: () => api<{ data: { costs: CostRow[]; deadlines: DeadlineRow[]; next: NextDue[] } }>('/dashboard/series').then((r) => r.data) });
  const fleet = useQuery({ ...common, queryKey: ['vehicles', 'lot'], queryFn: () => api<Page<Vehicle>>('/vehicles', { query: { per_page: 100, sort: 'plate' } }).then((r) => r.data.filter((v) => v.status !== 'decommissioned')) });
  const tco = useQuery({ enabled: allowed, staleTime: 10 * 60_000, queryKey: ['reports', 'tco', 'year'], queryFn: () => api<{ data: { plate: string; vehicle: string; total_cents: number }[] }>('/reports/tco').then((r) => r.data) });

  const location = place && locations.data?.some((l) => String(l.id) === place) ? Number(place) : null;
  const cars = (fleet.data ?? []).filter((v) => location === null || v.location?.id === location);
  const costs = new Map((tco.data ?? []).map((r) => [r.plate, r.total_cents]));
  const top = cars.map((v) => ({ key: v.plate, label: v.plate, note: `${v.make} ${v.model}`, value: costs.get(v.plate) ?? 0 })).sort((a, b) => b.value - a.value).slice(0, 5);
  const next = new Map((series.data?.next ?? []).map((n) => [n.vehicle_id, n]));
  const now = today();
  const thisMonth = now.slice(0, 7);
  const monthCosts = (series.data?.costs ?? []).filter((r) => location === null || r.location_id === location);
  const trend = [...new Set(monthCosts.map((r) => r.month))].slice(-12).map((m) => monthCosts.reduce((s, r) => (r.month === m ? s + r.cents : s), 0));
  const late = (series.data?.deadlines ?? []).filter((r) => (location === null || r.location_id === location) && r.due_on < now).reduce((s, r) => s + r.count, 0);

  const refresh = () => Promise.all([dash.refetch(), series.refetch(), fleet.refetch()]);
  const busy = dash.isFetching || series.isFetching || fleet.isFetching;

  return (
    <>
      <PageHeader title={t('title')} description={t('lead')} actions={<Live updatedAt={dash.dataUpdatedAt} busy={busy} onRefresh={refresh} refresh={t('refresh')} ago={(s) => (s < 10 ? t('justNow') : s < 90 ? t('secondsAgo', { n: Math.round(s / 5) * 5 }) : t('minutesAgo', { n: Math.round(s / 60) }))} />} />
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Choice label={t('range')} value={range} onChange={setRange} options={RANGES.map((value) => ({ value, label: t('months', { n: Number(value) }) }))} />
        {(locations.data?.length ?? 0) > 1 && (
          <Choice label={tc('location')} value={location === null ? '' : place} onChange={setPlace} options={[{ value: '', label: t('allPlaces') }, ...(locations.data ?? []).map((l) => ({ value: String(l.id), label: l.name }))]} />
        )}
      </div>

      <QueryBlock query={dash} rows={8}>
        {(d) => (
          <div className="space-y-5">
            {fleet.data && series.data ? <Lot vehicles={cars} next={next} view={view} onView={setView} costs={costs} onOpen={setCar} /> : <div className="asphalt h-[34rem] animate-pulse rounded-[1.75rem]" />}

            <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
              <Link href="/app/fristen?overdue=1" className="tile">
                <Figure label={t('deadlinesOverdue')} value={late} tone={late ? 'bad' : 'good'} hint={t('deadlinesHint', { n: d.deadlines.next_30_days })} />
              </Link>
              {d.licence_checks ? (
                <Link href="/app/kontrollen?filter=overdue" className="tile">
                  <Figure label={t('checksOverdue')} value={d.licence_checks.overdue} tone={d.licence_checks.overdue ? 'bad' : 'good'} hint={t('checksHint', { due: d.licence_checks.due_14_days, escalated: d.licence_checks.escalated })} />
                </Link>
              ) : (
                <Figure label={t('drivers')} value={d.drivers} />
              )}
              <Link href="/app/schaeden?status=open" className="tile">
                <Figure label={t('damagesOpen')} value={d.damages_open} hint={t('inspectionsHint', { n: d.inspections_scheduled })} />
              </Link>
              <Link href={`/app/kosten?from=${thisMonth}-01`} className="tile">
                <Figure label={t('costsMonth')} value={trend[trend.length - 1] ?? 0} format={(c) => fmt.centsShort(c, locale)} trend={trend} />
              </Link>
            </div>

            {series.data && (
              <div className="grid gap-5 xl:grid-cols-3">
                <CostsPanel rows={series.data.costs} months={Number(range)} location={location} busy={series.isPlaceholderData} />
                <DeadlinesPanel rows={series.data.deadlines} location={location} busy={series.isPlaceholderData} />
                {tco.data ? (
                  <TopVehicles parts={top} onPick={(plate) => setCar(cars.find((v) => v.plate === plate) ?? null)} />
                ) : (
                  <Panel title={t('topTitle')} note={t('topNote')}>
                    <div className="h-64 animate-pulse rounded-xl bg-surface" />
                  </Panel>
                )}
                <Duties d={d} />
              </div>
            )}
          </div>
        )}
      </QueryBlock>
      <VehicleSheet vehicle={car} color={car ? paint(view === 'cost' ? 'use' : view, car, next.get(car.id), now, () => 0, []).color : ''} onClose={() => setCar(null)} />
    </>
  );
}

/** What is waiting beyond the deadlines, each line leads to its list. */
function Duties({ d }: { d: Dash }) {
  const t = useTranslations('dashboard');
  const share = d.licence_checks ? Math.round(((d.drivers - d.licence_checks.overdue) / Math.max(1, d.drivers)) * 100) : null;
  const items = [
    { href: '/app/kontrollen?filter=due', icon: IdCard, text: t('todo.checks'), n: d.licence_checks?.due_14_days },
    { href: '/app/kontrollen', icon: RefreshCcw, text: t('todo.exchange'), n: d.exchange_soon },
    { href: '/app/pruefungen?status=scheduled', icon: ClipboardCheck, text: t('todo.inspections'), n: d.inspections_scheduled },
    { href: '/app/schaeden?status=open', icon: TriangleAlert, text: t('todo.damages'), n: d.damages_open },
    { href: '/app/buchungen', icon: CalendarDays, text: t('todo.bookings'), n: d.bookings_today },
  ].filter((i) => i.n !== undefined);
  return (
    <section className="grid gap-x-12 gap-y-6 rounded-card bg-white p-6 sm:p-7 xl:col-span-3 xl:grid-cols-[1fr_2fr]" aria-labelledby="duties">
      <div>
        <h2 id="duties" className="text-lg font-bold tracking-tight">
          {share === null ? t('todo.title') : t('ready')}
        </h2>
        {share !== null && (
          <>
            <p className="mt-2 text-5xl font-extrabold tracking-tight">{share} %</p>
            <p className="mt-1 mb-4 text-[0.9375rem] text-muted">{t('readyNote', { ok: d.drivers - d.licence_checks!.overdue, all: d.drivers })}</p>
            <Meter value={share} label={t('ready')} tone={share >= 98 ? 'good' : share >= 90 ? 'warn' : 'bad'} />
          </>
        )}
      </div>
      <ul className="grid content-center gap-x-8 sm:grid-cols-2">
        {items.map(({ href, icon: Icon, text, n }) => (
          <li key={text} className="border-b border-line">
            <Link href={href} className="group flex min-h-14 items-center gap-3.5 rounded-lg font-semibold">
              <Icon className="size-5 shrink-0 text-brand-600" aria-hidden />
              <span className="flex-1 pt-0.5 group-hover:underline">{text}</span>
              <span className="pt-0.5 text-xl font-extrabold">{n}</span>
              <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
