'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { KV, QueryBlock, Timeline } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Button, Card, CardHeader, Field, Input, Modal, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { can, useMe } from '@/lib/session';
import type { Damage } from '@/lib/types';
import { RepairOrderRow, toCents } from '@/components/repair-order';


export default function DamageDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('damages');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const tRepairs = useTranslations('repairs');
  const locale = useLocale();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const q = useQuery({ queryKey: ['damages', id], queryFn: () => api<{ data: Damage }>(`/damages/${id}`).then((r) => r.data) });
  const [note, setNote] = useState('');
  const move = useAction((status: string) => api(`/damages/${id}/transition`, { method: 'POST', body: { status, note: note || null } }), {
    invalidate: [['damages'], ['vehicles'], ['dashboard']],
    onSuccess: () => setNote(''),
  });
  const [orderOpen, setOrderOpen] = useState(false);

  return (
    <QueryBlock query={q} rows={8}>
      {(d) => (
        <>
          <PageHeader
            back={{ href: '/app/schaeden', label: t('title') }}
            title={
              <span className="flex flex-wrap items-center gap-3">
                {d.vehicle?.plate} · {fmt.date(d.occurred_at, locale)} <StatusBadge status={d.severity} /> <StatusBadge status={d.status} />
              </span>
            }
            description={d.vehicle?.name}
            actions={
              staff &&
              d.status !== 'closed' &&
              d.status !== 'repaired' && (
                <Button onClick={() => setOrderOpen(true)} variant="secondary">
                  {t('repairOrder')}
                </Button>
              )
            }
          />
          <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <div className="space-y-6">
              <Card className="p-6">
                <p className="mb-4 text-sm whitespace-pre-line">{d.description}</p>
                <KV
                  items={[
                    [t('occurredAt'), fmt.dateTime(d.occurred_at, locale)],
                    [t('place'), d.location_text ?? '–'],
                    [tc('driver'), d.driver?.name ?? '–'],
                    [t('thirdParty'), d.third_party ? tc('yes') : tc('no')],
                    [t('insuranceRef'), d.insurance_ref ?? '–'],
                    [t('cost'), fmt.cents(d.cost_cents, locale)],
                    [tc('vehicle'), <Link key="v" href={`/app/fahrzeuge/${d.vehicle?.id}`} className="text-brand-700 hover:underline">{d.vehicle?.plate}</Link>],
                  ]}
                />
              </Card>
              {d.photos && d.photos.length > 0 && (
                <Card className="p-6">
                  <h2 className="mb-3 text-base font-semibold">{t('photos')}</h2>
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {d.photos.map((p, i) => (
                      <li key={p.id}>
                        <a href={p.url} target="_blank" rel="noopener">
                          {/* Private, signed, short-lived URL: next/image would cache it publicly. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.url} alt={`${t('photos')} ${i + 1}`} className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              {d.repair_orders && d.repair_orders.length > 0 && (
                <Card>
                  <CardHeader title={tRepairs('title')} />
                  <ul className="divide-y divide-line">
                    {d.repair_orders.map((o) => (
                      <RepairOrderRow key={o.id} order={o} />
                    ))}
                  </ul>
                </Card>
              )}
            </div>
            <div className="space-y-6">
              {staff && d.allowed_transitions.length > 0 && (
                <Card className="p-6">
                  <h2 className="mb-3 text-base font-semibold">{t('moveTo')}</h2>
                  <Field label={tc('note')} className="mb-3">
                    {(p) => <Input {...p} value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />}
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    {d.allowed_transitions.map((s) => (
                      <Button key={s} size="sm" variant={s === 'closed' ? 'secondary' : 'primary'} onClick={() => move.mutate(s)} loading={move.isPending && move.variables === s}>
                        {ts(s as 'closed')}
                      </Button>
                    ))}
                  </div>
                </Card>
              )}
              {d.events && (
                <Card>
                  <CardHeader title={t('history')} />
                  <div className="px-6 pt-2 pb-6">
                    <Timeline
                      events={d.events.map((e, i) => ({
                        key: i,
                        label: e.to ? ts(e.to as 'reported') : e.type,
                        at: e.at,
                        actor: e.actor,
                        note: e.note,
                      }))}
                    />
                  </div>
                </Card>
              )}
            </div>
          </div>
          {staff && <RepairOrderModal open={orderOpen} onClose={() => setOrderOpen(false)} damage={d} />}
        </>
      )}
    </QueryBlock>
  );
}

function RepairOrderModal({ open, onClose, damage }: { open: boolean; onClose: () => void; damage: Damage }) {
  const t = useTranslations('damages');
  const tc = useTranslations('common');
  const [workshop, setWorkshop] = useState('');
  const [description, setDescription] = useState(damage.description);
  const [assignee, setAssignee] = useState('');
  const [estimate, setEstimate] = useState('');
  const inspectors = useQuery({ queryKey: ['inspectors'], queryFn: () => api<{ data: { id: number; name: string }[] }>('/inspectors').then((r) => r.data), enabled: open });
  const save = useAction(
    () =>
      api(`/damages/${damage.id}/repair-orders`, {
        method: 'POST',
        body: { workshop_name: workshop, description, assigned_to: assignee ? Number(assignee) : null, estimated_cost_cents: toCents(estimate) },
      }),
    { invalidate: [['damages'], ['repair-orders'], ['vehicles']], onSuccess: onClose },
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('repairOrder')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tc('cancel')}
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!workshop || !description}>
            {tc('create')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t('workshop')} required>
          {(p) => <Input {...p} value={workshop} onChange={(e) => setWorkshop(e.target.value)} maxLength={120} />}
        </Field>
        <Field label={t('description')} required>
          {(p) => <Textarea {...p} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />}
        </Field>
        <Field label={t('assignee')}>
          {(p) => (
            <Select {...p} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">–</option>
              {inspectors.data?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('estimate')}>{(p) => <Input {...p} inputMode="decimal" value={estimate} onChange={(e) => setEstimate(e.target.value)} />}</Field>
      </div>
    </Modal>
  );
}
