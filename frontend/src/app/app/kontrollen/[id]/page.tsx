'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { DueDate, KV, QueryBlock, Timeline } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Alert, Button, Card, CardHeader, Checkbox, Field, Input, PageHeader, StatusBadge, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { LICENCE_CLASSES } from '@/lib/lookups';
import type { LicenceCheck } from '@/lib/types';

export default function CheckDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('checks');
  const td = useTranslations('drivers');
  const locale = useLocale();
  const q = useQuery({ queryKey: ['licence-checks', id], queryFn: () => api<{ data: LicenceCheck }>(`/licence-checks/${id}`).then((r) => r.data) });

  return (
    <QueryBlock query={q} rows={8}>
      {(c) => (
        <>
          <PageHeader
            back={{ href: '/app/kontrollen', label: t('title') }}
            title={
              <span className="flex flex-wrap items-center gap-3">
                {t('performTitle', { name: c.driver?.name ?? '' })} <StatusBadge status={c.status === 'open' && c.overdue ? 'overdue' : c.status} />
              </span>
            }
            description={
              <>
                {t('due')}: <DueDate date={c.due_on} overdue={c.overdue} /> ·{' '}
                <Link href={`/app/fahrer/${c.driver?.id}`}>
                  {td('personnelNo')} {c.driver?.personnel_no}
                </Link>
              </>
            }
          />
          <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            {c.status === 'open' ? (
              <PerformForm check={c} />
            ) : (
              <Card className="p-6">
                <KV
                  items={[
                    [t('performedAt'), fmt.dateTime(c.performed_at, locale)],
                    [t('performedBy'), c.performed_by ?? '–'],
                    [t('originalSeen'), c.original_seen ? '✓' : '✗'],
                    [t('classesSeen'), c.classes_seen?.join(', ') ?? '–'],
                    [t('expiresSeen'), fmt.date(c.expires_on_seen, locale)],
                    [t('restrictionsSeen'), c.restrictions_seen ?? '–'],
                    [t('result'), <StatusBadge key="r" status={c.status} />],
                    ['', c.note ?? ''],
                  ]}
                />
              </Card>
            )}
            <div className="space-y-6">
              {c.licence_on_file && (
                <Card>
                  <CardHeader title={t('onFile')} />
                  <div className="px-6 pt-2 pb-6">
                    <KV
                      items={[
                        [td('documentType'), c.licence_on_file.document_type === 'card' ? td('card') : td('paper')],
                        [td('issuedOn'), fmt.date(c.licence_on_file.issued_on, locale)],
                        [td('expiresOn'), fmt.date(c.licence_on_file.expires_on, locale)],
                        [td('classes'), c.licence_on_file.classes.join(', ')],
                      ]}
                    />
                  </div>
                </Card>
              )}
              {c.events && c.events.length > 0 && (
                <Card>
                  <CardHeader title={t('timeline')} />
                  <div className="px-6 pt-2 pb-6">
                    <Timeline events={c.events.map((e, i) => ({ key: i, label: t.has(`events.${e.type}` as 'events.created') ? t(`events.${e.type}` as 'events.created') : e.type, at: e.at, actor: e.actor }))} />
                  </div>
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </QueryBlock>
  );
}

function PerformForm({ check }: { check: LicenceCheck }) {
  const t = useTranslations('checks');
  const tc = useTranslations('common');
  const onFile = check.licence_on_file;
  const [original, setOriginal] = useState(false);
  const [classes, setClasses] = useState<string[]>(onFile?.classes ?? []);
  const [expires, setExpires] = useState(onFile?.expires_on ?? '');
  const [restrictions, setRestrictions] = useState(onFile?.restrictions ?? '');
  const [result, setResult] = useState<'passed' | 'failed'>('passed');
  const [note, setNote] = useState('');
  const save = useAction(
    () =>
      api(`/licence-checks/${check.id}/complete`, {
        method: 'POST',
        body: { original_seen: original, result, classes_seen: classes, expires_on_seen: expires || null, restrictions_seen: restrictions || null, note: note || null },
      }),
    { success: t('done'), invalidate: [['licence-checks'], ['drivers'], ['dashboard'], ['vehicles']] },
  );

  if (check.self_check) {
    return (
      <Card className="h-fit p-6">
        <Alert tone="warning">{t('selfCheck')}</Alert>
      </Card>
    );
  }

  return (
    <Card className="h-fit">
      <CardHeader title={t('perform')} />
      <form
        className="space-y-5 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="rounded-lg border border-line bg-surface p-4">
          <Checkbox label={t('originalSeen')} description={t('originalHint')} checked={original} onChange={(e) => setOriginal(e.target.checked)} required />
        </div>
        <div role="group" aria-label={t('classesSeen')}>
          <p className="mb-2 text-sm font-medium">{t('classesSeen')}</p>
          <div className="flex flex-wrap gap-4">
            {LICENCE_CLASSES.map((c) => (
              <Checkbox key={c} label={c} checked={classes.includes(c)} onChange={(e) => setClasses(e.target.checked ? [...classes, c] : classes.filter((x) => x !== c))} />
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('expiresSeen')}>{(p) => <Input {...p} type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />}</Field>
          <Field label={t('restrictionsSeen')}>{(p) => <Input {...p} value={restrictions} onChange={(e) => setRestrictions(e.target.value)} />}</Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('result')}</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            {(['passed', 'failed'] as const).map((r) => (
              <label key={r} className="flex items-center gap-2">
                <input type="radio" name="result" value={r} checked={result === r} onChange={() => setResult(r)} className="accent-brand-600" />
                {r === 'passed' ? t('resultPassed') : t('resultFailed')}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t('reasonRequired')} required={result === 'failed'}>
          {(p) => <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />}
        </Field>
        <Button type="submit" loading={save.isPending} disabled={!classes.length || (result === 'passed' && !original) || (result === 'failed' && !note)}>
          {tc('save')}
        </Button>
      </form>
    </Card>
  );
}
