'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api';
import { fmt } from '@/lib/format';
import { can, useMe } from '@/lib/session';
import type { RepairOrder } from '@/lib/types';
import { useAction } from './hooks';
import { Button, Field, Input, StatusBadge } from './ui';

/** German money input ("1.234,50") to cents. */
export const toCents = (eur: string) => (eur.trim() === '' ? null : Math.round(Number(eur.replace(/\./g, '').replace(',', '.')) * 100));

export function RepairOrderRow({ order }: { order: RepairOrder }) {
  const t = useTranslations('damages');
  const tr = useTranslations('repairs');
  const tc = useTranslations('common');
  const locale = useLocale();
  const me = useMe();
  const role = me.data?.role;
  const [cost, setCost] = useState('');
  const inv = [['damages'], ['repair-orders'], ['vehicles'], ['costs']];
  const start = useAction(() => api(`/repair-orders/${order.id}`, { method: 'PATCH', body: { status: 'in_progress' } }), { invalidate: inv });
  const complete = useAction(() => api(`/repair-orders/${order.id}/complete`, { method: 'POST', body: { final_cost_cents: can.staff(role) ? toCents(cost) : null } }), {
    success: tr('done'),
    invalidate: inv,
  });
  const canWork = can.staff(role) || role === 'pruefer';
  return (
    <li className="space-y-2 px-5 py-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="font-medium">{order.workshop_name}</span>
          {order.assignee && <span className="text-muted"> · {order.assignee.name}</span>}
        </span>
        <StatusBadge status={order.status} />
      </div>
      <p className="text-muted">{order.description}</p>
      <p>
        {t('estimate')}: {fmt.cents(order.estimated_cost_cents, locale)} · {t('finalCost')}: {fmt.cents(order.final_cost_cents, locale)}
      </p>
      {canWork && order.status !== 'done' && (
        <div className="flex flex-wrap items-end gap-2 pt-1">
          {order.status === 'open' && (
            <Button size="sm" variant="secondary" onClick={() => start.mutate()} loading={start.isPending}>
              {tr('start')}
            </Button>
          )}
          {can.staff(role) && (
            <Field label={t('finalCost')}>{(p) => <Input {...p} inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className="h-8 w-32" />}</Field>
          )}
          <Button size="sm" onClick={() => complete.mutate()} loading={complete.isPending}>
            {t('completeOrder')}
          </Button>
        </div>
      )}
      {order.completed_at && (
        <p className="text-xs text-muted">
          {tc('date')}: {fmt.dateTime(order.completed_at, locale)}
        </p>
      )}
    </li>
  );
}

