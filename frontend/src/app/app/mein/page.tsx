'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Car, Plate } from '@/components/car';
import { Blockers, DueDate, QueryBlock } from '@/components/fleet';
import { Card, CardHeader, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useMe } from '@/lib/session';
import type { Driver } from '@/lib/types';

interface Overview {
  driver: Driver;
  blockers: string[];
  vehicle: { id: number; plate: string; name: string; vehicle_type: string; odometer_km: number; assignment_status: string; deadlines: { type: string; due_on: string; overdue: boolean }[] } | null;
  next_bookings: { id: number; status: string; starts_at: string; ends_at: string; vehicle: string }[];
  open_instructions: { id: number; title: string; due_on: string }[];
}

export default function MyPage() {
  const t = useTranslations('my');
  const te = useTranslations('enums.deadline');
  const locale = useLocale();
  const me = useMe();
  const q = useQuery({ queryKey: ['me', 'overview'], queryFn: () => api<{ data: Overview }>('/me/overview').then((r) => r.data) });

  const first = me.data?.name.split(' ')[0] ?? '';

  return (
    <>
      <QueryBlock query={q} rows={6}>
        {(o) => (
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="on-asphalt asphalt relative grid overflow-hidden rounded-[1.75rem] text-white lg:col-span-2 lg:grid-cols-[1.2fr_1fr]">
              <div className="p-6 sm:p-9">
                <h1 className="font-bold text-chalk">{t('title', { name: first })}</h1>
                <p className="mt-3 max-w-[14ch] text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-6xl">{t(o.blockers.length ? 'mayNot' : 'may')}</p>
                <div className={o.blockers.length ? 'mt-5 rounded-2xl bg-white p-4' : 'mt-5'}>
                  {o.blockers.length > 0 && <Blockers reasons={o.blockers} />}
                  <p className={o.blockers.length ? 'mt-2 text-[0.9375rem] text-muted' : 'text-lg text-chalk'}>
                    {o.blockers.length ? t('overdue') : o.driver.check?.next_due_on ? t('nextCheck', { date: fmt.date(o.driver.check.next_due_on, locale) }) : t('ok')}
                  </p>
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/app/pool" className="inline-flex h-12 items-center gap-2.5 rounded-2xl bg-brand-400 px-5 pt-0.5 font-bold text-asphalt transition-colors hover:bg-white">
                    <CalendarPlus className="-mt-0.5 size-5" aria-hidden /> {t('bookCar')}
                  </Link>
                  <Link href="/app/schaeden/neu" className="inline-flex h-12 items-center gap-2.5 rounded-2xl bg-white/12 px-5 pt-0.5 font-bold transition-colors hover:bg-white hover:text-asphalt">
                    <TriangleAlert className="-mt-0.5 size-5" aria-hidden /> {t('reportDamage')}
                  </Link>
                </div>
              </div>
              <div className="relative flex min-h-64 items-center justify-center gap-7 border-t-4 border-white/70 p-6 lg:border-s-4 lg:border-t-0">
                {o.vehicle ? (
                  <>
                    <Car type={o.vehicle.vehicle_type} color="#eef2f4" className="hero-car-up h-72 w-35 shrink-0" />
                    <div>
                      <h2 className="mb-3 font-bold text-chalk">{t('vehicle')}</h2>
                      <Plate className="text-xl">{o.vehicle.plate}</Plate>
                      <p className="mt-3 font-bold">{o.vehicle.name}</p>
                      <p className="mb-3 text-chalk">{fmt.number(o.vehicle.odometer_km, locale)} km</p>
                      <StatusBadge status={o.vehicle.assignment_status} />
                    </div>
                  </>
                ) : (
                  <p className="max-w-[28ch] text-center text-lg text-chalk">{t('noVehicle')}</p>
                )}
              </div>
            </section>
            {!!o.vehicle?.deadlines.length && (
              <Card className="lg:col-span-2">
                <CardHeader title={t('deadlines')} />
                <ul className="grid gap-x-10 px-6 pb-4 sm:grid-cols-2 lg:grid-cols-4">
                  {o.vehicle.deadlines.map((d) => (
                    <li key={d.type + d.due_on} className="border-t border-line py-3.5">
                      <span className="block font-bold">{te(d.type as 'hu')}</span>
                      <DueDate date={d.due_on} overdue={d.overdue} />
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card>
              <CardHeader title={t('bookings')} />
              <ul className="divide-y divide-line">
                {o.next_bookings.length === 0 && <li className="px-6 py-3.5 text-sm text-muted">{t('noBookings')}</li>}
                {o.next_bookings.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm">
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
                {o.open_instructions.length === 0 && <li className="px-6 py-3.5 text-sm text-success">✓</li>}
                {o.open_instructions.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm">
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
