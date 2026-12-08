'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Badge, Button, Card, Checkbox, EmptyState, Field, Input, Modal, PageHeader, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { can, useMe } from '@/lib/session';
import type { Instruction } from '@/lib/types';

export default function InstructionsPage() {
  const t = useTranslations('instructions');
  const tc = useTranslations('common');
  const locale = useLocale();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const q = useQuery({ queryKey: ['instructions'], queryFn: () => api<{ data: Instruction[] }>('/instructions').then((r) => r.data) });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', body: '', year: new Date().getFullYear(), due_on: '', publish: true });
  const save = useAction(() => api('/instructions', { method: 'POST', body: f }), { invalidate: [['instructions']], onSuccess: () => setOpen(false) });

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          staff && (
            <Button onClick={() => setOpen(true)}>
              <Plus className="size-4" aria-hidden /> {t('new')}
            </Button>
          )
        }
      />
      <QueryBlock query={q}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title={tc('noResults')} />
            </Card>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {rows.map((i) => {
                const pct = i.drivers ? Math.round(((i.confirmations ?? 0) / i.drivers) * 100) : 0;
                return (
                  <li key={i.id}>
                    <Card className="h-full p-5">
                      <div className="flex items-start justify-between gap-3">
                        <Link href={`/app/unterweisungen/${i.id}`} className="font-semibold text-brand-700 hover:underline">
                          {i.title}
                        </Link>
                        {i.published_at ? <Badge tone="green">{t('published')}</Badge> : <Badge>{t('draft')}</Badge>}
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {t('year')} {i.year} · {t('due')} {fmt.date(i.due_on, locale)}
                      </p>
                      {i.confirmed_by_me !== null && i.confirmed_by_me !== undefined ? (
                        <p className={i.confirmed_by_me ? 'mt-3 text-sm font-medium text-success' : 'mt-3 text-sm font-medium text-warning'}>
                          {i.confirmed_by_me ? '✓' : t('missing')}
                        </p>
                      ) : (
                        i.published_at && (
                          <div className="mt-3">
                            <p className="mb-1 text-xs text-muted">{t('progress', { done: i.confirmations ?? 0, total: i.drivers ?? 0 })}</p>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={i.title}>
                              <div className="h-full bg-brand-500" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryBlock>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('new')}
        wide
        footer={
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!f.title || !f.body || !f.due_on}>
            {tc('save')}
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label={tc('details')} required>
            {(p) => <Input {...p} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={160} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('year')} required>
              {(p) => <Input {...p} type="number" value={f.year} onChange={(e) => setF({ ...f, year: Number(e.target.value) })} />}
            </Field>
            <Field label={t('due')} required>
              {(p) => <Input {...p} type="date" value={f.due_on} onChange={(e) => setF({ ...f, due_on: e.target.value })} />}
            </Field>
          </div>
          <Field label={t('body')} required>
            {(p) => <Textarea {...p} className="min-h-48" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />}
          </Field>
          <Checkbox label={t('publishNow')} checked={f.publish} onChange={(e) => setF({ ...f, publish: e.target.checked })} />
        </div>
      </Modal>
    </>
  );
}
