'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Card, Checkbox, Field, Input, PageHeader, Select, useProblemMessage, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { LICENCE_CLASSES, useCostCenters, useLocations } from '@/lib/lookups';
import type { Driver } from '@/lib/types';

const schema = z.object({
  personnel_no: z.string().trim().min(1).max(20),
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().min(1).max(60),
  email: z.string().trim().email().or(z.literal('')),
  phone: z.string().trim().max(40).optional(),
  location_id: z.string().optional(),
  cost_center_id: z.string().optional(),
  document_type: z.enum(['card', 'paper']),
  issued_on: z.string().min(1),
  expires_on: z.string().optional(),
  restrictions: z.string().max(60).optional(),
});
type Form = z.infer<typeof schema>;

export default function NewDriver() {
  const t = useTranslations('drivers');
  const tc = useTranslations('common');
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const msg = useProblemMessage();
  const locations = useLocations();
  const costCenters = useCostCenters();
  const [classes, setClasses] = useState<string[]>(['B']);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState, control } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { document_type: 'card', email: '' } });
  const save = useMutation({
    mutationFn: (v: Form) =>
      api<{ data: Driver }>('/drivers', {
        method: 'POST',
        body: {
          personnel_no: v.personnel_no,
          first_name: v.first_name,
          last_name: v.last_name,
          email: v.email || null,
          phone: v.phone || null,
          location_id: v.location_id ? Number(v.location_id) : null,
          cost_center_id: v.cost_center_id ? Number(v.cost_center_id) : null,
          licence: {
            document_type: v.document_type,
            issued_on: v.issued_on,
            expires_on: v.expires_on || null,
            restrictions: v.restrictions || null,
            classes: classes.map((c) => ({ class: c })),
          },
        },
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['drivers'] });
      toast(t('created'));
      router.push(`/app/fahrer/${r.data.id}`);
    },
    onError: (e) => setError(e instanceof ApiError && e.problem.errors ? Object.values(e.problem.errors).flat().join(' ') : msg(e)),
  });
  const docType = useWatch({ control, name: 'document_type' });
  const req = (k: keyof Form) => (formState.errors[k] ? tc('required') : undefined);

  return (
    <>
      <PageHeader title={t('new')} back={{ href: '/app/fahrer', label: t('title') }} />
      <Card className="max-w-3xl p-6">
        <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-6">
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('personnelNo')} error={req('personnel_no')} required>
              {(p) => <Input {...p} {...register('personnel_no')} />}
            </Field>
            <div />
            <Field label={t('firstName')} error={req('first_name')} required>
              {(p) => <Input {...p} {...register('first_name')} autoComplete="off" />}
            </Field>
            <Field label={t('lastName')} error={req('last_name')} required>
              {(p) => <Input {...p} {...register('last_name')} autoComplete="off" />}
            </Field>
            <Field label={t('email')} error={formState.errors.email && t('email')}>
              {(p) => <Input {...p} type="email" {...register('email')} autoComplete="off" />}
            </Field>
            <Field label={t('phone')}>{(p) => <Input {...p} type="tel" {...register('phone')} autoComplete="off" />}</Field>
            <Field label={tc('location')}>
              {(p) => (
                <Select {...p} {...register('location_id')}>
                  <option value="">–</option>
                  {locations.data?.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Kostenstelle">
              {(p) => (
                <Select {...p} {...register('cost_center_id')}>
                  <option value="">–</option>
                  {costCenters.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <fieldset className="space-y-4 rounded-card border border-line p-4">
            <legend className="px-1 text-sm font-semibold">{t('licence')}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('documentType')} required>
                {(p) => (
                  <Select {...p} {...register('document_type')}>
                    <option value="card">{t('card')}</option>
                    <option value="paper">{t('paper')}</option>
                  </Select>
                )}
              </Field>
              <Field label={t('issuedOn')} error={req('issued_on')} required>
                {(p) => <Input {...p} type="date" {...register('issued_on')} />}
              </Field>
              {docType === 'card' && <Field label={t('expiresOn')}>{(p) => <Input {...p} type="date" {...register('expires_on')} />}</Field>}
              <Field label={t('restrictions')}>{(p) => <Input {...p} {...register('restrictions')} placeholder="01.06" />}</Field>
            </div>
            <div role="group" aria-label={t('classes')}>
              <p className="mb-2 text-sm font-medium">{t('classes')}</p>
              <div className="flex flex-wrap gap-4">
                {LICENCE_CLASSES.map((c) => (
                  <Checkbox key={c} label={c} checked={classes.includes(c)} onChange={(e) => setClasses(e.target.checked ? [...classes, c] : classes.filter((x) => x !== c))} />
                ))}
              </div>
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => router.back()}>
              {tc('cancel')}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!classes.length}>
              {t('new')}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
