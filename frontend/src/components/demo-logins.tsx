'use client';

import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api, ensureCsrf } from '@/lib/api';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/demo';
import { homeFor } from '@/lib/session';
import type { Me } from '@/lib/types';
import { useProblemMessage, useToast } from './ui';

const MAIN = DEMO_ACCOUNTS[0].company;

/** One click per role, made for dark ground. */
export function DemoLogins() {
  const t = useTranslations('roles');
  const th = useTranslations('roleHints');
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
    <ul className="grid gap-2 sm:grid-cols-2">
      {DEMO_ACCOUNTS.map((a) => (
        <li key={a.email}>
          <button
            type="button"
            onClick={() => go(a.email)}
            disabled={!!busy}
            aria-busy={busy === a.email}
            className="group flex h-full w-full items-center justify-between gap-3 rounded-2xl bg-white/10 px-4 pt-3 pb-2.5 text-start text-white transition-colors enabled:hover:bg-white enabled:hover:text-asphalt disabled:opacity-60"
          >
            <span className="leading-snug">
              <span className="block font-bold">{t(a.role)}</span>
              <span className="block text-sm text-chalk group-enabled:group-hover:text-muted">{a.company === MAIN ? th(a.role) : a.company}</span>
            </span>
            {busy === a.email ? <LoaderCircle className="size-5 shrink-0 animate-spin" aria-hidden /> : <KeyRound className="size-5 shrink-0 text-brand-400 transition-transform group-enabled:group-hover:rotate-45 group-enabled:group-hover:text-brand-600" aria-hidden />}
          </button>
        </li>
      ))}
    </ul>
  );
}
