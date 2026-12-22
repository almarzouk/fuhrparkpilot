'use client';

import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Blockers, DueDate, KV, QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, Field, Input, LinkButton, PageHeader, StatusBadge, Table, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt, today } from '@/lib/format';
import { can, useMe } from '@/lib/session';
import type { Driver } from '@/lib/types';

export default function DriverDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('drivers');
  const tc = useTranslations('common');
  const tr = useTranslations('enums.reason');
  const locale = useLocale();
  const me = useMe();
  const role = me.data?.role;
  const [offboard, setOffboard] = useState(false);
  const [anon, setAnon] = useState(false);
  const [leftOn, setLeftOn] = useState(today());
  const q = useQuery({ queryKey: ['drivers', id], queryFn: () => api<{ data: Driver }>(`/drivers/${id}`).then((r) => r.data) });
  const doOffboard = useAction(() => api(`/drivers/${id}/offboard`, { method: 'POST', body: { left_on: leftOn } }), { invalidate: [['drivers']], onSuccess: () => setOffboard(false) });
  const doAnon = useAction(() => api(`/drivers/${id}/anonymize`, { method: 'POST' }), { invalidate: [['drivers']], onSuccess: () => setAnon(false) });

  async function exportData() {
    const data = await api(`/drivers/${id}/data-export`);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `datenauskunft-fahrer-${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <QueryBlock query={q} rows={8}>
      {(d) => {
        const openCheck = d.checks?.find((c) => c.status === 'open');
        return (
          <>
            <PageHeader
              back={{ href: '/app/fahrer', label: t('title') }}
              title={
                <span className="flex flex-wrap items-center gap-3">
                  {d.name} <StatusBadge status={d.status} />
                </span>
              }
              description={`${t('personnelNo')} ${d.personnel_no}${d.location ? ` · ${d.location.name}` : ''}`}
              actions={
                <>
                  {can.licenceData(role) && openCheck && d.status === 'active' && <LinkButton href={`/app/kontrollen/${openCheck.id}`}>{t('nextCheck')}</LinkButton>}
                  {role === 'admin' && (
                    <Button variant="secondary" onClick={exportData}>
                      <Download className="size-4" aria-hidden /> {t('export')}
                    </Button>
                  )}
                  {role === 'admin' && d.status === 'active' && (
                    <Button variant="secondary" onClick={() => setOffboard(true)}>
                      {t('offboard')}
                    </Button>
                  )}
                  {role === 'admin' && d.status === 'left' && (
                    <Button variant="danger" onClick={() => setAnon(true)}>
                      {t('anonymize')}
                    </Button>
                  )}
                </>
              }
            />
            <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
              <div className="space-y-6">
                <Card>
                  <CardHeader title={t('licence')} />
                  <div className="px-6 pt-2 pb-6">
                    {d.licence ? (
                      <>
                        <KV
                          items={[
                            [t('documentType'), d.licence.document_type === 'card' ? t('card') : t('paper')],
                            [t('issuedOn'), fmt.date(d.licence.issued_on, locale)],
                            [t('expiresOn'), fmt.date(d.licence.expires_on, locale)],
                            [t('restrictions'), d.licence.restrictions ?? '–'],
                            [
                              t('classes'),
                              <span key="c" className="flex flex-wrap gap-1.5">
                                {d.licence.classes.map((c) => (
                                  <Badge key={c.class} tone="brand">
                                    {c.class}
                                    {c.valid_until ? ` · ${t('classValidUntil')} ${fmt.date(c.valid_until, locale)}` : ''}
                                  </Badge>
                                ))}
                              </span>,
                            ],
                            ...(d.email !== undefined ? ([[t('email'), d.email ?? '–']] as [string, string][]) : []),
                          ]}
                        />
                        {d.licence.exchange_deadline && d.licence.exchange_status !== 'none' && (
                          <div className="mt-4">
                            <Alert tone={d.licence.exchange_status === 'overdue' ? 'danger' : 'warning'}>{t('exchange', { date: fmt.date(d.licence.exchange_deadline, locale) })}</Alert>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted">{t('noLicenceData')}</p>
                    )}
                  </div>
                </Card>
                {d.checks && (
                  <Card>
                    <CardHeader title={t('history')} />
                    <Table caption={t('history')}>
                      <thead>
                        <tr>
                          <Th>{tc('date')}</Th>
                          <Th>{tc('status')}</Th>
                          <Th>{tc('details')}</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.checks.map((c) => (
                          <tr key={c.id}>
                            <Td className="whitespace-nowrap">
                              {c.status === 'open' ? (
                                <Link href={`/app/kontrollen/${c.id}`} className="text-brand-700 hover:underline">
                                  <DueDate date={c.due_on} overdue={c.overdue} />
                                </Link>
                              ) : (
                                fmt.date(c.performed_at, locale)
                              )}
                            </Td>
                            <Td>
                              <StatusBadge status={c.status === 'open' && c.overdue ? 'overdue' : c.status} />
                            </Td>
                            <Td className="text-muted">
                              {tr.has(c.reason as 'periodic') ? tr(c.reason as 'periodic') : c.reason}
                              {c.performed_by ? ` · ${c.performed_by}` : ''}
                              {c.note ? ` · ${c.note}` : ''}
                            </Td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </Card>
                )}
              </div>
              <div className="space-y-6">
                {d.blockers && (
                  <Card className="p-6">
                    {d.blockers.length > 0 && <h2 className="mb-2 text-base font-semibold">{t('blockers')}</h2>}
                    <Blockers reasons={d.blockers} okText={t('clear')} />
                    {d.check?.next_due_on && (
                      <p className="mt-3 text-sm text-muted">
                        {t('nextCheck')}: <DueDate date={d.check.next_due_on} overdue={d.check.overdue} />
                      </p>
                    )}
                  </Card>
                )}
                <Card>
                  <CardHeader title={t('assignments')} />
                  <ul className="divide-y divide-line">
                    {(d.assignments ?? []).length === 0 && <li className="px-6 py-3.5 text-sm text-muted">–</li>}
                    {d.assignments?.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm">
                        <span>
                          <Link href={`/app/fahrzeuge/${a.vehicle.id}`} className="font-medium text-brand-700 hover:underline">
                            {a.vehicle.plate}
                          </Link>{' '}
                          · {a.vehicle.name}
                          <span className="block text-xs text-muted">
                            {fmt.date(a.starts_on, locale)} – {a.ends_on ? fmt.date(a.ends_on, locale) : '…'}
                          </span>
                        </span>
                        <StatusBadge status={a.status} />
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
            <ConfirmDialog open={offboard} onClose={() => setOffboard(false)} onConfirm={() => doOffboard.mutate()} loading={doOffboard.isPending} title={t('offboard')} confirmLabel={t('offboard')}>
              <p className="mb-4">{t('offboardText')}</p>
              <Field label={t('leftOn')} required>
                {(p) => <Input {...p} type="date" value={leftOn} onChange={(e) => setLeftOn(e.target.value)} />}
              </Field>
            </ConfirmDialog>
            <ConfirmDialog open={anon} onClose={() => setAnon(false)} onConfirm={() => doAnon.mutate()} loading={doAnon.isPending} title={t('anonymize')} confirmLabel={t('anonymize')} danger>
              {t('anonymizeText')}
            </ConfirmDialog>
          </>
        );
      }}
    </QueryBlock>
  );
}
