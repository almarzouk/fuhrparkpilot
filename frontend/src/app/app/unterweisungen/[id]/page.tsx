'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Alert, Button, Card, CardHeader, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { can, useMe } from '@/lib/session';
import type { Instruction } from '@/lib/types';

export default function InstructionDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('instructions');
  const locale = useLocale();
  const me = useMe();
  const q = useQuery({ queryKey: ['instructions', id], queryFn: () => api<{ data: Instruction }>(`/instructions/${id}`).then((r) => r.data) });
  const confirm = useAction(() => api(`/instructions/${id}/confirm`, { method: 'POST' }), { invalidate: [['instructions'], ['me']] });
  const publish = useAction(() => api(`/instructions/${id}/publish`, { method: 'POST' }), { invalidate: [['instructions']] });

  return (
    <QueryBlock query={q} rows={8}>
      {(i) => (
        <>
          <PageHeader
            back={{ href: '/app/unterweisungen', label: t('title') }}
            title={i.title}
            description={`${t('year')} ${i.year} · ${t('due')} ${fmt.date(i.due_on, locale)}`}
            actions={
              can.staff(me.data?.role) &&
              !i.published_at && (
                <Button onClick={() => publish.mutate()} loading={publish.isPending}>
                  {t('publish')}
                </Button>
              )
            }
          />
          <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
            <Card className="p-6">
              <div className="prose-fp text-[15px] whitespace-pre-line">{i.body}</div>
              {me.data?.driver_id && i.published_at && (
                <div className="mt-6 border-t border-line pt-5">
                  {i.confirmed_at ? (
                    <Alert tone="success">{t('confirmedAt', { date: fmt.dateTime(i.confirmed_at, locale) })}</Alert>
                  ) : (
                    <Button onClick={() => confirm.mutate()} loading={confirm.isPending}>
                      {t('confirm')}
                    </Button>
                  )}
                </div>
              )}
            </Card>
            {i.missing && (
              <Card className="h-fit">
                <CardHeader title={t('missing')} description={t('progress', { done: i.confirmed_count ?? 0, total: (i.confirmed_count ?? 0) + i.missing.length })} />
                {i.missing.length === 0 ? (
                  <p className="p-5 text-sm text-success">{t('allConfirmed')}</p>
                ) : (
                  <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto">
                    {i.missing.map((d) => (
                      <li key={d.id} className="flex justify-between px-5 py-2 text-sm">
                        {d.name} <span className="text-muted">{d.personnel_no}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}
          </div>
        </>
      )}
    </QueryBlock>
  );
}
