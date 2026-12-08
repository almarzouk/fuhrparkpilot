'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { ListCard } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Button, Field, Input, Modal, PageHeader, Select, StatusBadge, Tabs, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt, today } from '@/lib/format';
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
