'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Car, Plate } from '@/components/car';
import { DueDate, QueryBlock } from '@/components/fleet';
import { LinkButton } from '@/components/ui';
import { RankBars, Sheet } from '@/components/viz';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import type { Vehicle } from '@/lib/types';
import { COST_GROUPS } from './data';

interface Costs {
  total_cents: number;
  km: number;
  cents_per_km: number | null;
  by_category: Record<string, number>;
}
interface Due {
  id: number;
  type: string;
  due_on: string;
  status: string;
  overdue: boolean;
}

export function VehicleSheet({ vehicle: v, color, onClose }: { vehicle: Vehicle | null; color: string; onClose: () => void }) {
  const t = useTranslations('dashboard.sheet');
  const td = useTranslations('dashboard');
  const te = useTranslations('enums');
  const tc = useTranslations('common');
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['vehicle', v?.id, 'glance'],
    enabled: v !== null,
    queryFn: async () => {
      const [due, costs] = await Promise.all([api<{ data: Due[] }>(`/vehicles/${v!.id}/deadlines`), api<{ data: Costs }>(`/vehicles/${v!.id}/costs`)]);
      return { due: due.data.filter((d) => d.status === 'open').sort((a, b) => a.due_on.localeCompare(b.due_on)), costs: costs.data };
    },
  });
  return (
    <Sheet
      open={v !== null}
      onClose={onClose}
      close={tc('close')}
      title={v ? `${v.make} ${v.model}` : ''}
      note={v ? [v.location?.name, v.driver?.name ?? te(`usage.${v.usage_type}` as 'usage.pool')].filter(Boolean).join(' · ') : undefined}
      footer={
        v && (
          <LinkButton href={`/app/fahrzeuge/${v.id}`} className="w-full">
            {t('open')}
          </LinkButton>
        )
      }
    >
      {v && (
        <>
          <div className="asphalt -mx-6 -mt-2 mb-6 relative h-44 overflow-hidden">
            <Car type={v.vehicle_type} color={color} className="absolute top-1/2 left-1/2 h-72 -translate-1/2 rotate-90" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Plate className="text-2xl">{v.plate}</Plate>
            <p className="text-lg font-bold">{fmt.number(v.odometer_km, locale)} km</p>
          </div>
          <QueryBlock query={q} rows={5}>
            {({ due, costs }) => (
              <>
                <h3 className="mt-7 text-base font-bold">{t('deadlines')}</h3>
                <ul className="mt-1 divide-y divide-line">
                  {due.slice(0, 6).map((d) => (
                    <li key={d.id} className="flex justify-between gap-4 py-2.5">
                      {te(`deadline.${d.type}` as 'deadline.hu')}
                      <DueDate date={d.due_on} overdue={d.overdue} />
                    </li>
                  ))}
                  {!due.length && <li className="py-2.5 text-muted">{t('noDeadlines')}</li>}
                </ul>
                <div className="mt-7 flex items-baseline justify-between gap-4">
                  <h3 className="text-base font-bold">{t('costs')}</h3>
                  <p>
                    <b className="text-lg">{fmt.centsShort(costs.total_cents, locale)}</b>
                    {costs.cents_per_km !== null && <span className="text-sm text-muted"> · {t('perKm', { v: fmt.cents(costs.cents_per_km, locale) })}</span>}
                  </p>
                </div>
                <div className="mt-2">
                  <RankBars
                    format={(c) => fmt.centsShort(c, locale)}
                    parts={COST_GROUPS.map((g) => ({ key: g.key, label: td(`groups.${g.key}`), color: g.color, value: g.of.reduce((s, c) => s + (costs.by_category[c] ?? 0), 0) }))
                      .filter((p) => p.value > 0)
                      .sort((a, b) => b.value - a.value)}
                  />
                </div>
              </>
            )}
          </QueryBlock>
        </>
      )}
    </Sheet>
  );
}
