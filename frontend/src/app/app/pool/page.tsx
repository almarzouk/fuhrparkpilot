'use client';

import { useQuery } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Car, Plate } from '@/components/car';
import { Blockers, QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { berlinLocalToIso, fmt, TZ } from '@/lib/format';
import { useDriverOptions, useLocations } from '@/lib/lookups';
import { can, useMe } from '@/lib/session';
import type { Booking } from '@/lib/types';

interface Avail {
  id: number;
  plate: string;
  name: string;
  vehicle_type: string;
  required_licence_class: string;
  fuel_type: string;
  location: string | null;
  blockers: string[];
  available: boolean;
  bookings: { id: number; starts_at: string; ends_at: string; status: string; driver: string | null }[];
}

const local = (d: DateTime) => d.setZone(TZ).toFormat("yyyy-MM-dd'T'HH:mm");

export default function PoolPage() {
  const t = useTranslations('pool');
  const tc = useTranslations('common');
  const te = useTranslations('enums');
  const locale = useLocale();
  const router = useRouter();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const now = DateTime.now().setZone(TZ).startOf('hour').plus({ hours: 1 });
  const [from, setFrom] = useState(local(now));
  const [to, setTo] = useState(local(now.plus({ hours: 4 })));
  const [locationId, setLocationId] = useState('');
  const locations = useLocations();
  const valid = from && to && from < to;
  const query = { from: valid ? berlinLocalToIso(from) : '', to: valid ? berlinLocalToIso(to) : '', location_id: locationId };
  const q = useQuery({ queryKey: ['pool', query], queryFn: () => api<{ data: Avail[] }>('/pool/availability', { query }).then((r) => r.data), enabled: !!valid });
  const [book, setBook] = useState<Avail | null>(null);
  const [purpose, setPurpose] = useState('');
  const [destination, setDestination] = useState('');
  const [driverId, setDriverId] = useState('');
  const drivers = useDriverOptions(staff && !!book);
  const save = useAction(
    () =>
      api<{ data: Booking }>('/pool/bookings', {
        method: 'POST',
        body: { vehicle_id: book!.id, starts_at: query.from, ends_at: query.to, purpose, destination: destination || null, ...(staff ? { driver_id: Number(driverId) } : {}) },
      }),
    {
      success: t('booked'),
      invalidate: [['pool'], ['bookings'], ['me']],
      onSuccess: (r) => router.push(`/app/buchungen/${r.data.id}`),
    },
  );

  return (
    <>
      <PageHeader title={t('title')} description={t('lead')} />
      <Card className="mb-6 p-4">
        <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => e.preventDefault()}>
          <Field label={t('from')} required>
            {(p) => <Input {...p} type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />}
          </Field>
          <Field label={t('to')} required error={!valid ? tc('required') : undefined}>
            {(p) => <Input {...p} type="datetime-local" value={to} min={from} onChange={(e) => setTo(e.target.value)} />}
          </Field>
          <Field label={tc('location')}>
            {(p) => (
              <Select {...p} value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                <option value="">{tc('all')}</option>
                {locations.data?.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </form>
      </Card>
      {valid && (
        <QueryBlock query={q} rows={6}>
          {(rows) =>
            rows.length === 0 ? (
              <Card>
                <EmptyState title={t('noVehicles')} />
              </Card>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label={t('title')}>
                {rows.map((v) => (
                  <li key={v.id}>
                    <Card className="flex h-full flex-col p-6 pt-0" data-testid={`pool-${v.plate}`}>
                      <div className="asphalt -mx-6 mb-5 flex h-28 items-center gap-6 overflow-hidden px-6">
                        <Car type={v.vehicle_type} color={v.available ? '#2cc0f5' : '#66727e'} className="mx-9 h-38 w-18 shrink-0 rotate-90" />
                        <span className="h-full border-s-4 border-white/70" />
                      </div>
                      <div>
                        <p className="text-xl">
                          <Plate>{v.plate}</Plate>
                        </p>
                        <p className="mt-2 font-bold">{v.name}</p>
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {te(`vehicle_type.${v.vehicle_type}` as 'vehicle_type.pkw')} · {te(`fuel_type.${v.fuel_type}` as 'fuel_type.diesel')} · {tc('location')}: {v.location ?? '–'} ·{' '}
                        {v.required_licence_class}
                      </p>
                      <div className="mt-3 flex-1 space-y-2">
                        {v.blockers.length > 0 && <Blockers reasons={v.blockers} />}
                        {v.bookings.map((b) => (
                          <p key={b.id} className="text-sm">
                            <Badge tone="amber">{t('busy')}</Badge> {fmt.dateTime(b.starts_at, locale)} – {fmt.time(b.ends_at)}
                            {b.driver ? ` · ${b.driver}` : ''}
                          </p>
                        ))}
                        {v.available && <Badge tone="green">{t('free')}</Badge>}
                      </div>
                      <Button className="mt-4" disabled={!v.available} onClick={() => setBook(v)} aria-label={`${t('book')} ${v.plate}`}>
                        {t('book')}
                      </Button>
                    </Card>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryBlock>
      )}
      <Modal
        open={!!book}
        onClose={() => setBook(null)}
        title={t('bookTitle', { vehicle: `${book?.plate ?? ''}` })}
        footer={
          <>
            <Button variant="secondary" onClick={() => setBook(null)}>
              {tc('cancel')}
            </Button>
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!purpose || (staff && !driverId)}>
              {t('book')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm">
            {book?.name} · {valid && `${fmt.dateTime(query.from, locale)} – ${fmt.dateTime(query.to, locale)}`}
          </p>
          {staff && (
            <Field label={t('forDriver')} required>
              {(p) => (
                <Select {...p} value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                  <option value="">–</option>
                  {drivers.data?.data.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.last_name}, {d.first_name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          <Field label={t('purpose')} required>
            {(p) => <Input {...p} value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={255} />}
          </Field>
          <Field label={t('destination')}>{(p) => <Input {...p} value={destination} onChange={(e) => setDestination(e.target.value)} maxLength={255} />}</Field>
        </div>
      </Modal>
    </>
  );
}
