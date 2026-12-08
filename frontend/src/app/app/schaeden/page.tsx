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
import type { Damage, Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

function DamageList() {
  const t = useTranslations('damages');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const locale = useLocale();
  const me = useMe();
  const p = useParamsState<'status' | 'severity'>();
  const query = { status: p.get('status'), severity: p.get('severity'), page: p.page };
  const q = useQuery({ queryKey: ['damages', query], queryFn: () => api<Page<Damage>>('/damages', { query }) });
  const canReport = me.data && ['admin', 'disponent', 'fahrer'].includes(me.data.role);

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          canReport && (
            <LinkButton href="/app/schaeden/neu">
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
            <Select value={p.get('status')} onChange={(e) => p.set({ status: e.target.value })} aria-label={tc('status')} className="w-auto">
              <option value="">{tc('status')}: {tc('all')}</option>
              <option value="open">{t('openOnly')}</option>
              {(['reported', 'assessment', 'workshop', 'repaired', 'closed'] as const).map((s) => (
                <option key={s} value={s}>
                  {ts(s)}
                </option>
              ))}
            </Select>
            <Select value={p.get('severity')} onChange={(e) => p.set({ severity: e.target.value })} aria-label={t('severity')} className="w-auto">
              <option value="">{t('severity')}: {tc('all')}</option>
              {(['minor', 'medium', 'not_roadworthy'] as const).map((s) => (
                <option key={s} value={s}>
                  {ts(s)}
                </option>
              ))}
            </Select>
          </>
        }
        head={
          <>
            <Th>{t('occurredAt')}</Th>
            <Th>{tc('vehicle')}</Th>
            <Th>{t('description')}</Th>
            <Th>{t('severity')}</Th>
            <Th className="text-right">{t('cost')}</Th>
            <Th>{tc('status')}</Th>
          </>
        }
        row={(d) => (
          <tr key={d.id} className="hover:bg-surface">
            <Td className="whitespace-nowrap">
              <Link href={`/app/schaeden/${d.id}`} className="font-semibold text-brand-700 hover:underline">
                {fmt.date(d.occurred_at, locale)}
              </Link>
            </Td>
            <Td>
              {d.vehicle?.plate}
              <span className="block text-xs text-muted">{d.driver?.name ?? d.vehicle?.name}</span>
            </Td>
            <Td className="max-w-sm">
              <span className="line-clamp-2">{d.description}</span>
            </Td>
            <Td>
              <StatusBadge status={d.severity} />
            </Td>
            <Td className="tabular text-right whitespace-nowrap">{fmt.cents(d.cost_cents, locale)}</Td>
            <Td>
              <StatusBadge status={d.status} />
            </Td>
          </tr>
        )}
      />
    </>
  );
}

export default function DamagesPage() {
  return (
    <Suspense>
      <DamageList />
    </Suspense>
  );
}
