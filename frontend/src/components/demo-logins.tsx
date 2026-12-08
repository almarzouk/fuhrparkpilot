'use client';

import { useQueryClient } from '@tanstack/react-query';
import { LogIn } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api, ensureCsrf } from '@/lib/api';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/demo';
import { homeFor } from '@/lib/session';
import type { Me } from '@/lib/types';
import { Button, useProblemMessage, useToast } from './ui';

export function DemoLogins({ compact }: { compact?: boolean }) {
  const t = useTranslations('roles');
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const msg = useProblemMessage();
  const [busy, setBusy] = useState<string | null>(null);

  async function go(email: string) {
    setBusy(email);
    try {
      await ensureCsrf();
      const me = await api<{ data: Me }>('/auth/login', { method: 'POST', body: { email, password: DEMO_PASSWORD } });
      qc.clear();
      router.push(homeFor(me.data.role));
    } catch (e) {
      toast(msg(e), 'error');
      setBusy(null);
    }
  }

  return (
    <ul className={compact ? 'grid gap-2' : 'grid gap-2 sm:grid-cols-2 lg:grid-cols-3'}>
      {DEMO_ACCOUNTS.map((a) => (
        <li key={a.email}>
          <Button variant="secondary" className="h-auto w-full justify-between py-2.5 text-left" onClick={() => go(a.email)} loading={busy === a.email} disabled={!!busy}>
            <span>
              <span className="block font-semibold">{t(a.role)}</span>
              <span className="block text-xs font-normal text-muted">{a.company}</span>
            </span>
            <LogIn className="size-4 text-brand-600" aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  );
}
