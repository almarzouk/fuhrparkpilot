'use client';

import { useQuery } from '@tanstack/react-query';
import { FileDown } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { KV, QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Alert, Button, Card, CardHeader, Field, Input, PageHeader, StatusBadge, Textarea, cx } from '@/components/ui';
import { api, apiUrl } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useMe } from '@/lib/session';
import type { Inspection } from '@/lib/types';

type Result = 'ok' | 'defect' | 'severe';

export default function InspectionDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('inspections');
  const tc = useTranslations('common');
  const tr = useTranslations('enums.result');
  const locale = useLocale();
  const me = useMe();
  const q = useQuery({ queryKey: ['inspections', id], queryFn: () => api<{ data: Inspection }>(`/inspections/${id}`).then((r) => r.data) });

  return (
    <QueryBlock query={q} rows={8}>
      {(i) => (
        <>
          <PageHeader
            back={{ href: '/app/pruefungen', label: t('title') }}
            title={
              <span className="flex flex-wrap items-center gap-3">
                {i.vehicle?.plate} · {i.template?.name} <StatusBadge status={i.status} />
              </span>
            }
            description={`${i.vehicle?.name} · ${t('scheduled')} ${fmt.date(i.scheduled_on, locale)} · ${t('inspector')}: ${i.inspector?.name ?? '–'}`}
            actions={
              i.status !== 'scheduled' && (
                <a href={apiUrl(`/inspections/${i.id}/report.pdf`)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium shadow-sm hover:bg-surface">
                  <FileDown className="size-4" aria-hidden /> {t('report')}
                </a>
              )
            }
          />
          {i.status === 'scheduled' ? (
            me.data?.role === 'pruefer' || me.data?.role === 'admin' ? (
              <PerformForm inspection={i} />
            ) : (
              <Card className="p-6">
                <p className="text-sm text-muted">{t('perform')}: {i.inspector?.name}</p>
              </Card>
            )
          ) : (
            <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
              <Card>
                <CardHeader title={t('findings')} />
                <ul className="divide-y divide-line">
                  {i.findings?.map((f, k) => (
                    <li key={k} className="flex items-start justify-between gap-3 px-6 py-2.5 text-sm">
                      <span>
                        {f.label}
                        {f.note && <span className="block text-xs text-muted">{f.note}</span>}
                      </span>
                      <span className={cx('font-medium whitespace-nowrap', f.result === 'ok' ? 'text-success' : f.result === 'severe' ? 'text-danger' : 'text-warning')}>
                        {tr(f.result)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="h-fit p-6">
                <KV
                  items={[
                    [tc('date'), fmt.dateTime(i.performed_at, locale)],
                    ['km', fmt.number(i.odometer_km, locale)],
                    [t('nextDue'), fmt.date(i.next_due_on, locale)],
                    [tc('note'), i.notes ?? '–'],
                  ]}
                />
              </Card>
            </div>
          )}
        </>
      )}
    </QueryBlock>
  );
}

function PerformForm({ inspection }: { inspection: Inspection }) {
  const t = useTranslations('inspections');
  const tc = useTranslations('common');
  const tr = useTranslations('enums.result');
  const items = inspection.template?.items ?? [];
  const [results, setResults] = useState<Record<number, { result: Result; note: string }>>(() => Object.fromEntries(items.map((x) => [x.id, { result: 'ok' as Result, note: '' }])));
  const [km, setKm] = useState(String(inspection.vehicle?.odometer_km ?? ''));
  const [notes, setNotes] = useState('');
  const save = useAction(
    () =>
      api(`/inspections/${inspection.id}/complete`, {
        method: 'POST',
        body: {
          findings: items.map((x) => ({ item_id: x.id, label: x.label, result: results[x.id].result, note: results[x.id].note || null })),
          odometer_km: km ? Number(km) : null,
          notes: notes || null,
        },
      }),
    { success: t('completed'), invalidate: [['inspections'], ['vehicles'], ['deadlines'], ['dashboard']] },
  );
  const severeMissingNote = items.some((x) => results[x.id].result === 'severe' && !results[x.id].note.trim());
  const groups = Array.from(new Set(items.map((x) => x.category)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="space-y-6"
    >
      <Alert tone="info">{t('severeHint')}</Alert>
      {groups.map((g) => (
        <Card key={g}>
          <CardHeader title={g} />
          <ul className="divide-y divide-line">
            {items
              .filter((x) => x.category === g)
              .map((x) => (
                <li key={x.id} className="grid gap-2 px-6 py-3.5 sm:grid-cols-[1fr_auto] sm:items-center">
                  <fieldset>
                    <legend className="text-sm font-medium">{x.label}</legend>
                    {results[x.id].result !== 'ok' && (
                      <Input
                        aria-label={`${tc('note')}: ${x.label}`}
                        className="mt-2 h-8"
                        value={results[x.id].note}
                        required={results[x.id].result === 'severe'}
                        onChange={(e) => setResults({ ...results, [x.id]: { ...results[x.id], note: e.target.value } })}
                        placeholder={tc('note')}
                      />
                    )}
                  </fieldset>
                  <div className="flex gap-1" role="radiogroup" aria-label={x.label}>
                    {(['ok', 'defect', 'severe'] as const).map((r) => (
                      <label
                        key={r}
                        className={cx(
                          'cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium has-focus-visible:outline-2 has-focus-visible:outline-brand-600',
                          results[x.id].result === r
                            ? r === 'ok'
                              ? 'border-green-600 bg-green-50 text-green-800'
                              : r === 'defect'
                                ? 'border-amber-600 bg-amber-50 text-amber-800'
                                : 'border-red-600 bg-red-50 text-red-800'
                            : 'border-line text-muted',
                        )}
                      >
                        <input type="radio" className="sr-only" name={`r-${x.id}`} checked={results[x.id].result === r} onChange={() => setResults({ ...results, [x.id]: { ...results[x.id], result: r } })} />
                        {tr(r)}
                      </label>
                    ))}
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      ))}
      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <Field label="km">{(p) => <Input {...p} type="number" min={0} value={km} onChange={(e) => setKm(e.target.value)} />}</Field>
        <Field label={tc('note')} className="sm:col-span-2">
          {(p) => <Textarea {...p} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />}
        </Field>
        <div>
          <Button type="submit" loading={save.isPending} disabled={severeMissingNote}>
            {t('complete')}
          </Button>
        </div>
      </Card>
    </form>
  );
}
