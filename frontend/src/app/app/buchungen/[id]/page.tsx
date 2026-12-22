'use client';

import { useQuery } from '@tanstack/react-query';
import { FileDown } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { KV, QueryBlock, Timeline } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Button, Card, CardHeader, Checkbox, Field, Input, PageHeader, Select, StatusBadge } from '@/components/ui';
import { api, apiUrl } from '@/lib/api';
import { fmt } from '@/lib/format';
import { can, useMe } from '@/lib/session';
import type { Booking } from '@/lib/types';

export default function BookingDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('pool');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const locale = useLocale();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const q = useQuery({ queryKey: ['bookings', id], queryFn: () => api<{ data: Booking }>(`/pool/bookings/${id}`).then((r) => r.data) });
  const inv = [['bookings'], ['pool'], ['vehicles'], ['me']];
  const cancel = useAction(() => api(`/pool/bookings/${id}/cancel`, { method: 'POST' }), { invalidate: inv });
  const approve = useAction((ok: boolean) => api(`/pool/bookings/${id}/approve`, { method: 'POST', body: { approve: ok } }), { invalidate: inv });

  return (
    <QueryBlock query={q} rows={6}>
      {(b) => (
        <>
          <PageHeader
            back={{ href: '/app/buchungen', label: t('bookingsTitle') }}
            title={
              <span className="flex flex-wrap items-center gap-3">
                {b.vehicle?.plate} <StatusBadge status={b.status} />
              </span>
            }
            description={`${b.vehicle?.name} · ${fmt.dateTime(b.starts_at, locale)} – ${fmt.dateTime(b.ends_at, locale)}`}
            actions={
              <>
                {staff && b.status === 'requested' && (
                  <>
                    <Button onClick={() => approve.mutate(true)} loading={approve.isPending}>
                      {t('approve')}
                    </Button>
                    <Button variant="secondary" onClick={() => approve.mutate(false)}>
                      {t('reject')}
                    </Button>
                  </>
                )}
                {(b.status === 'requested' || b.status === 'confirmed') && (
                  <Button variant="secondary" onClick={() => cancel.mutate()} loading={cancel.isPending}>
                    {t('cancel')}
                  </Button>
                )}
                {b.protocols && b.protocols.length > 0 && (
                  <a href={apiUrl(`/pool/bookings/${b.id}/protocol.pdf`)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium shadow-sm hover:bg-surface">
                    <FileDown className="size-4" aria-hidden /> {t('protocol')} (PDF)
                  </a>
                )}
              </>
            }
          />
          <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
            <div className="space-y-6">
              <Card className="p-6">
                <KV
                  items={[
                    [tc('driver'), b.driver?.name],
                    [t('purpose'), b.purpose],
                    [t('destination'), b.destination ?? '–'],
                    [tc('vehicle'), <Link key="v" href={`/app/fahrzeuge/${b.vehicle?.id}`} className="text-brand-700 hover:underline">{`${b.vehicle?.plate} · ${b.vehicle?.name}`}</Link>],
                    ['km', b.start_km != null ? `${fmt.number(b.start_km, locale)} → ${b.end_km != null ? fmt.number(b.end_km, locale) : '…'}` : '–'],
                    [t('drivenKm'), b.driven_km != null ? `${fmt.number(b.driven_km, locale)} km` : '–'],
                  ]}
                />
              </Card>
              {b.status === 'confirmed' && <Handover booking={b} kind="pickup" />}
              {b.status === 'picked_up' && <Handover booking={b} kind="return" />}
              {b.protocols?.map((p) => (
                <Card key={p.type} className="p-6">
                  <h2 className="mb-3 text-base font-semibold">
                    {t('protocol')}: {p.type === 'pickup' ? t('pickup') : t('return')}
                  </h2>
                  <KV
                    items={[
                      [tc('date'), fmt.dateTime(p.recorded_at, locale)],
                      ['km', fmt.number(p.km, locale)],
                      [t('fuel'), `${p.fuel_level}/8`],
                      [t('clean'), p.clean ? tc('yes') : tc('no')],
                      [t('damageNoted'), p.damage_noted ? tc('yes') : tc('no')],
                      [tc('note'), p.notes ?? '–'],
                    ]}
                  />
                </Card>
              ))}
            </div>
            {b.events && b.events.length > 0 && (
              <Card className="h-fit">
                <CardHeader title={tc('details')} />
                <div className="px-6 pt-2 pb-6">
                  <Timeline events={b.events.map((e, i) => ({ key: i, label: ts.has(e.type as 'requested') ? ts(e.type as 'requested') : e.type, at: e.at, actor: e.actor }))} />
                </div>
              </Card>
            )}
          </div>
        </>
      )}
    </QueryBlock>
  );
}

function Handover({ booking, kind }: { booking: Booking; kind: 'pickup' | 'return' }) {
  const t = useTranslations('pool');
  const tc = useTranslations('common');
  const [km, setKm] = useState(String(booking.vehicle?.odometer_km ?? ''));
  const [fuel, setFuel] = useState('8');
  const [clean, setClean] = useState(true);
  const [damage, setDamage] = useState(false);
  const [notes, setNotes] = useState('');
  const save = useAction(
    () => api(`/pool/bookings/${booking.id}/${kind}`, { method: 'POST', body: { km: Number(km), fuel_level: Number(fuel), clean, damage_noted: damage, notes: notes || null } }),
    { success: kind === 'pickup' ? t('pickupDone') : t('returnDone'), invalidate: [['bookings'], ['pool'], ['vehicles'], ['me']] },
  );
  return (
    <Card>
      <CardHeader title={kind === 'pickup' ? t('pickup') : t('return')} description={t('protocol')} />
      <form
        className="grid gap-4 p-6 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="km" required>
          {(p) => <Input {...p} type="number" inputMode="numeric" min={0} value={km} onChange={(e) => setKm(e.target.value)} />}
        </Field>
        <Field label={t('fuel')} required>
          {(p) => (
            <Select {...p} value={fuel} onChange={(e) => setFuel(e.target.value)}>
              {Array.from({ length: 9 }, (_, i) => (
                <option key={i} value={i}>
                  {i}/8
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Checkbox label={t('clean')} checked={clean} onChange={(e) => setClean(e.target.checked)} />
        <Checkbox label={t('damageNoted')} checked={damage} onChange={(e) => setDamage(e.target.checked)} />
        <Field label={tc('note')} className="sm:col-span-2">
          {(p) => <Input {...p} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={255} />}
        </Field>
        <div>
          <Button type="submit" loading={save.isPending} disabled={!km}>
            {kind === 'pickup' ? t('pickup') : t('return')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
