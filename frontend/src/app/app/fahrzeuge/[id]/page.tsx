'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Download, FileText, Plus } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Car, Plate } from '@/components/car';
import { Blockers, DueDate, KV, QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  StatusBadge,
  Table,
  Tabs,
  Td,
  Th,
} from '@/components/ui';
import { api, upload } from '@/lib/api';
import { fmt, today } from '@/lib/format';
import { useDriverOptions } from '@/lib/lookups';
import { can, useMe } from '@/lib/session';
import type { Damage, Deadline, Page, Vehicle } from '@/lib/types';

type Tab = 'overview' | 'deadlines' | 'odometer' | 'costs' | 'damages' | 'tyres';

export default function VehicleDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const te = useTranslations('enums');
  const me = useMe();
  const role = me.data?.role;
  const [tab, setTab] = useState<Tab>('overview');
  const q = useQuery({ queryKey: ['vehicles', id], queryFn: () => api<{ data: Vehicle }>(`/vehicles/${id}`).then((r) => r.data) });

  const tabs: { value: Tab; label: string }[] = [
    { value: 'overview', label: t('tabs.overview') },
    { value: 'deadlines', label: t('tabs.deadlines') },
    { value: 'odometer', label: t('tabs.odometer') },
    ...(can.office(role) ? [{ value: 'costs' as Tab, label: t('tabs.costs') }] : []),
    ...(role !== 'fahrer' ? [{ value: 'damages' as Tab, label: t('tabs.damages') }] : []),
    { value: 'tyres', label: t('tabs.tyres') },
  ];

  return (
    <QueryBlock query={q} rows={8}>
      {(v) => (
        <>
          <div className="on-asphalt asphalt relative mb-7 overflow-hidden rounded-[1.75rem] p-6 text-white sm:p-8">
            <div className="relative z-10 max-w-xl">
              <Link href="/app/fahrzeuge" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-chalk hover:text-white">
                <ArrowLeft className="-mt-0.5 size-4" aria-hidden /> {t('title')}
              </Link>
              <h1 className="mt-5 text-3xl sm:text-5xl">
                <Plate>{v.plate}</Plate>
              </h1>
              <p className="mt-4 text-xl font-bold">
                {v.make} {v.model}
              </p>
              <p className="mt-1 mb-4 text-chalk">
                {te(`vehicle_type.${v.vehicle_type}`)} · {te(`fuel_type.${v.fuel_type}` as 'fuel_type.diesel')}
              </p>
              <span className="flex flex-wrap gap-2">
                <StatusBadge status={v.status} /> <StatusBadge status={v.usage_type} />
              </span>
            </div>
            <div className="absolute inset-y-0 right-0 hidden w-[26rem] place-items-center border-s-4 border-white/70 lg:grid" aria-hidden>
              <Car type={v.vehicle_type} color={v.status === 'workshop' ? '#ff9a1f' : v.usage_type === 'pool' ? '#2cc0f5' : '#eef2f4'} className="hero-car h-88 w-42" />
            </div>
          </div>
          <div className="mb-5 overflow-x-auto">
            <Tabs value={tab} onChange={setTab} items={tabs} label={tc('details')} />
          </div>
          {tab === 'overview' && <Overview v={v} />}
          {tab === 'deadlines' && <Deadlines id={v.id} />}
          {tab === 'odometer' && <Odometer v={v} />}
          {tab === 'costs' && <Costs id={v.id} />}
          {tab === 'damages' && <Damages id={v.id} />}
          {tab === 'tyres' && <TyresDocs id={v.id} />}
        </>
      )}
    </QueryBlock>
  );
}

function Overview({ v }: { v: Vehicle }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const locale = useLocale();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const lf = v.leasing?.forecast;
  return (
    <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
      <div className="space-y-6">
        <Card className="p-6">
          <KV
            items={[
              [t('odometer'), `${fmt.number(v.odometer_km, locale)} km`],
              [t('class'), v.required_licence_class],
              [t('firstRegistration'), fmt.date(v.first_registration, locale)],
              [tc('location'), v.location?.name],
              [t('costCenter'), v.cost_center ? `${v.cost_center.code} · ${v.cost_center.name}` : '–'],
              ...(v.vin ? ([[t('vin'), <span key="vin" className="font-mono">{v.vin}</span>]] as [string, React.ReactNode][]) : []),
            ]}
          />
          {v.notes && <p className="mt-4 border-t border-line pt-4 text-sm whitespace-pre-line">{v.notes}</p>}
        </Card>
        {v.leasing && lf && (
          <Card>
            <CardHeader title={t('leasing')} description={`${v.leasing.lessor} · ${v.leasing.contract_no}`} />
            <div className="space-y-3 p-6 text-sm">
              <KV
                items={[
                  [tc('date'), `${fmt.date(v.leasing.start_date, locale)} – ${fmt.date(v.leasing.end_date, locale)}`],
                  [t('monthlyRate'), fmt.cents(v.leasing.monthly_rate_cents, locale)],
                ]}
              />
              <div>
                <p className="mb-1.5">{t('leasingForecast', { forecast: fmt.number(lf.forecast_km, locale), included: fmt.number(lf.included_km, locale) })}</p>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="presentation">
                  <div className={lf.over_km > 0 ? 'h-full bg-danger' : 'h-full bg-brand-500'} style={{ width: `${Math.min(100, (lf.forecast_km / Math.max(1, lf.included_km)) * 100)}%` }} />
                </div>
                <p className={lf.over_km > 0 ? 'mt-1.5 font-medium text-danger' : 'mt-1.5 text-success'}>
                  {lf.over_km > 0 ? t('overKm', { km: fmt.number(lf.over_km, locale), cost: fmt.cents(lf.extra_cost_cents, locale) }) : t('withinLimit')}
                </p>
              </div>
            </div>
          </Card>
        )}
      </div>
      <div className="space-y-6">
        <Card className="p-6">
          {!!v.blockers?.length && <h2 className="mb-2 text-base font-semibold">{t('blocked')}</h2>}
          <Blockers reasons={v.blockers} okText={t('available')} />
        </Card>
        {v.usage_type === 'assigned' && <Assignment v={v} staff={staff} />}
      </div>
    </div>
  );
}

function Assignment({ v, staff }: { v: Vehicle; staff: boolean }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [driverId, setDriverId] = useState('');
  const [startsOn, setStartsOn] = useState(today());
  const list = useQuery({
    queryKey: ['vehicles', String(v.id), 'assignments'],
    queryFn: () => api<{ data: { id: number; status: string; starts_on: string; ends_on: string | null; driver: { id: number; name: string } }[] }>(`/vehicles/${v.id}/assignments`).then((r) => r.data),
  });
  const drivers = useDriverOptions(staff && open);
  const assign = useAction(() => api<{ data: { status: string } }>(`/vehicles/${v.id}/assignments`, { method: 'POST', body: { driver_id: Number(driverId), starts_on: startsOn } }), {
    invalidate: [['vehicles']],
    onSuccess: (r) => {
      setOpen(false);
      void r;
    },
  });
  const end = useAction((aid: number) => api(`/assignments/${aid}/end`, { method: 'POST', body: { ends_on: today() } }), { invalidate: [['vehicles']] });
  const current = list.data?.find((a) => a.status === 'active' || a.status === 'pending_check');

  return (
    <Card>
      <CardHeader
        title={t('tabs.assignment')}
        action={
          staff &&
          !current && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="size-4" aria-hidden /> {t('assign')}
            </Button>
          )
        }
      />
      <div className="px-6 pt-2 pb-6">
        <QueryBlock query={list} rows={2}>
          {(rows) =>
            rows.length === 0 ? (
              <p className="text-sm text-muted">–</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {rows.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <Link href={`/app/fahrer/${a.driver.id}`} className="font-medium text-brand-700 hover:underline">
                        {a.driver.name}
                      </Link>
                      <span className="block text-xs text-muted">
                        {fmt.date(a.starts_on, locale)} – {a.ends_on ? fmt.date(a.ends_on, locale) : '…'}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusBadge status={a.status} />
                      {staff && (a.status === 'active' || a.status === 'pending_check') && (
                        <Button size="sm" variant="secondary" onClick={() => end.mutate(a.id)} loading={end.isPending}>
                          {t('endAssignment')}
                        </Button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryBlock>
        {current?.status === 'pending_check' && (
          <div className="mt-4">
            <Alert tone="warning">{t('assignPending')}</Alert>
          </div>
        )}
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('assign')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button onClick={() => assign.mutate()} loading={assign.isPending} disabled={!driverId}>
              {t('assign')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">{t('assignHint')}</p>
          <Field label={tc('driver')} required>
            {(p) => (
              <Select {...p} value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                <option value="">–</option>
                {drivers.data?.data.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.last_name}, {d.first_name} ({d.personnel_no})
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t('startsOn')} required>
            {(p) => <Input {...p} type="date" min={today()} value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />}
          </Field>
        </div>
      </Modal>
    </Card>
  );
}

function Deadlines({ id }: { id: number }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const te = useTranslations('enums.deadline');
  const locale = useLocale();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ type: 'service', due_on: '', note: '' });
  const q = useQuery({ queryKey: ['vehicles', String(id), 'deadlines'], queryFn: () => api<{ data: Deadline[] }>(`/vehicles/${id}/deadlines`).then((r) => r.data) });
  const add = useAction(() => api(`/vehicles/${id}/deadlines`, { method: 'POST', body: { ...form, note: form.note || null } }), {
    invalidate: [['vehicles']],
    onSuccess: () => setOpen(false),
  });
  return (
    <Card>
      <CardHeader
        title={t('tabs.deadlines')}
        action={
          staff && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="size-4" aria-hidden /> {t('addDeadline')}
            </Button>
          )
        }
      />
      <QueryBlock query={q}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState title={tc('noResults')} />
          ) : (
            <Table caption={t('tabs.deadlines')}>
              <thead>
                <tr>
                  <Th>{tc('date')}</Th>
                  <Th>{tc('status')}</Th>
                  <Th>{tc('note')}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <Td>
                      <span className="font-medium">{te(d.type as 'hu')}</span>
                      <span className="block">{d.status === 'open' ? <DueDate date={d.due_on} overdue={d.overdue} /> : fmt.date(d.due_on, locale)}</span>
                    </Td>
                    <Td>
                      <StatusBadge status={d.status === 'open' && d.overdue ? 'overdue' : d.status} />
                      {d.done_at && <span className="block text-xs text-muted">{fmt.date(d.done_at, locale)}</span>}
                    </Td>
                    <Td className="text-muted">{d.note ?? '–'}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        }
      </QueryBlock>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('addDeadline')}
        footer={
          <Button onClick={() => add.mutate()} loading={add.isPending} disabled={!form.due_on}>
            {tc('save')}
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label={tc('status')} required>
            {(p) => (
              <Select {...p} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {['hu', 'uvv', 'service', 'tyres', 'leasing_end', 'insurance'].map((x) => (
                  <option key={x} value={x}>
                    {te(x as 'hu')}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={tc('date')} required>
            {(p) => <Input {...p} type="date" value={form.due_on} onChange={(e) => setForm({ ...form, due_on: e.target.value })} />}
          </Field>
          <Field label={tc('note')}>{(p) => <Input {...p} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />}</Field>
        </div>
      </Modal>
    </Card>
  );
}

function Odometer({ v }: { v: Vehicle }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const tsrc = useTranslations('enums.source');
  const locale = useLocale();
  const me = useMe();
  const [km, setKm] = useState('');
  const [correction, setCorrection] = useState(false);
  const [note, setNote] = useState('');
  const q = useQuery({
    queryKey: ['vehicles', String(v.id), 'odometer'],
    queryFn: () => api<{ data: { id: number; km: number; read_at: string; source: string; note: string | null; by: string | null }[] }>(`/vehicles/${v.id}/odometer`).then((r) => r.data),
  });
  const save = useAction(() => api(`/vehicles/${v.id}/odometer`, { method: 'POST', body: { km: Number(km), correction, note: note || null } }), {
    invalidate: [['vehicles']],
    onSuccess: () => {
      setKm('');
      setNote('');
      setCorrection(false);
    },
  });
  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader title={t('tabs.odometer')} />
        <QueryBlock query={q}>
          {(rows) => (
            <Table caption={t('tabs.odometer')}>
              <thead>
                <tr>
                  <Th>{tc('date')}</Th>
                  <Th className="text-right">km</Th>
                  <Th>{tc('details')}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <Td className="whitespace-nowrap">{fmt.dateTime(r.read_at, locale)}</Td>
                    <Td className="tabular text-right">{fmt.number(r.km, locale)}</Td>
                    <Td>
                      {tsrc.has(r.source as 'manual') ? tsrc(r.source as 'manual') : r.source}
                      {r.by && <span className="text-muted"> · {r.by}</span>}
                      {r.note && <span className="block text-xs text-muted">{r.note}</span>}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </QueryBlock>
      </Card>
      <Card className="h-fit p-6">
        <h2 className="mb-3 text-base font-semibold">{t('recordKm')}</h2>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <Field label="km" hint={`${t('odometer')}: ${fmt.number(v.odometer_km, locale)} km`} required>
            {(p) => <Input {...p} type="number" min={0} inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} />}
          </Field>
          {me.data?.role === 'admin' && <Checkbox label={t('correction')} checked={correction} onChange={(e) => setCorrection(e.target.checked)} />}
          <Field label={tc('note')}>{(p) => <Input {...p} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
          <Button type="submit" loading={save.isPending} disabled={!km}>
            {tc('save')}
          </Button>
        </form>
      </Card>
    </div>
  );
}

function Costs({ id }: { id: number }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const tcat = useTranslations('enums.cost');
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['vehicles', String(id), 'costs'],
    queryFn: () =>
      api<{
        data: {
          from: string;
          total_cents: number;
          km: number;
          cents_per_km: number | null;
          by_category: Record<string, number>;
          entries: { id: number; category: string; amount_cents: number; booked_on: string; description: string }[];
        };
      }>(`/vehicles/${id}/costs`).then((r) => r.data),
  });
  return (
    <QueryBlock query={q}>
      {(c) => (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-6">
              <p className="text-sm text-muted">{t('costsTotal', { from: fmt.date(c.from, locale) })}</p>
              <p className="tabular mt-1 text-2xl font-semibold" data-testid="vehicle-cost-total">
                {fmt.cents(c.total_cents, locale)}
              </p>
            </Card>
            <Card className="p-6">
              <p className="text-sm text-muted">km</p>
              <p className="tabular mt-1 text-2xl font-semibold">{fmt.number(c.km, locale)}</p>
            </Card>
            <Card className="p-6">
              <p className="text-sm text-muted">ct/km</p>
              <p className="tabular mt-1 text-2xl font-semibold">{c.cents_per_km == null ? '–' : fmt.decimal(c.cents_per_km, locale)}</p>
            </Card>
          </div>
          <Card>
            <CardHeader title={t('tabs.costs')} />
            <div className="flex flex-wrap gap-2 border-b border-line px-6 py-3.5">
              {Object.entries(c.by_category).map(([k, v]) => (
                <Badge key={k} tone="brand">
                  {tcat(k as 'fuel')}: {fmt.cents(v, locale)}
                </Badge>
              ))}
            </div>
            {c.entries.length === 0 ? (
              <EmptyState title={tc('noResults')} />
            ) : (
              <Table caption={t('tabs.costs')}>
                <thead>
                  <tr>
                    <Th>{tc('date')}</Th>
                    <Th>{tc('details')}</Th>
                    <Th className="text-right">€</Th>
                  </tr>
                </thead>
                <tbody>
                  {c.entries.map((e) => (
                    <tr key={e.id}>
                      <Td className="whitespace-nowrap">{fmt.date(e.booked_on, locale)}</Td>
                      <Td>
                        <span className="font-medium">{tcat(e.category as 'fuel')}</span>
                        <span className="block text-xs text-muted">{e.description}</span>
                      </Td>
                      <Td className="tabular text-right whitespace-nowrap">{fmt.cents(e.amount_cents, locale)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>
      )}
    </QueryBlock>
  );
}

function Damages({ id }: { id: number }) {
  const t = useTranslations('damages');
  const tc = useTranslations('common');
  const locale = useLocale();
  const q = useQuery({ queryKey: ['damages', { vehicle_id: id }], queryFn: () => api<Page<Damage>>('/damages', { query: { vehicle_id: id, per_page: 50 } }) });
  return (
    <Card>
      <CardHeader title={t('title')} />
      <QueryBlock query={q}>
        {(p) =>
          p.data.length === 0 ? (
            <EmptyState title={tc('noResults')} />
          ) : (
            <ul className="divide-y divide-line">
              {p.data.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm">
                  <span>
                    <Link href={`/app/schaeden/${d.id}`} className="font-medium text-brand-700 hover:underline">
                      {fmt.date(d.occurred_at, locale)} · {d.description.slice(0, 80)}
                    </Link>
                  </span>
                  <span className="flex gap-2">
                    <StatusBadge status={d.severity} />
                    <StatusBadge status={d.status} />
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </QueryBlock>
    </Card>
  );
}

function TyresDocs({ id }: { id: number }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const locale = useLocale();
  const me = useMe();
  const role = me.data?.role;
  const tyres = useQuery({
    queryKey: ['vehicles', String(id), 'tyres'],
    queryFn: () =>
      api<{ data: { id: number; season: string; size: string; dot: string | null; tread_mm: string | null; mounted: boolean; storage_location: string | null }[] }>(`/vehicles/${id}/tyres`).then((r) => r.data),
  });
  const docsAllowed = role !== 'fahrer';
  const docs = useQuery({
    queryKey: ['vehicles', String(id), 'documents'],
    queryFn: () => api<{ data: { id: number; type: string; title: string; size: number; created_at: string; url: string | null }[] }>(`/vehicles/${id}/documents`).then((r) => r.data),
    enabled: docsAllowed,
  });
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('sonstiges');
  const up = useAction(
    () => {
      const f = new FormData();
      f.append('file', file!);
      f.append('title', title);
      f.append('type', type);
      return upload(`/vehicles/${id}/documents`, f);
    },
    { invalidate: [['vehicles', String(id), 'documents']], onSuccess: () => (setFile(null), setTitle('')) },
  );
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader title={t('tyres')} />
        <QueryBlock query={tyres}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState title={tc('noResults')} />
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm">
                    <span>
                      <span className="font-medium capitalize">{r.season}</span> · {r.size}
                      <span className="block text-xs text-muted">
                        {t('tread')}: {r.tread_mm ?? '–'} mm · DOT {r.dot ?? '–'} {r.storage_location ? `· ${r.storage_location}` : ''}
                      </span>
                    </span>
                    {r.mounted ? (
                      <Badge tone="green">
                        <CheckCircle2 className="size-3" aria-hidden /> {t('mounted')}
                      </Badge>
                    ) : (
                      <Badge>{t('stored')}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )
          }
        </QueryBlock>
      </Card>
      {docsAllowed && (
        <Card>
          <CardHeader title={t('documents')} />
          <QueryBlock query={docs}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState title={tc('noResults')} />
              ) : (
                <ul className="divide-y divide-line">
                  {rows.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm">
                      <span className="flex items-center gap-2">
                        <FileText className="size-4 text-muted" aria-hidden />
                        <span>
                          {d.title}
                          <span className="block text-xs text-muted">
                            {d.type} · {fmt.bytes(d.size, locale)} · {fmt.date(d.created_at, locale)}
                          </span>
                        </span>
                      </span>
                      {d.url && (
                        <a href={d.url} className="inline-flex items-center gap-1 text-brand-700 hover:underline" target="_blank" rel="noopener">
                          <Download className="size-4" aria-hidden /> PDF
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryBlock>
          {can.staff(role) && (
            <form
              className="grid gap-3 border-t border-line p-6 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (file) up.mutate();
              }}
            >
              <Field label={tc('details')} required>
                {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />}
              </Field>
              <Field label={tc('status')}>
                {(p) => (
                  <Select {...p} value={type} onChange={(e) => setType(e.target.value)}>
                    {['zulassung', 'leasing', 'versicherung', 'gutachten', 'sonstiges'].map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="PDF, JPG, PNG (max. 5 MB)" className="sm:col-span-2" required>
                {(p) => <Input {...p} type="file" accept="application/pdf,image/jpeg,image/png" className="py-1.5" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}
              </Field>
              <div>
                <Button type="submit" size="sm" loading={up.isPending} disabled={!file || !title}>
                  {t('upload')}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
