'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Car } from '@/components/car';
import { DEMO } from '@/components/chrome';
import { DemoLogins } from '@/components/demo-logins';
import { Alert, Button, Field, Input, useProblemMessage } from '@/components/ui';
import { api, ensureCsrf } from '@/lib/api';
import { DEMO_PASSWORD } from '@/lib/demo';
import { homeFor } from '@/lib/session';
import type { Me } from '@/lib/types';

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });
type Form = z.infer<typeof schema>;

function LoginForm() {
  const t = useTranslations('login');
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const msg = useProblemMessage();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await ensureCsrf();
      const me = await api<{ data: Me }>('/auth/login', { method: 'POST', body: values });
      qc.clear();
      const next = params.get('next');
      router.push(next && next.startsWith('/app') && !next.startsWith('//') ? next : homeFor(me.data.role));
    } catch (e) {
      setError(msg(e));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={t('email')} error={formState.errors.email && t('emailInvalid')} required>
        {(p) => <Input {...p} type="email" autoComplete="username" {...register('email')} />}
      </Field>
      <Field label={t('password')} error={formState.errors.password && t('passwordRequired')} required>
        {(p) => <Input {...p} type="password" autoComplete="current-password" {...register('password')} />}
      </Field>
      <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
        {t('submit')}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  const t = useTranslations('login');
  return (
    <div className="grid lg:min-h-[calc(100vh-6.375rem)] lg:grid-cols-[1fr_1.1fr]">
      <div className="grid place-items-center px-5 py-12 sm:py-16">
        <div className="w-full max-w-md">
          <h1 className="text-4xl font-extrabold tracking-[-0.025em] sm:text-5xl">{t('title')}</h1>
          <p className="mt-2 mb-8 text-lg text-muted">{t('lead')}</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
      <div className="on-asphalt asphalt relative flex flex-col justify-between overflow-hidden text-white">
        {DEMO ? (
          <div className="relative z-10 px-5 pt-12 sm:px-12 sm:pt-16">
            <h2 className="text-2xl font-extrabold tracking-tight">{t('demoTitle')}</h2>
            <p className="mt-1.5 mb-5 max-w-[56ch] text-chalk">
              {t('demoText', { password: DEMO_PASSWORD })} {t('demoNote')}
            </p>
            <DemoLogins />
          </div>
        ) : (
          <span />
        )}
        <div className="mt-12 flex justify-center" aria-hidden>
          {(['#eef2f4', '#2cc0f5', null, '#ffc533', '#eef2f4', '#8d99a5'] as const).map((color, i) => (
            <span key={i} className="grid aspect-[106/190] w-32 shrink-0 place-items-center border-s-4 border-white/85 pt-3 last:border-e-4">
              {color && <Car type={i % 3 === 1 ? 'transporter' : 'pkw'} color={color} className="w-[76%] rotate-180" />}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
