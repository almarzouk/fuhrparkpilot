'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { DueDate, ListCard, SearchBox } from '@/components/fleet';
import { Checkbox, LinkButton, PageHeader, Select, StatusBadge, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useLocations } from '@/lib/lookups';
import { can, useMe } from '@/lib/session';
import type { Driver, Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

function DriverList() {
  const t = useTranslations('drivers');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const locale = useLocale();
  const me = useMe();
  const licence = can.licenceData(me.data?.role);
  const p = useParamsState<'q' | 'status' | 'location_id' | 'check'>();
  const locations = useLocations();
  const query = { q: p.get('q'), status: p.get('status') || 'active', location_id: p.get('location_id'), check: p.get('check'), page: p.page };
  const q = useQuery({ queryKey: ['drivers', query], queryFn: () => api<Page<Driver>>('/drivers', { query }) });

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          can.staff(me.data?.role) && (
            <LinkButton href="/app/fahrer/neu">
              <Plus className="size-4" aria-hidden /> {t('new')}
            </LinkButton>
          )
        }
      />
      <ListCard
        query={q}
        caption={t('title')}
        page={p.page}
        onPage={(page) => p.set({ page })}
        filters={
          <>
            <SearchBox value={p.get('q')} onChange={(v) => p.set({ q: v })} />
            <Select value={p.get('status') || 'active'} onChange={(e) => p.set({ status: e.target.value })} aria-label={tc('status')} className="w-auto">
              {(['active', 'left', 'anonymized', 'all'] as const).map((s) => (
                <option key={s} value={s}>
                  {s === 'all' ? tc('all') : ts(s)}
                </option>
              ))}
            </Select>
            <Select value={p.get('location_id')} onChange={(e) => p.set({ location_id: e.target.value })} aria-label={tc('location')} className="w-auto">
              <option value="">{tc('location')}: {tc('all')}</option>
              {locations.data?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
            {licence && <Checkbox label={t('filterOverdue')} checked={p.get('check') === 'overdue'} onChange={(e) => p.set({ check: e.target.checked ? 'overdue' : null })} />}
          </>
        }
        head={
          <>
            <Th>{t('personnelNo')}</Th>
            <Th>{tc('driver')}</Th>
            <Th>{tc('location')}</Th>
            {licence && <Th>{t('classes')}</Th>}
            {licence && <Th>{t('nextCheck')}</Th>}
            <Th>{tc('status')}</Th>
          </>
        }
        row={(d) => (
          <tr key={d.id} className="hover:bg-surface">
            <Td className="tabular text-muted">{d.personnel_no}</Td>
            <Td>
              <Link href={`/app/fahrer/${d.id}`} className="font-semibold text-brand-700 hover:underline">
                {d.last_name}, {d.first_name}
              </Link>
            </Td>
            <Td>{d.location?.name ?? '–'}</Td>
            {licence && <Td>{d.licence?.classes.map((c) => c.class).join(', ') ?? '–'}</Td>}
            {licence && (
              <Td className="whitespace-nowrap">
                {d.check?.next_due_on ? <DueDate date={d.check.next_due_on} overdue={d.check.overdue} /> : '–'}
                {d.check?.last_passed_at && <span className="block text-xs text-muted">{fmt.date(d.check.last_passed_at, locale)}</span>}
              </Td>
            )}
            <Td>
              <StatusBadge status={d.check?.overdue ? 'overdue' : d.status} />
            </Td>
          </tr>
        )}
      />
    </>
  );
}

export default function DriversPage() {
  return (
    <Suspense>
      <DriverList />
    </Suspense>
  );
}
