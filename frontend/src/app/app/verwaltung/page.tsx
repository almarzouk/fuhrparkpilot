'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { QueryBlock } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Alert, Badge, Button, Card, CardHeader, Checkbox, Field, Input, Modal, PageHeader, Select, Table, Tabs, Td, Th } from '@/components/ui';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useLocations } from '@/lib/lookups';
import { useMe } from '@/lib/session';
import type { Role } from '@/lib/types';

type Tab = 'users' | 'locations' | 'settings';
const ROLES: Role[] = ['admin', 'disponent', 'fahrer', 'pruefer', 'controlling'];

export default function AdminPage() {
  const t = useTranslations('admin');
  const [tab, setTab] = useState<Tab>('users');
  return (
    <>
      <PageHeader title={t('title')} description={t('lead')} />
      <div className="mb-5">
        <Tabs value={tab} onChange={setTab} label={t('title')} items={(['users', 'locations', 'settings'] as const).map((x) => ({ value: x, label: t(x) }))} />
      </div>
      {tab === 'users' && <Users />}
      {tab === 'locations' && <Locations />}
      {tab === 'settings' && <Settings />}
    </>
  );
}

interface UserRow {
  id: number;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  is_demo: boolean;
  last_login_at: string | null;
}

function Users() {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const tr = useTranslations('roles');
  const locale = useLocale();
  const myId = useMe().data?.id;
  const [role, setRole] = useState('');
  const q = useQuery({ queryKey: ['users', role], queryFn: () => api<{ data: UserRow[] }>('/users', { query: { role } }).then((r) => r.data) });
  const toggle = useAction((u: UserRow) => api(`/users/${u.id}`, { method: 'PATCH', body: { is_active: !u.is_active } }), { invalidate: [['users']] });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', email: '', role: 'fahrer' });
  const [otp, setOtp] = useState<string | null>(null);
  const create = useAction(() => api<{ data: { one_time_password: string } }>('/users', { method: 'POST', body: f }), {
    invalidate: [['users']],
    onSuccess: (r) => setOtp(r.data.one_time_password),
  });
  return (
    <Card>
      <CardHeader
        title={t('users')}
        action={
          <Button size="sm" onClick={() => (setOtp(null), setOpen(true))}>
            <Plus className="size-4" aria-hidden /> {t('newUser')}
          </Button>
        }
      />
      <div className="border-b border-line px-4 py-3">
        <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label={t('role')} className="w-auto">
          <option value="">{t('role')}: {tc('all')}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {tr(r)}
            </option>
          ))}
        </Select>
      </div>
      <QueryBlock query={q} rows={8}>
        {(rows) => (
          <Table caption={t('users')}>
            <thead>
              <tr>
                <Th>{t('name')}</Th>
                <Th>{t('role')}</Th>
                <Th>{t('lastLogin')}</Th>
                <Th className="text-right">{tc('actions')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <Td>
                    <span className="font-medium">{u.name}</span>
                    <span className="block text-xs text-muted">{u.email}</span>
                  </Td>
                  <Td>
                    <span className="flex flex-wrap gap-1.5">
                      <Badge tone="brand">{tr(u.role)}</Badge>
                      {u.is_demo && <Badge tone="amber">{t('demo')}</Badge>}
                      {!u.is_active && <Badge tone="red">{t('inactive')}</Badge>}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{fmt.dateTime(u.last_login_at, locale)}</Td>
                  <Td className="text-right">
                    {!u.is_demo && u.id !== myId && (
                      <Button size="sm" variant="secondary" onClick={() => toggle.mutate(u)}>
                        {u.is_active ? t('deactivate') : t('activate')}
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </QueryBlock>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('newUser')}
        footer={
          !otp && (
            <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!f.name || !f.email}>
              {tc('create')}
            </Button>
          )
        }
      >
        {otp ? (
          <Alert tone="success">{t('oneTimePassword', { password: otp })}</Alert>
        ) : (
          <div className="space-y-4">
            <Field label={t('name')} required>
              {(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
            </Field>
            <Field label="E-Mail" required>
              {(p) => <Input {...p} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}
            </Field>
            <Field label={t('role')} required>
              {(p) => (
                <Select {...p} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {tr(r)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        )}
      </Modal>
    </Card>
  );
}

function Locations() {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const q = useLocations();
  const [f, setF] = useState({ name: '', street: '', zip: '', city: '' });
  const add = useAction(() => api('/locations', { method: 'POST', body: f }), { invalidate: [['locations']], onSuccess: () => setF({ name: '', street: '', zip: '', city: '' }) });
  const del = useAction((id: number) => api(`/locations/${id}`, { method: 'DELETE' }), { invalidate: [['locations']] });
  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader title={t('locations')} />
        <QueryBlock query={q}>
          {(rows) => (
            <ul className="divide-y divide-line">
              {rows.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm">
                  <span>
                    <span className="font-medium">{l.name}</span>
                    <span className="block text-xs text-muted">
                      {[l.street, [l.zip, l.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')} · {l.vehicles_count} {tc('vehicle')}
                    </span>
                  </span>
                  {l.vehicles_count === 0 && (
                    <Button size="sm" variant="secondary" onClick={() => del.mutate(l.id)}>
                      ✕
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </QueryBlock>
      </Card>
      <Card className="h-fit p-6">
        <h2 className="mb-3 text-base font-semibold">{t('newLocation')}</h2>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
        >
          <Field label={t('name')} required>
            {(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
          </Field>
          <Field label={t('street')}>{(p) => <Input {...p} value={f.street} onChange={(e) => setF({ ...f, street: e.target.value })} />}</Field>
          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <Field label={t('zip')}>{(p) => <Input {...p} value={f.zip} onChange={(e) => setF({ ...f, zip: e.target.value })} />}</Field>
            <Field label={t('city')}>{(p) => <Input {...p} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />}</Field>
          </div>
          <Button type="submit" loading={add.isPending} disabled={!f.name}>
            {tc('create')}
          </Button>
        </form>
      </Card>
    </div>
  );
}

interface SettingsData {
  licence_check_interval_months: number;
  licence_reminder_days: number;
  licence_escalation_days: number;
  deadline_reminder_days: number;
  booking_requires_approval: boolean;
  check_retention_years: number;
  driver_retention_months: number;
}

function Settings() {
  const t = useTranslations('admin');
  const q = useQuery({ queryKey: ['settings'], queryFn: () => api<{ data: SettingsData }>('/settings').then((r) => r.data) });
  return (
    <Card className="max-w-3xl">
      <CardHeader title={t('settings')} />
      <QueryBlock query={q}>{(data) => <SettingsForm initial={data} />}</QueryBlock>
    </Card>
  );
}

function SettingsForm({ initial }: { initial: SettingsData }) {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const [f, setF] = useState<SettingsData>(initial);
  const save = useAction(() => api('/settings', { method: 'PUT', body: f }), { invalidate: [['settings']] });
  const num = (k: keyof SettingsData, label: string, hint?: string) => (
    <Field label={label} hint={hint} required>
      {(p) => <Input {...p} type="number" min={1} value={String(f[k])} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} />}
    </Field>
  );
  return (
    <form
      className="grid gap-4 p-6 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      {num('licence_check_interval_months', t('interval'), t('intervalHint'))}
      {num('licence_reminder_days', t('reminderDays'))}
      {num('licence_escalation_days', t('escalationDays'))}
      {num('deadline_reminder_days', t('deadlineDays'))}
      {num('check_retention_years', t('retentionChecks'))}
      {num('driver_retention_months', t('retentionDrivers'))}
      <Checkbox className="sm:col-span-2" label={t('approval')} checked={f.booking_requires_approval} onChange={(e) => setF({ ...f, booking_requires_approval: e.target.checked })} />
      <div>
        <Button type="submit" loading={save.isPending}>
          {tc('save')}
        </Button>
      </div>
    </form>
  );
}
