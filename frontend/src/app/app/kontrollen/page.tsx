'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { DueDate, ListCard, SearchBox } from '@/components/fleet';
import { Badge, PageHeader, StatusBadge, Tabs, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import type { LicenceCheck, Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

type Filter = 'open' | 'due' | 'overdue' | 'done';

function CheckList() {
  const t = useTranslations('checks');
  const tc = useTranslations('common');
  const tr = useTranslations('enums.reason');
  const locale = useLocale();
  const p = useParamsState<'filter' | 'q'>();
  const filter = (p.get('filter') || 'open') as Filter;
  const query = { filter, q: p.get('q'), page: p.page };
  const q = useQuery({ queryKey: ['licence-checks', query], queryFn: () => api<Page<LicenceCheck>>('/licence-checks', { query }) });

  return (
    <>
      <PageHeader title={t('title')} description={t('lead')} />
      <div className="mb-4">
        <Tabs<Filter>
          value={filter}
          onChange={(v) => p.set({ filter: v })}
          label={tc('filter')}
          items={(['open', 'due', 'overdue', 'done'] as const).map((f) => ({ value: f, label: t(`filters.${f}`) }))}
        />
      </div>
      <ListCard
        query={q}
        caption={t('title')}
        page={p.page}
        onPage={(page) => p.set({ page })}
        filters={<SearchBox value={p.get('q')} onChange={(v) => p.set({ q: v })} />}
        head={
          <>
            <Th>{tc('driver')}</Th>
            <Th>{tc('location')}</Th>
            <Th>{filter === 'done' ? t('performedAt') : t('due')}</Th>
            <Th>{t('reason')}</Th>
            <Th>{tc('status')}</Th>
          </>
        }
        row={(c) => (
          <tr key={c.id} className="hover:bg-surface">
            <Td>
              <Link href={`/app/kontrollen/${c.id}`} className="font-semibold text-brand-700 hover:underline">
                {c.driver?.name}
              </Link>
              <span className="block text-xs text-muted">{c.driver?.personnel_no}</span>
            </Td>
            <Td>{c.driver?.location ?? '–'}</Td>
            <Td className="whitespace-nowrap">
              {c.status === 'open' ? <DueDate date={c.due_on} overdue={c.overdue} /> : fmt.date(c.performed_at, locale)}
              {c.performed_by && <span className="block text-xs text-muted">{c.performed_by}</span>}
            </Td>
            <Td>{tr.has(c.reason as 'periodic') ? tr(c.reason as 'periodic') : c.reason}</Td>
            <Td>
              <span className="flex flex-wrap gap-1.5">
                <StatusBadge status={c.status === 'open' && c.overdue ? 'overdue' : c.status} />
                {c.escalated_at && c.status === 'open' && <Badge tone="red">{t('escalated')}</Badge>}
                {!c.escalated_at && c.reminded_at && c.status === 'open' && <Badge>{t('reminded')}</Badge>}
              </span>
            </Td>
          </tr>
        )}
      />
    </>
  );
}

export default function ChecksPage() {
  return (
    <Suspense>
      <CheckList />
    </Suspense>
  );
}
