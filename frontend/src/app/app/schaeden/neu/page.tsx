'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Alert, Button, Card, Checkbox, Field, Input, PageHeader, Select, Textarea, useProblemMessage, useToast } from '@/components/ui';
import { ApiError, upload } from '@/lib/api';
import { berlinLocalToIso, TZ } from '@/lib/format';
import { useVehicleOptions } from '@/lib/lookups';
import type { Damage } from '@/lib/types';

function DamageForm() {
  const t = useTranslations('damages');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const msg = useProblemMessage();
  const vehicles = useVehicleOptions({ status: 'active' });
  const [vehicleId, setVehicleId] = useState(params.get('vehicle') ?? '');
  const [occurred, setOccurred] = useState(DateTime.now().setZone(TZ).toFormat("yyyy-MM-dd'T'HH:mm"));
  const [place, setPlace] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('minor');
  const [thirdParty, setThirdParty] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const f = new FormData();
      f.append('vehicle_id', vehicleId);
      f.append('occurred_at', berlinLocalToIso(occurred));
      if (place) f.append('location_text', place);
      f.append('description', description);
      f.append('severity', severity);
      f.append('third_party', thirdParty ? '1' : '0');
      photos.forEach((p) => f.append('photos[]', p));
      return upload<{ data: Damage }>('/damages', f);
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['damages'] });
      toast(t('reported'));
      router.push(`/app/schaeden/${r.data.id}`);
    },
    onError: (e) => setError(e instanceof ApiError && e.problem.errors ? Object.values(e.problem.errors).flat().join(' ') : msg(e)),
  });

  return (
    <>
      <PageHeader title={t('new')} back={{ href: '/app/schaeden', label: t('title') }} />
      <Card className="max-w-2xl p-6">
        <form
          className="space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            save.mutate();
          }}
        >
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label={tc('vehicle')} required>
            {(p) => (
              <Select {...p} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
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
            <Field label={t('occurredAt')} required>
              {(p) => <Input {...p} type="datetime-local" value={occurred} onChange={(e) => setOccurred(e.target.value)} />}
            </Field>
            <Field label={t('place')}>{(p) => <Input {...p} value={place} onChange={(e) => setPlace(e.target.value)} maxLength={255} />}</Field>
          </div>
          <Field label={t('description')} hint="min. 10" required>
            {(p) => <Textarea {...p} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />}
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">
              {t('severity')} <span className="text-danger" aria-hidden>*</span>
            </legend>
            <div className="flex flex-wrap gap-4 text-sm">
              {(['minor', 'medium', 'not_roadworthy'] as const).map((s) => (
                <label key={s} className="flex items-center gap-2">
                  <input type="radio" name="severity" value={s} checked={severity === s} onChange={() => setSeverity(s)} className="accent-brand-600" />
                  {ts(s)}
                </label>
              ))}
            </div>
            {severity === 'not_roadworthy' && <p className="mt-2 text-sm font-medium text-danger">{t('severeHint')}</p>}
          </fieldset>
          <Checkbox label={t('thirdParty')} checked={thirdParty} onChange={(e) => setThirdParty(e.target.checked)} />
          <Field label={t('photos')}>
            {(p) => (
              <Input
                {...p}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="py-1.5"
                onChange={(e) => setPhotos(Array.from(e.target.files ?? []).slice(0, 6))}
              />
            )}
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => router.back()}>
              {tc('cancel')}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!vehicleId || description.trim().length < 10}>
              {t('new')}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}

export default function NewDamage() {
  return (
    <Suspense>
      <DamageForm />
    </Suspense>
  );
}
