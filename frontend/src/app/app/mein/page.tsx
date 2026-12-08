'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Blockers, DueDate, QueryBlock } from '@/components/fleet';
import { Alert, Card, CardHeader, LinkButton, PageHeader, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useMe } from '@/lib/session';
import type { Driver } from '@/lib/types';

interface Overview {
  driver: Driver;
  blockers: string[];
  vehicle: { id: number; plate: string; name: string; odometer_km: number; assignment_status: string; deadlines: { type: string; due_on: string; overdue: boolean }[] } | null;
  next_bookings: { id: number; status: string; starts_at: string; ends_at: string; vehicle: string }[];
  open_instructions: { id: number; title: string; due_on: string }[];
}

export default function MyPage() {
  const t = useTranslations('my');
  const te = useTranslations('enums.deadline');
  const locale = useLocale();
  const me = useMe();
  const q = useQuery({ queryKey: ['me', 'overview'], queryFn: () => api<{ data: Overview }>('/me/overview').then((r) => r.data) });

  return (
    <>
      <PageHeader
        title={t('title', { name: me.data?.name.split(' ')[0] ?? '' })}
        description={t('lead')}
        actions={
          <>
            <LinkButton href="/app/pool">
              <CalendarPlus className="size-4" aria-hidden /> {t('bookCar')}
            </LinkButton>
            <LinkButton href="/app/schaeden/neu" variant="secondary">
              <TriangleAlert className="size-4" aria-hidden /> {t('reportDamage')}
            </LinkButton>
          </>
        }
      />
      <QueryBlock query={q} rows={6}>
        {(o) => (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title={t('licence')} />
              <div className="space-y-3 p-5">
                {o.blockers.length ? <Alert tone="danger">{t('overdue')}</Alert> : null}
                <Blockers reasons={o.blockers} okText={t('ok')} />
                {o.driver.check?.next_due_on && (
                  <p className="text-sm">
                    {t('nextCheck', { date: '' })}
                    <DueDate date={o.driver.check.next_due_on} overdue={o.driver.check.overdue} />
                  </p>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title={t('vehicle')} />
              <div className="p-5">
                {o.vehicle ? (
                  <div className="space-y-3 text-sm">
                    <p>
                      <span className="text-lg font-semibold">{o.vehicle.plate}</span> · {o.vehicle.name} <StatusBadge status={o.vehicle.assignment_status} />
                    </p>
                    <p className="text-muted">{fmt.number(o.vehicle.odometer_km, locale)} km</p>
                    <ul className="space-y-1">
                      {o.vehicle.deadlines.map((d) => (
                        <li key={d.type + d.due_on} className="flex justify-between">
                          {te(d.type as 'hu')} <DueDate date={d.due_on} overdue={d.overdue} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-sm text-muted">{t('noVehicle')}</p>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title={t('bookings')} />
              <ul className="divide-y divide-line">
                {o.next_bookings.length === 0 && <li className="px-5 py-3 text-sm text-muted">{t('noBookings')}</li>}
                {o.next_bookings.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <Link href={`/app/buchungen/${b.id}`} className="text-brand-700 hover:underline">
                      <span className="font-medium">{fmt.dateTime(b.starts_at, locale)}</span>
                      <span className="block text-xs text-muted">{b.vehicle}</span>
                    </Link>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title={t('instructions')} />
              <ul className="divide-y divide-line">
                {o.open_instructions.length === 0 && <li className="px-5 py-3 text-sm text-success">✓</li>}
                {o.open_instructions.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <Link href={`/app/unterweisungen/${i.id}`} className="font-medium text-brand-700 hover:underline">
                      {i.title}
                    </Link>
                    <DueDate date={i.due_on} />
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}
      </QueryBlock>
    </>
  );
}
