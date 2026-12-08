'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { ListCard, SearchBox } from '@/components/fleet';
import { PageHeader, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import type { Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

interface Log {
  id: number;
  action: string;
  subject: string | null;
  user: string | null;
  ip: string | null;
  changes: Record<string, unknown> | null;
  at: string;
}

function AuditLog() {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const locale = useLocale();
  const p = useParamsState<'action'>();
  const query = { action: p.get('action'), page: p.page };
  const q = useQuery({ queryKey: ['audit', query], queryFn: () => api<Page<Log>>('/audit-logs', { query }) });
  return (
    <>
      <PageHeader title={t('auditTitle')} description={t('auditLead')} />
      <ListCard
        query={q}
        caption={t('auditTitle')}
        page={p.page}
        onPage={(page) => p.set({ page })}
        filters={<SearchBox value={p.get('action')} onChange={(v) => p.set({ action: v })} label={t('action')} />}
        head={
          <>
            <Th>{tc('date')}</Th>
            <Th>{t('action')}</Th>
            <Th>{t('subject')}</Th>
            <Th>{t('user')}</Th>
            <Th>IP</Th>
          </>
        }
        row={(l) => (
          <tr key={l.id}>
            <Td className="whitespace-nowrap">{fmt.dateTime(l.at, locale)}</Td>
            <Td>
              <code className="text-xs">{l.action}</code>
              {l.changes && Object.keys(l.changes).length > 0 && (
                <span className="block max-w-md truncate text-xs text-muted" title={JSON.stringify(l.changes)}>
                  {JSON.stringify(l.changes)}
                </span>
              )}
            </Td>
            <Td className="text-xs text-muted">{l.subject ?? '–'}</Td>
            <Td>{l.user ?? '–'}</Td>
            <Td className="font-mono text-xs text-muted">{l.ip ?? '–'}</Td>
          </tr>
        )}
      />
    </>
  );
}

export default function AuditPage() {
  return (
    <Suspense>
      <AuditLog />
    </Suspense>
  );
}
