'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Car, Plate } from '@/components/car';
import { DueDate, ListCard, SearchBox } from '@/components/fleet';
import { LinkButton, PageHeader, Select, StatusBadge, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useLocations } from '@/lib/lookups';
import { can, useMe } from '@/lib/session';
import type { Page, Vehicle } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

/** Same colours as the car park on the overview. */
const CAR_COLOR: Record<string, string> = { pool: '#2cc0f5', assigned: '#d5dbdf', workshop: '#ff9a1f', decommissioned: '#8d99a5' };

function VehicleList() {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const te = useTranslations('enums');
  const ts = useTranslations('status');
  const locale = useLocale();
  const me = useMe();
  const p = useParamsState<'q' | 'status' | 'usage_type' | 'location_id'>();
  const locations = useLocations();
  const query = { q: p.get('q'), status: p.get('status'), usage_type: p.get('usage_type'), location_id: p.get('location_id'), page: p.page };
  const q = useQuery({ queryKey: ['vehicles', query], queryFn: () => api<Page<Vehicle>>('/vehicles', { query }) });

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          can.staff(me.data?.role) && (
            <LinkButton href="/app/fahrzeuge/neu">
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
            <SearchBox value={p.get('q')} onChange={(v) => p.set({ q: v })} label={`${tc('search')}: ${t('plate')}, ${t('makeModel')}`} />
            <Select value={p.get('status')} onChange={(e) => p.set({ status: e.target.value })} aria-label={tc('status')} className="w-auto">
              <option value="">{tc('status')}: {tc('all')}</option>
              {(['active', 'workshop', 'decommissioned'] as const).map((s) => (
                <option key={s} value={s}>
                  {ts(s)}
                </option>
              ))}
            </Select>
            <Select value={p.get('usage_type')} onChange={(e) => p.set({ usage_type: e.target.value })} aria-label={t('usage')} className="w-auto">
              <option value="">{t('usage')}: {tc('all')}</option>
              <option value="assigned">{ts('assigned')}</option>
              <option value="pool">{ts('pool')}</option>
            </Select>
            <Select value={p.get('location_id')} onChange={(e) => p.set({ location_id: e.target.value })} aria-label={tc('location')} className="w-auto">
              <option value="">{tc('location')}: {tc('all')}</option>
              {locations.data?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </>
        }
        head={
          <>
            <Th>{t('plate')}</Th>
            <Th>{t('makeModel')}</Th>
            <Th>{t('usage')}</Th>
            <Th>{t('assignedTo')}</Th>
            <Th className="text-right">{t('odometer')}</Th>
            <Th>{t('nextDeadline')}</Th>
            <Th>{tc('status')}</Th>
          </>
        }
        row={(v) => (
          <tr key={v.id} className="hover:bg-surface">
            <Td>
              <Link href={`/app/fahrzeuge/${v.id}`} className="group flex items-center gap-4">
                <Car type={v.vehicle_type} color={CAR_COLOR[v.status === 'active' ? v.usage_type : v.status] ?? CAR_COLOR.assigned} className="mx-3 -my-3 h-13 w-6.5 rotate-90 transition-transform group-hover:translate-x-1.5" />
                <Plate className="text-base group-hover:shadow-[inset_0_0_0_2px_var(--color-brand-600)]">{v.plate}</Plate>
              </Link>
            </Td>
            <Td>
              {v.make} {v.model}
              <span className="block text-xs text-muted">
                {te(`vehicle_type.${v.vehicle_type}`)} · {te(`fuel_type.${v.fuel_type}` as 'fuel_type.diesel')} · {v.location?.name}
              </span>
            </Td>
            <Td>
              <StatusBadge status={v.usage_type} />
            </Td>
            <Td>{v.driver?.name ?? '–'}</Td>
            <Td className="tabular text-right whitespace-nowrap">{fmt.number(v.odometer_km, locale)} km</Td>
            <Td className="whitespace-nowrap">
              {v.next_deadline ? (
                <>
                  <DueDate date={v.next_deadline.due_on} />
                  <span className="block text-xs text-muted">{te(`deadline.${v.next_deadline.type}` as 'deadline.hu')}</span>
                </>
              ) : (
                '–'
              )}
            </Td>
            <Td>
              <StatusBadge status={v.status} />
            </Td>
          </tr>
        )}
      />
    </>
  );
}

export default function VehiclesPage() {
  return (
    <Suspense>
      <VehicleList />
    </Suspense>
  );
}
