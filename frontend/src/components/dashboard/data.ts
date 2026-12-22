import type { Vehicle } from '@/lib/types';

export const MONTH = (iso: string, locale: string, long = false) =>
  new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'de-DE', { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(`${iso}-01T00:00:00Z`)).replace('.', '');

export interface Dash {
  vehicles: { total: number; pool: number; workshop: number };
  drivers: number;
  deadlines: { overdue: number; next_30_days: number };
  damages_open: number;
  bookings_today: number;
  inspections_scheduled: number;
  costs_month_cents: number;
  licence_checks?: { overdue: number; due_14_days: number; escalated: number };
  exchange_soon?: number;
}
export interface CostRow {
  month: string;
  category: string;
  location_id: number | null;
  cents: number;
}
/** Next open deadline of one vehicle; the insurance only counts once it is overdue. */
export interface NextDue {
  vehicle_id: number;
  type: string;
  due_on: string;
}
export interface DeadlineRow {
  due_on: string;
  type: string;
  location_id: number | null;
  count: number;
}

/** The last `n` months up to today as YYYY-MM, oldest first. */
export function lastMonths(n: number, today: string): string[] {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}
export const lastDay = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
};

/** Cost categories as the charts show them. The colour stays with the group whatever is filtered. */
export const COST_GROUPS = [
  { key: 'leasing', of: ['leasing'], color: 'var(--viz-1)' },
  { key: 'repair', of: ['repair', 'maintenance'], color: 'var(--viz-2)' },
  { key: 'fuel', of: ['fuel'], color: 'var(--viz-3)' },
  { key: 'insurance', of: ['insurance', 'tax'], color: 'var(--viz-4)' },
  { key: 'tyres', of: ['tyres'], color: 'var(--viz-5)' },
  { key: 'other', of: ['other'], color: 'var(--viz-6)' },
] as const;
export type CostGroup = (typeof COST_GROUPS)[number]['key'];

export const DEADLINE_TYPES = [
  { key: 'insurance', color: 'var(--viz-1)' },
  { key: 'service', color: 'var(--viz-2)' },
  { key: 'hu', color: 'var(--viz-3)' },
  { key: 'uvv', color: 'var(--viz-4)' },
  { key: 'tyres', color: 'var(--viz-5)' },
  { key: 'leasing_end', color: 'var(--viz-6)' },
] as const;

export type LotView = 'due' | 'use' | 'fuel' | 'cost';
export interface Paint {
  key: string;
  color: string;
}
const WHITE = '#eef2f4';

/** Colour of a car in the car park for the chosen question. */
export function paint(view: LotView, v: Vehicle, next: NextDue | undefined, today: string, cost: (plate: string) => number, bounds: number[]): Paint {
  if (view === 'use') return v.status === 'workshop' ? { key: 'workshop', color: '#ff9a1f' } : v.usage_type === 'pool' ? { key: 'pool', color: '#2cc0f5' } : { key: 'assigned', color: WHITE };
  if (view === 'fuel') return { key: v.fuel_type, color: { elektro: '#37cf9e', hybrid: '#2cc0f5', benzin: WHITE, diesel: '#8d99a5' }[v.fuel_type] ?? WHITE };
  if (view === 'cost') {
    const c = cost(v.plate);
    const step = bounds.filter((b) => c >= b).length;
    return { key: `q${step}`, color: ['#fbeee6', '#f8c3a3', '#f08a55', '#d94a16'][step] };
  }
  const due = next?.due_on;
  if (!due) return { key: 'later', color: WHITE };
  const days = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
  if (days < 0) return { key: 'overdue', color: '#ff4a3a' };
  if (days <= 7) return { key: 'week', color: '#ff9a1f' };
  return days <= 30 ? { key: 'month', color: '#f4d690' } : { key: 'later', color: WHITE };
}
export const LEGEND: Record<LotView, string[]> = {
  due: ['overdue', 'week', 'month', 'later'],
  use: ['pool', 'assigned', 'workshop'],
  fuel: ['elektro', 'hybrid', 'benzin', 'diesel'],
  cost: ['q0', 'q1', 'q2', 'q3'],
};
