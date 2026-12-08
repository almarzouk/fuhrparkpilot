'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Textarea, useProblemMessage, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { LICENCE_CLASSES, useCostCenters, useLocations } from '@/lib/lookups';
import type { Vehicle } from '@/lib/types';

const PLATE = /^[A-ZÄÖÜ]{1,3}-[A-Z]{1,2} ?\d{1,4}[EH]?$/u;
const schema = z.object({
  plate: z.string().trim().toUpperCase().regex(PLATE),
  make: z.string().trim().min(1).max(40),
  model: z.string().trim().min(1).max(60),
  vin: z.string().trim().toUpperCase().regex(/^[A-HJ-NPR-Z0-9]{17}$/).or(z.literal('')),
  vehicle_type: z.enum(['pkw', 'transporter', 'lkw']),
  usage_type: z.enum(['assigned', 'pool']),
  required_licence_class: z.string(),
  fuel_type: z.enum(['diesel', 'benzin', 'elektro', 'hybrid']),
  first_registration: z.string().optional(),
  odometer_km: z.coerce.number().int().min(0).max(2_000_000),
  location_id: z.string().optional(),
  cost_center_id: z.string().optional(),
  hu_due_on: z.string().optional(),
  uvv_due_on: z.string().optional(),
  notes: z.string().max(2000).optional(),
});
type Form = z.input<typeof schema>;

export default function NewVehicle() {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const te = useTranslations('enums');
  const ts = useTranslations('status');
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const msg = useProblemMessage();
  const locations = useLocations();
  const costCenters = useCostCenters();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState, setError: setFieldError } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { vehicle_type: 'pkw', usage_type: 'assigned', required_licence_class: 'B', fuel_type: 'diesel', odometer_km: 0, vin: '' },
  });
  const save = useMutation({
    mutationFn: (v: z.output<typeof schema>) =>
      api<{ data: Vehicle }>('/vehicles', {
        method: 'POST',
        body: {
          ...v,
          vin: v.vin || null,
          first_registration: v.first_registration || null,
          location_id: v.location_id ? Number(v.location_id) : null,
          cost_center_id: v.cost_center_id ? Number(v.cost_center_id) : null,
          hu_due_on: v.hu_due_on || null,
          uvv_due_on: v.uvv_due_on || null,
        },
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['vehicles'] });
      toast(t('created'));
      router.push(`/app/fahrzeuge/${r.data.id}`);
    },
    onError: (e) => {
      if (e instanceof ApiError && e.problem.errors) {
        for (const [k, v] of Object.entries(e.problem.errors)) setFieldError(k as keyof Form, { message: v[0] });
      }
      setError(msg(e));
    },
  });
  const err = (k: keyof Form) => formState.errors[k]?.message || (formState.errors[k] ? tc('required') : undefined);

  return (
    <>
      <PageHeader title={t('new')} back={{ href: '/app/fahrzeuge', label: t('title') }} />
      <Card className="max-w-3xl p-6">
        <form onSubmit={handleSubmit((v) => save.mutate(v as z.output<typeof schema>))} noValidate className="space-y-5">
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('plate')} hint={t('plateHint')} error={err('plate')} required>
              {(p) => <Input {...p} {...register('plate')} autoComplete="off" placeholder="HH-NL 1234" />}
            </Field>
            <Field label={t('vin')} error={err('vin')}>
              {(p) => <Input {...p} {...register('vin')} maxLength={17} autoComplete="off" />}
            </Field>
            <Field label={t('make')} error={err('make')} required>
              {(p) => <Input {...p} {...register('make')} />}
            </Field>
            <Field label={t('model')} error={err('model')} required>
              {(p) => <Input {...p} {...register('model')} />}
            </Field>
            <Field label={t('type')} required>
              {(p) => (
                <Select {...p} {...register('vehicle_type')}>
                  {(['pkw', 'transporter', 'lkw'] as const).map((x) => (
                    <option key={x} value={x}>
                      {te(`vehicle_type.${x}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('usage')} required>
              {(p) => (
                <Select {...p} {...register('usage_type')}>
                  <option value="assigned">{ts('assigned')}</option>
                  <option value="pool">{ts('pool')}</option>
                </Select>
              )}
            </Field>
            <Field label={t('fuel')} required>
              {(p) => (
                <Select {...p} {...register('fuel_type')}>
                  {(['diesel', 'benzin', 'elektro', 'hybrid'] as const).map((x) => (
                    <option key={x} value={x}>
                      {te(`fuel_type.${x}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('class')} required>
              {(p) => (
                <Select {...p} {...register('required_licence_class')}>
                  {LICENCE_CLASSES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={t('odometer')} error={err('odometer_km')} required>
              {(p) => <Input {...p} type="number" min={0} inputMode="numeric" {...register('odometer_km')} />}
            </Field>
            <Field label={t('firstRegistration')}>{(p) => <Input {...p} type="date" {...register('first_registration')} />}</Field>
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
            <Field label={t('costCenter')}>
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
            <Field label={t('huDue')}>{(p) => <Input {...p} type="date" {...register('hu_due_on')} />}</Field>
            <Field label={t('uvvDue')}>{(p) => <Input {...p} type="date" {...register('uvv_due_on')} />}</Field>
          </div>
          <Field label={t('notes')}>{(p) => <Textarea {...p} {...register('notes')} />}</Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => router.back()}>
              {tc('cancel')}
            </Button>
            <Button type="submit" loading={save.isPending}>
              {t('new')}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
