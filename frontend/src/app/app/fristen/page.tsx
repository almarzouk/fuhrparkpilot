'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { DueDate, ListCard } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Button, Checkbox, Field, Input, Modal, PageHeader, Select, StatusBadge, Td, Th } from '@/components/ui';
import { api, apiUrl } from '@/lib/api';
import { can, useMe } from '@/lib/session';
import type { Deadline, Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

const TYPES = ['hu', 'uvv', 'service', 'tyres', 'leasing_end', 'insurance'] as const;

function DeadlineList() {
  const t = useTranslations('deadlines');
  const tc = useTranslations('common');
  const te = useTranslations('enums.deadline');
  const tv = useTranslations('vehicles');
  const ts = useTranslations('status');
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const p = useParamsState<'type' | 'overdue' | 'status'>();
  const query = { type: p.get('type'), overdue: p.get('overdue') ? 1 : undefined, status: p.get('status') || 'open', page: p.page };
  const q = useQuery({ queryKey: ['deadlines', query], queryFn: () => api<Page<Deadline>>('/deadlines', { query }) });
  const [done, setDone] = useState<Deadline | null>(null);
  const [next, setNext] = useState('');
  const [note, setNote] = useState('');
  const complete = useAction(() => api(`/deadlines/${done!.id}/complete`, { method: 'POST', body: { next_due_on: next || null, note: note || null } }), {
    invalidate: [['deadlines'], ['vehicles'], ['dashboard']],
    onSuccess: () => {
      setDone(null);
      setNext('');
      setNote('');
    },
  });

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          <a href={apiUrl('/deadlines.ics')} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium shadow-sm hover:bg-surface">
            <CalendarDays className="size-4" aria-hidden /> {t('ics')}
          </a>
        }
      />
      <ListCard
        query={q}
        caption={t('title')}
        page={p.page}
        onPage={(page) => p.set({ page })}
        filters={
          <>
            <Select value={p.get('type')} onChange={(e) => p.set({ type: e.target.value })} aria-label={t('type')} className="w-auto">
              <option value="">{t('type')}: {tc('all')}</option>
              {TYPES.map((x) => (
                <option key={x} value={x}>
                  {te(x)}
                </option>
              ))}
            </Select>
            <Select value={p.get('status') || 'open'} onChange={(e) => p.set({ status: e.target.value })} aria-label={tc('status')} className="w-auto">
              <option value="open">{ts('open')}</option>
              <option value="done">{ts('done')}</option>
              <option value="all">{tc('all')}</option>
            </Select>
            <Checkbox label={t('overdueOnly')} checked={!!p.get('overdue')} onChange={(e) => p.set({ overdue: e.target.checked ? '1' : null })} />
          </>
        }
        head={
          <>
            <Th>{tc('vehicle')}</Th>
            <Th>{t('type')}</Th>
            <Th>{t('due')}</Th>
            <Th>{tc('status')}</Th>
            {staff && <Th className="text-right">{tc('actions')}</Th>}
          </>
        }
        row={(d) => (
          <tr key={d.id} className="hover:bg-surface">
            <Td>
              <Link href={`/app/fahrzeuge/${d.vehicle?.id}`} className="font-semibold text-brand-700 hover:underline">
                {d.vehicle?.plate}
              </Link>
              <span className="block text-xs text-muted">{d.vehicle?.name}</span>
            </Td>
            <Td>{te(d.type as 'hu')}</Td>
            <Td className="whitespace-nowrap">
              <DueDate date={d.due_on} overdue={d.status === 'open' && d.overdue} soonDays={30} />
            </Td>
            <Td>
              <StatusBadge status={d.status === 'open' && d.overdue ? 'overdue' : d.status} />
            </Td>
            {staff && (
              <Td className="text-right">
                {d.status === 'open' && (
                  <Button size="sm" variant="secondary" onClick={() => setDone(d)}>
                    {tv('markDone')}
                  </Button>
                )}
              </Td>
            )}
          </tr>
        )}
      />
      <Modal
        open={!!done}
        onClose={() => setDone(null)}
        title={`${t('completeTitle')}: ${done?.vehicle?.plate ?? ''} · ${done ? te(done.type as 'hu') : ''}`}
        footer={
          <Button onClick={() => complete.mutate()} loading={complete.isPending}>
            {tv('markDone')}
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label={tv('nextDue')}>{(f) => <Input {...f} type="date" value={next} onChange={(e) => setNext(e.target.value)} />}</Field>
          <Field label={tc('note')}>{(f) => <Input {...f} value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />}</Field>
        </div>
      </Modal>
    </>
  );
}

export default function DeadlinesPage() {
  return (
    <Suspense>
      <DeadlineList />
    </Suspense>
  );
}
