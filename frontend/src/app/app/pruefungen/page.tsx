'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Car, Plate } from '@/components/car';
import { ListCard } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Button, Field, Input, Modal, PageHeader, Select, StatusBadge, Tabs, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { daysUntil, fmt, today } from '@/lib/format';
import { useVehicleOptions } from '@/lib/lookups';
import { can, useMe } from '@/lib/session';
import type { Inspection, Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

function InspectionList() {
  const t = useTranslations('inspections');
  const tc = useTranslations('common');
  const locale = useLocale();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const p = useParamsState<'status'>();
  const status = (p.get('status') || 'scheduled') as 'scheduled' | 'done';
  const query = { status, page: p.page };
  const q = useQuery({ queryKey: ['inspections', query], queryFn: () => api<Page<Inspection>>('/inspections', { query }) });
  const [open, setOpen] = useState(false);

  return (
    <>
      <PageHeader
        title={me.data?.role === 'pruefer' ? t('titlePruefer') : t('title')}
        description={t('lead')}
        actions={
          staff && (
            <Button onClick={() => setOpen(true)}>
              <Plus className="size-4" aria-hidden /> {t('schedule')}
            </Button>
          )
        }
      />
      <NextInspections />
      <div className="mb-4">
        <Tabs
          value={status}
          onChange={(v) => p.set({ status: v })}
          label={tc('filter')}
          items={(['scheduled', 'done'] as const).map((v) => ({ value: v, label: t(`filters.${v}`) }))}
        />
      </div>
      <ListCard
        query={q}
        caption={t('title')}
        page={p.page}
        onPage={(page) => p.set({ page })}
        head={
          <>
            <Th>{t('scheduled')}</Th>
            <Th>{tc('vehicle')}</Th>
            <Th>{t('template')}</Th>
            <Th>{t('inspector')}</Th>
            <Th>{tc('status')}</Th>
          </>
        }
        row={(i) => (
          <tr key={i.id} className="hover:bg-surface">
            <Td className="whitespace-nowrap">
              <Link href={`/app/pruefungen/${i.id}`} className="font-semibold text-brand-700 hover:underline">
                {fmt.date(i.performed_at ?? i.scheduled_on, locale)}
              </Link>
            </Td>
            <Td>
              {i.vehicle?.plate}
              <span className="block text-xs text-muted">{i.vehicle?.name}</span>
            </Td>
            <Td>{i.template?.name}</Td>
            <Td>{i.inspector?.name ?? '–'}</Td>
            <Td>
              <StatusBadge status={i.status} />
            </Td>
          </tr>
        )}
      />
      {staff && <ScheduleModal open={open} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The next jobs as a row of bays, the most urgent one first. */
function NextInspections() {
  const t = useTranslations('inspections');
  const locale = useLocale();
  const q = useQuery({ queryKey: ['inspections', 'next'], queryFn: () => api<Page<Inspection>>('/inspections', { query: { status: 'scheduled', per_page: 10 } }) });
  if (!q.data?.data.length) return null;
  return (
    <section className="on-asphalt asphalt mb-7 overflow-hidden rounded-[1.75rem] text-white" aria-labelledby="next-inspections">
      <h2 id="next-inspections" className="px-6 pt-6 text-xl font-extrabold tracking-tight sm:px-8">
        {t('nextJobs', { n: q.data.meta.total })}
      </h2>
      <ul className="flex overflow-x-auto px-6 pt-5 pb-6 sm:px-8">
        {q.data.data.map((i, n) => {
          const days = daysUntil(i.scheduled_on);
          return (
            <li key={i.id} className="w-40 shrink-0 border-s-4 border-white/70 last:border-e-4">
              <Link href={`/app/pruefungen/${i.id}`} className="group grid justify-items-center gap-3 px-2 pt-2 pb-1 text-center">
                <Car type={i.vehicle?.vehicle_type} color={days < 0 ? '#ff4a3a' : days <= 7 ? '#ff9a1f' : '#eef2f4'} className="rise h-44 w-21 transition-transform group-hover:-translate-y-2" style={{ '--i': n } as React.CSSProperties} />
                <Plate className="text-[0.9375rem]">{i.vehicle?.plate ?? '–'}</Plate>
                <span className="leading-snug">
                  <b className="block">{fmt.date(i.scheduled_on, locale)}</b>
                  <span className="text-sm text-chalk">{days < 0 ? t('late', { n: -days }) : t('inDays', { n: days })}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ScheduleModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('inspections');
  const tc = useTranslations('common');
  const vehicles = useVehicleOptions({ status: 'active' });
  const templates = useQuery({ queryKey: ['inspection-templates'], queryFn: () => api<{ data: { id: number; name: string }[] }>('/inspection-templates').then((r) => r.data), enabled: open });
  const inspectors = useQuery({ queryKey: ['inspectors'], queryFn: () => api<{ data: { id: number; name: string }[] }>('/inspectors').then((r) => r.data), enabled: open });
  const [f, setF] = useState({ vehicle_id: '', inspection_template_id: '', inspector_id: '', scheduled_on: today() });
  const save = useAction(
    () =>
      api('/inspections', {
        method: 'POST',
        body: { vehicle_id: Number(f.vehicle_id), inspection_template_id: Number(f.inspection_template_id), inspector_id: Number(f.inspector_id), scheduled_on: f.scheduled_on },
      }),
    { invalidate: [['inspections']], onSuccess: onClose },
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('schedule')}
      footer={
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!f.vehicle_id || !f.inspection_template_id || !f.inspector_id}>
          {tc('save')}
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label={tc('vehicle')} required>
          {(p) => (
            <Select {...p} value={f.vehicle_id} onChange={(e) => setF({ ...f, vehicle_id: e.target.value })}>
              <option value="">–</option>
              {vehicles.data?.data.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} · {v.make} {v.model}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('template')} required>
          {(p) => (
            <Select {...p} value={f.inspection_template_id} onChange={(e) => setF({ ...f, inspection_template_id: e.target.value })}>
              <option value="">–</option>
              {templates.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('inspector')} required>
          {(p) => (
            <Select {...p} value={f.inspector_id} onChange={(e) => setF({ ...f, inspector_id: e.target.value })}>
              <option value="">–</option>
              {inspectors.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('scheduled')} required>
          {(p) => <Input {...p} type="date" min={today()} value={f.scheduled_on} onChange={(e) => setF({ ...f, scheduled_on: e.target.value })} />}
        </Field>
      </div>
    </Modal>
  );
}

export default function InspectionsPage() {
  return (
    <Suspense>
      <InspectionList />
    </Suspense>
  );
}
