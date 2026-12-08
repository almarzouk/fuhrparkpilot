'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { ListCard } from '@/components/fleet';
import { LinkButton, PageHeader, Select, StatusBadge, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useMe } from '@/lib/session';
import type { Booking, Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

const STATUSES = ['requested', 'confirmed', 'picked_up', 'returned', 'cancelled', 'rejected'] as const;

function BookingList() {
  const t = useTranslations('pool');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const locale = useLocale();
  const me = useMe();
  const p = useParamsState<'status'>();
  const query = { status: p.get('status'), page: p.page };
  const q = useQuery({ queryKey: ['bookings', query], queryFn: () => api<Page<Booking>>('/pool/bookings', { query }) });
  const driver = me.data?.role === 'fahrer';

  return (
    <>
      <PageHeader
        title={driver ? t('myBookingsTitle') : t('bookingsTitle')}
        description={t('bookingsLead')}
        actions={
          <LinkButton href="/app/pool">
            <Plus className="size-4" aria-hidden /> {t('title')}
          </LinkButton>
        }
      />
      <ListCard
        query={q}
        caption={t('bookingsTitle')}
        page={p.page}
        onPage={(page) => p.set({ page })}
        filters={
          <Select value={p.get('status')} onChange={(e) => p.set({ status: e.target.value })} aria-label={tc('status')} className="w-auto">
            <option value="">{tc('status')}: {tc('all')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {ts(s)}
              </option>
            ))}
          </Select>
        }
        head={
          <>
            <Th>{t('period')}</Th>
            <Th>{tc('vehicle')}</Th>
            {!driver && <Th>{tc('driver')}</Th>}
            <Th>{t('purpose')}</Th>
            <Th className="text-right">km</Th>
            <Th>{tc('status')}</Th>
          </>
        }
        row={(b) => (
          <tr key={b.id} className="hover:bg-surface">
            <Td className="whitespace-nowrap">
              <Link href={`/app/buchungen/${b.id}`} className="font-semibold text-brand-700 hover:underline">
                {fmt.dateTime(b.starts_at, locale)}
              </Link>
              <span className="block text-xs text-muted">– {fmt.dateTime(b.ends_at, locale)}</span>
            </Td>
            <Td>
              {b.vehicle?.plate}
              <span className="block text-xs text-muted">{b.vehicle?.name}</span>
            </Td>
            {!driver && <Td>{b.driver?.name}</Td>}
            <Td className="max-w-xs truncate">{b.purpose}</Td>
            <Td className="tabular text-right">{b.driven_km != null ? fmt.number(b.driven_km, locale) : '–'}</Td>
            <Td>
              <StatusBadge status={b.status} />
            </Td>
          </tr>
        )}
      />
    </>
  );
}

export default function BookingsPage() {
  return (
    <Suspense>
      <BookingList />
    </Suspense>
  );
}
