'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Driver, Page, Vehicle } from './types';

export const LICENCE_CLASSES = ['B', 'BE', 'C1', 'C1E', 'C', 'CE'];

export function useLocations() {
  return useQuery({
    queryKey: ['locations'],
    queryFn: () => api<{ data: { id: number; name: string; street: string | null; zip: string | null; city: string | null; vehicles_count: number }[] }>('/locations').then((r) => r.data),
    staleTime: 5 * 60_000,
  });
}

export function useCostCenters() {
  return useQuery({
    queryKey: ['cost-centers'],
    queryFn: () => api<{ data: { id: number; code: string; name: string }[] }>('/cost-centers').then((r) => r.data),
    staleTime: 5 * 60_000,
  });
}

/** Active drivers for select boxes (staff only). */
export function useDriverOptions(enabled = true) {
  return useQuery({
    queryKey: ['drivers', 'options'],
    queryFn: () => api<Page<Driver>>('/drivers', { query: { per_page: 100, sort: 'last_name' } }),
    enabled,
    staleTime: 60_000,
  });
}

export function useVehicleOptions(query: Record<string, string> = {}) {
  return useQuery({
    queryKey: ['vehicles', 'options', query],
    queryFn: () => api<Page<Vehicle>>('/vehicles', { query: { per_page: 100, ...query } }),
    staleTime: 60_000,
  });
}
