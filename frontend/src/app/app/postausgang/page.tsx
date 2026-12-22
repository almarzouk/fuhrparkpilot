'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { QueryBlock } from '@/components/fleet';
import { Card, EmptyState, PageHeader, Pagination, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import type { Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

interface Mail {
  id: number;
  to_email: string;
  subject: string;
  body: string;
  created_at: string;
}

function Outbox() {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const locale = useLocale();
  const p = useParamsState<never>();
  const q = useQuery({ queryKey: ['outbox', p.page], queryFn: () => api<Page<Mail>>('/outbox', { query: { page: p.page } }) });
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <PageHeader title={t('outboxTitle')} description={t('outboxLead')} />
      <Card>
        <QueryBlock query={q}>
          {(page) =>
            page.data.length === 0 ? (
              <EmptyState title={tc('noResults')} />
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {page.data.map((m) => (
                    <li key={m.id}>
                      <button
                        className={cx('flex w-full flex-wrap items-baseline justify-between gap-2 px-6 py-3.5 text-left text-sm hover:bg-surface', open === m.id && 'bg-surface')}
                        onClick={() => setOpen(open === m.id ? null : m.id)}
                        aria-expanded={open === m.id}
                      >
                        <span>
                          <span className="font-medium">{m.subject}</span>
                          <span className="block text-xs text-muted">
                            {t('to')}: {m.to_email}
                          </span>
                        </span>
                        <span className="text-xs text-muted">{fmt.dateTime(m.created_at, locale)}</span>
                      </button>
                      {open === m.id && <pre className="px-6 pb-4 font-sans text-sm whitespace-pre-wrap">{m.body}</pre>}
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

export default function OutboxPage() {
  return (
    <Suspense>
      <Outbox />
    </Suspense>
  );
}
