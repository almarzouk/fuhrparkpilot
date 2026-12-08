'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { DueDate, QueryBlock } from '@/components/fleet';
import { Card, CardHeader, PageHeader, Stat } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { can, homeFor, useMe } from '@/lib/session';

interface Dash {
  vehicles: { total: number; pool: number; workshop: number };
  drivers: number;
  deadlines: { overdue: number; next_30_days: number };
  damages_open: number;
  bookings_today: number;
  inspections_scheduled: number;
  costs_month_cents: number;
  licence_checks?: { overdue: number; due_14_days: number; escalated: number };
  exchange_soon?: number;
  upcoming_deadlines: { id: number; type: string; due_on: string; overdue: boolean; vehicle: { id: number; plate: string } }[];
  costs_by_month: { month: string; cents: number }[];
}

export default function Dashboard() {
  const t = useTranslations('dashboard');
  const te = useTranslations('enums.deadline');
  const locale = useLocale();
  const me = useMe();
  const router = useRouter();
  const role = me.data?.role;
  const allowed = can.office(role);
  useEffect(() => {
    if (role && !allowed) router.replace(homeFor(role));
  }, [role, allowed, router]);
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api<{ data: Dash }>('/dashboard').then((r) => r.data), enabled: allowed });

  return (
    <>
      <PageHeader title={t('title')} description={t('lead')} />
      <QueryBlock query={q} rows={6}>
        {(d) => {
          const max = Math.max(1, ...d.costs_by_month.map((m) => m.cents));
          return (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {d.licence_checks && (
                  <Link href="/app/kontrollen?filter=overdue" className="rounded-card focus-visible:outline-2 focus-visible:outline-brand-600">
                    <Stat
                      label={t('checksOverdue')}
                      value={d.licence_checks.overdue}
                      tone={d.licence_checks.overdue ? 'danger' : 'success'}
                      hint={t('checksHint', { due: d.licence_checks.due_14_days, escalated: d.licence_checks.escalated })}
                    />
                  </Link>
                )}
                <Link href="/app/fristen?overdue=1" className="rounded-card focus-visible:outline-2 focus-visible:outline-brand-600">
                  <Stat label={t('deadlinesOverdue')} value={d.deadlines.overdue} tone={d.deadlines.overdue ? 'danger' : 'success'} hint={t('deadlinesHint', { n: d.deadlines.next_30_days })} />
                </Link>
                <Link href="/app/schaeden?status=open" className="rounded-card focus-visible:outline-2 focus-visible:outline-brand-600">
                  <Stat label={t('damagesOpen')} value={d.damages_open} />
                </Link>
                <Stat label={t('vehicles')} value={d.vehicles.total} hint={t('poolHint', { pool: d.vehicles.pool, workshop: d.vehicles.workshop })} />
                <Stat label={t('drivers')} value={d.drivers} />
                {d.exchange_soon !== undefined && <Stat label={t('exchange')} value={d.exchange_soon} hint={t('exchangeHint')} />}
                <Stat label={t('bookingsToday')} value={d.bookings_today} />
                <Stat label={t('costsMonth')} value={fmt.centsShort(d.costs_month_cents, locale)} hint={`${t('inspections')}: ${d.inspections_scheduled}`} />
              </div>
              <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
                <Card>
                  <CardHeader title={t('upcoming')} />
                  <ul className="divide-y divide-line">
                    {d.upcoming_deadlines.map((x) => (
                      <li key={x.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                        <span>
                          <Link href={`/app/fahrzeuge/${x.vehicle.id}`} className="font-medium text-brand-700 hover:underline">
                            {x.vehicle.plate}
                          </Link>{' '}
                          · {te(x.type as 'hu')}
                        </span>
                        <DueDate date={x.due_on} overdue={x.overdue} />
                      </li>
                    ))}
                  </ul>
                </Card>
                <Card>
                  <CardHeader title={t('costsChart')} />
                  <figure className="px-5 py-4">
                    <div className="flex h-48 items-end gap-1.5" role="img" aria-label={t('costsChart')}>
                      {d.costs_by_month.map((m) => (
                        <div key={m.month} className="flex h-full flex-1 flex-col justify-end" title={`${m.month}: ${fmt.centsShort(m.cents, locale)}`}>
                          <div className="rounded-t bg-brand-500" style={{ height: `${(m.cents / max) * 100}%` }} />
                        </div>
                      ))}
                    </div>
                    <div className="mt-1.5 flex gap-1.5 text-[10px] text-muted">
                      {d.costs_by_month.map((m) => (
                        <span key={m.month} className="flex-1 text-center">
                          {m.month.slice(5)}
                        </span>
                      ))}
                    </div>
                    <figcaption className="sr-only">
                      <ul>
                        {d.costs_by_month.map((m) => (
                          <li key={m.month}>
                            {m.month}: {fmt.centsShort(m.cents, locale)}
                          </li>
                        ))}
                      </ul>
                    </figcaption>
                  </figure>
                </Card>
              </div>
            </div>
          );
        }}
      </QueryBlock>
    </>
  );
}
