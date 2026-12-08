'use client';

import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { KV } from '@/components/fleet';
import { useAction } from '@/components/hooks';
import { Button, Card, CardHeader, Field, Input, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { useMe } from '@/lib/session';

export default function ProfilePage() {
  const t = useTranslations('profile');
  const tr = useTranslations('roles');
  const ta = useTranslations('admin');
  const td = useTranslations('drivers');
  const me = useMe();
  const [f, setF] = useState({ current_password: '', password: '', password_confirmation: '' });
  const save = useAction(() => api('/me/password', { method: 'PUT', body: f }), {
    success: t('changed'),
    onSuccess: () => setF({ current_password: '', password: '', password_confirmation: '' }),
  });
  const u = me.data;

  async function exportData() {
    if (!u?.driver_id) return;
    const data = await api(`/drivers/${u.driver_id}/data-export`);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meine-daten.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader title={t('title')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          {u && (
            <KV
              items={[
                [ta('name'), u.name],
                [td('email'), u.email],
                [ta('role'), tr(u.role)],
                [t('company'), u.tenant.name],
              ]}
            />
          )}
          {u?.driver_id && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-sm font-medium">{t('myData')}</p>
              <Button variant="secondary" size="sm" onClick={exportData}>
                <Download className="size-4" aria-hidden /> {t('download')}
              </Button>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title={t('password')} description={t('rules')} />
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <Field label={t('current')} required>
              {(p) => <Input {...p} type="password" autoComplete="current-password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} />}
            </Field>
            <Field label={t('new')} required>
              {(p) => <Input {...p} type="password" autoComplete="new-password" minLength={12} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />}
            </Field>
            <Field label={t('confirm')} required>
              {(p) => (
                <Input {...p} type="password" autoComplete="new-password" value={f.password_confirmation} onChange={(e) => setF({ ...f, password_confirmation: e.target.value })} />
              )}
            </Field>
            <Button type="submit" loading={save.isPending} disabled={!f.current_password || f.password.length < 12 || f.password !== f.password_confirmation}>
              {t('password')}
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
