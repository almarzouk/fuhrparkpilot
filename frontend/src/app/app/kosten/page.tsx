'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, Upload } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { ListCard, QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { toCents } from '@/components/repair-order';
import { Alert, Button, Card, CardHeader, Field, Input, Modal, PageHeader, Select, Td, Th } from '@/components/ui';
import { api, upload } from '@/lib/api';
import { fmt, today } from '@/lib/format';
import { useVehicleOptions } from '@/lib/lookups';
import { can, useMe } from '@/lib/session';
import type { Page } from '@/lib/types';
import { useParamsState } from '@/lib/use-params-state';

const CATS = ['fuel', 'repair', 'leasing', 'insurance', 'tax', 'tyres', 'maintenance', 'other'] as const;
interface Cost {
  id: number;
  category: string;
  amount_cents: number;
  booked_on: string;
  description: string;
  vehicle: { id: number; plate: string; name: string };
}
interface ImportResult {
  id: number;
  filename?: string;
  rows_total: number;
  rows_imported: number;
  rows_failed: number;
  errors: { line: number; message: string }[] | null;
  by?: string | null;
  created_at?: string;
}

function CostList() {
  const t = useTranslations('costs');
  const tc = useTranslations('common');
  const tcat = useTranslations('enums.cost');
  const locale = useLocale();
  const me = useMe();
  const staff = can.staff(me.data?.role);
  const p = useParamsState<'category' | 'from' | 'to'>();
  const query = { category: p.get('category'), from: p.get('from'), to: p.get('to'), page: p.page };
  const q = useQuery({ queryKey: ['costs', query], queryFn: () => api<Page<Cost>>('/costs', { query }) });
  const [newOpen, setNewOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          staff && (
            <>
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="size-4" aria-hidden /> {t('import')}
              </Button>
              <Button onClick={() => setNewOpen(true)}>
                <Plus className="size-4" aria-hidden /> {t('new')}
              </Button>
            </>
          )
        }
      />
      <ListCard
        query={q}
        caption={t('title')}
        page={p.page}
        onPage={(page) => p.set({ page })}
        filters={
          <>
            <Select value={p.get('category')} onChange={(e) => p.set({ category: e.target.value })} aria-label={t('category')} className="w-auto">
              <option value="">{t('category')}: {tc('all')}</option>
              {CATS.map((c) => (
                <option key={c} value={c}>
                  {tcat(c)}
                </option>
              ))}
            </Select>
            <Input type="date" value={p.get('from')} onChange={(e) => p.set({ from: e.target.value })} aria-label={`${tc('date')} ≥`} className="w-auto" />
            <Input type="date" value={p.get('to')} onChange={(e) => p.set({ to: e.target.value })} aria-label={`${tc('date')} ≤`} className="w-auto" />
            {q.data?.meta.sum_cents !== undefined && <span className="ml-auto text-sm font-medium">{t('sum', { sum: fmt.cents(q.data.meta.sum_cents, locale) })}</span>}
          </>
        }
        head={
          <>
            <Th>{t('bookedOn')}</Th>
            <Th>{tc('vehicle')}</Th>
            <Th>{t('category')}</Th>
            <Th>{t('description')}</Th>
            <Th className="text-right">{t('amount')}</Th>
          </>
        }
        row={(c) => (
          <tr key={c.id} className="hover:bg-surface">
            <Td className="whitespace-nowrap">{fmt.date(c.booked_on, locale)}</Td>
            <Td>
              <Link href={`/app/fahrzeuge/${c.vehicle.id}`} className="font-medium text-brand-700 hover:underline">
                {c.vehicle.plate}
              </Link>
            </Td>
            <Td>{tcat(c.category as 'fuel')}</Td>
            <Td className="max-w-sm truncate text-muted">{c.description}</Td>
            <Td className="tabular text-right whitespace-nowrap">{fmt.cents(c.amount_cents, locale)}</Td>
          </tr>
        )}
      />
      <Imports />
      {staff && <NewCost open={newOpen} onClose={() => setNewOpen(false)} />}
      {staff && <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />}
    </>
  );
}

function Imports() {
  const t = useTranslations('costs');
  const locale = useLocale();
  const q = useQuery({ queryKey: ['costs', 'imports'], queryFn: () => api<{ data: ImportResult[] }>('/fuel-imports').then((r) => r.data) });
  return (
    <Card className="mt-6">
      <CardHeader title={t('imports')} />
      <QueryBlock query={q} rows={2}>
        {(rows) => (
          <ul className="divide-y divide-line">
            {rows.length === 0 && <li className="px-6 py-3.5 text-sm text-muted">–</li>}
            {rows.slice(0, 8).map((i) => (
              <li key={i.id} className="flex flex-wrap justify-between gap-2 px-6 py-3.5 text-sm">
                <span>
                  <span className="font-medium">{i.filename}</span>
                  <span className="block text-xs text-muted">
                    {fmt.dateTime(i.created_at, locale)} · {i.by}
                  </span>
                </span>
                <span className={i.rows_failed ? 'text-warning' : 'text-success'}>{t('importResult', { ok: i.rows_imported, total: i.rows_total, failed: i.rows_failed })}</span>
              </li>
            ))}
          </ul>
        )}
      </QueryBlock>
    </Card>
  );
}

function NewCost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('costs');
  const tc = useTranslations('common');
  const tcat = useTranslations('enums.cost');
  const vehicles = useVehicleOptions();
  const [f, setF] = useState({ vehicle_id: '', category: 'maintenance', amount: '', booked_on: today(), description: '' });
  const save = useAction(
    () => api('/costs', { method: 'POST', body: { vehicle_id: Number(f.vehicle_id), category: f.category, amount_cents: toCents(f.amount), booked_on: f.booked_on, description: f.description } }),
    { invalidate: [['costs'], ['vehicles']], onSuccess: onClose },
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('new')}
      footer={
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!f.vehicle_id || !f.amount || !f.description}>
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('category')} required>
            {(p) => (
              <Select {...p} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {CATS.map((c) => (
                  <option key={c} value={c}>
                    {tcat(c)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={`${t('amount')} (€)`} required>
            {(p) => <Input {...p} inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="123,45" />}
          </Field>
          <Field label={t('bookedOn')} required>
            {(p) => <Input {...p} type="date" value={f.booked_on} onChange={(e) => setF({ ...f, booked_on: e.target.value })} />}
          </Field>
        </div>
        <Field label={t('description')} required>
          {(p) => <Input {...p} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={255} />}
        </Field>
      </div>
    </Modal>
  );
}

function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('costs');
  const tc = useTranslations('common');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const run = useAction(
    () => {
      const f = new FormData();
      f.append('file', file!);
      return upload<{ data: ImportResult }>('/fuel-imports', f);
    },
    { invalidate: [['costs'], ['vehicles']], onSuccess: (r) => setResult(r.data) },
  );
  return (
    <Modal
      open={open}
      onClose={() => {
        setResult(null);
        onClose();
      }}
      title={t('importTitle')}
      wide
      footer={
        <Button onClick={() => run.mutate()} loading={run.isPending} disabled={!file}>
          {t('import')}
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm break-words text-muted">{t('importHelp')}</p>
        <Field label={t('file')} required>
          {(p) => <Input {...p} type="file" accept=".csv,text/csv" className="py-1.5" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}
        </Field>
        {result && (
          <Alert tone={result.rows_failed ? 'warning' : 'success'} title={t('importResult', { ok: result.rows_imported, total: result.rows_total, failed: result.rows_failed })}>
            {result.errors && result.errors.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {result.errors.slice(0, 20).map((e, i) => (
                  <li key={i}>
                    {t('line', { n: e.line })}: {e.message}
                  </li>
                ))}
              </ul>
            )}
          </Alert>
        )}
        <p className="text-xs text-muted">{tc('optional')}</p>
      </div>
    </Modal>
  );
}

export default function CostsPage() {
  return (
    <Suspense>
      <CostList />
    </Suspense>
  );
}
