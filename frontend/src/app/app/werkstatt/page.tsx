'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { QueryBlock } from '@/components/fleet';
import { RepairOrderRow } from '@/components/repair-order';
import { Card, EmptyState, PageHeader, Pagination, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useMe } from '@/lib/session';
import type { Page, RepairOrder } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

function Orders() {
  const t = useTranslations('repairs');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const locale = useLocale();
  const me = useMe();
  const p = useParamsState<'status'>();
  const query = { status: p.get('status'), page: p.page };
  const q = useQuery({ queryKey: ['repair-orders', query], queryFn: () => api<Page<RepairOrder>>('/repair-orders', { query }) });
  return (
    <>
      <PageHeader title={me.data?.role === 'pruefer' ? t('titlePruefer') : t('title')} description={t('lead')} />
      <Card>
        <div className="border-b border-line px-4 py-3">
          <Select value={p.get('status')} onChange={(e) => p.set({ status: e.target.value })} aria-label={tc('status')} className="w-auto">
            <option value="">{tc('status')}: {tc('all')}</option>
            {(['open', 'in_progress', 'done'] as const).map((s) => (
              <option key={s} value={s}>
                {ts(s)}
              </option>
            ))}
          </Select>
        </div>
        <QueryBlock query={q}>
          {(page) =>
            page.data.length === 0 ? (
              <EmptyState title={tc('noResults')} />
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {page.data.map((o) => (
                    <li key={o.id}>
                      <div className="flex flex-wrap items-center gap-2 px-5 pt-4 text-sm">
                        <Link href={`/app/fahrzeuge/${o.vehicle?.id}`} className="font-semibold text-brand-700 hover:underline">
                          {o.vehicle?.plate}
                        </Link>
                        <span className="text-muted">
                          {o.vehicle?.name} · {fmt.date(o.created_at, locale)}
                        </span>
                        {o.damage_id && (
                          <Link href={`/app/schaeden/${o.damage_id}`} className="text-brand-700 hover:underline">
                            → {tc('details')}
                          </Link>
                        )}
                      </div>
                      <ul>
                        <RepairOrderRow order={o} />
                      </ul>
                    </li>
                  ))}
                </ul>
                {page.meta.total > page.meta.per_page && <Pagination page={p.page} pageSize={page.meta.per_page} total={page.meta.total} onChange={(x) => p.set({ page: x })} />}
              </>
            )
          }
        </QueryBlock>
      </Card>
    </>
  );
}

export default function RepairsPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
