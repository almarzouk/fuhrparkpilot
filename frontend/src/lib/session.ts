'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { api } from './api';
import type { Me, Role } from './types';

export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: () => api<{ data: Me }>('/me').then((r) => r.data), staleTime: 5 * 60_000 });
}

export function useLogout() {
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    qc.clear();
    router.replace('/login');
  }, [qc, router]);
}

const staff = (r?: Role) => r === 'admin' || r === 'disponent';
const office = (r?: Role) => staff(r) || r === 'controlling';

/** UI hints only: the API enforces every permission itself. */
export const can = {
  staff,
  office,
  admin: (r?: Role) => r === 'admin',
  licenceData: staff,
  vehicles: (r?: Role) => r !== undefined,
  drivers: office,
  inspections: (r?: Role) => office(r) || r === 'pruefer',
  repairOrders: (r?: Role) => office(r) || r === 'pruefer',
  pool: (r?: Role) => office(r) || r === 'fahrer',
  damages: (r?: Role) => r !== undefined,
  instructions: (r?: Role) => office(r) || r === 'fahrer',
  costs: office,
  driverPortal: (r?: Role) => r === 'fahrer',
};

/** Where each role lands after login. */
export const homeFor = (r: Role) => (r === 'fahrer' ? '/app/mein' : r === 'pruefer' ? '/app/pruefungen' : '/app');
