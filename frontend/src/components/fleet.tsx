'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { Ban, CheckCircle2, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { daysUntil, fmt } from '@/lib/format';
import type { Page } from '@/lib/types';
import { Card, EmptyState, ErrorState, Input, LoadingState, Pagination, Table } from './ui';

/** "Darf nicht fahren" reasons coming from the API (LicenceRules / VehicleAvailability). */
export function Blockers({ reasons, okText }: { reasons?: string[]; okText?: string }) {
  const t = useTranslations('reasons');
  if (!reasons?.length) {
    return okText ? (
      <p className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
        <CheckCircle2 className="size-4" aria-hidden /> {okText}
      </p>
    ) : null;
  }
  return (
    <ul className="space-y-1 text-sm text-danger">
      {reasons.map((r) => (
        <li key={r} className="flex items-center gap-1.5 font-medium">
          <Ban className="size-4 shrink-0" aria-hidden />
          {t.has(r as 'check_missing') ? t(r as 'check_missing') : r}
        </li>
      ))}
    </ul>
  );
}

/** Debounced search box that writes into the URL state. */
export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label?: string }) {
  const t = useTranslations('common');
  const [v, setV] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    // The URL changed from outside (back button, reset): follow it.
    setPrev(value);
    setV(value);
  }
  useEffect(() => {
    if (v === value) return;
    const id = setTimeout(() => onChange(v), 300);
    return () => clearTimeout(id);
  }, [v, value, onChange]);
  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
      <Input type="search" value={v} onChange={(e) => setV(e.target.value)} placeholder={t('searchPlaceholder')} aria-label={label ?? t('search')} className="pl-10" />
    </div>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3 px-6 pt-5 pb-4">{children}</div>;
}

/** Card with a paginated table, including loading, error and empty states. */
export function ListCard<T>({
  query,
  caption,
  head,
  row,
  filters,
  page,
  onPage,
  empty,
  footer,
}: {
  query: UseQueryResult<Page<T>>;
  caption: string;
  head: ReactNode;
  row: (item: T) => ReactNode;
  filters?: ReactNode;
  page?: number;
  onPage?: (p: number) => void;
  empty?: ReactNode;
  footer?: ReactNode;
}) {
  const t = useTranslations('common');
  return (
    <Card>
      {filters && <FilterBar>{filters}</FilterBar>}
      {query.isLoading ? (
        <div className="p-4">
          <LoadingState rows={6} />
        </div>
      ) : query.error ? (
        <ErrorState error={query.error} retry={() => query.refetch()} />
      ) : !query.data?.data.length ? (
        (empty ?? <EmptyState title={t('noResults')} description={t('noResultsHint')} />)
      ) : (
        <>
          <Table caption={caption}>
            <thead>
              <tr>{head}</tr>
            </thead>
            <tbody>{query.data.data.map(row)}</tbody>
          </Table>
          {footer}
          {onPage && query.data.meta.total > query.data.meta.per_page && (
            <Pagination page={page ?? 1} pageSize={query.data.meta.per_page} total={query.data.meta.total} onChange={onPage} />
          )}
        </>
      )}
    </Card>
  );
}

/** Simple wrapper for a query that returns { data: X }. */
export function QueryBlock<T>({ query, children, rows = 4 }: { query: UseQueryResult<T>; children: (data: T) => ReactNode; rows?: number }) {
  if (query.isLoading) return <LoadingState rows={rows} />;
  if (query.error || query.data === undefined) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  return <>{children(query.data)}</>;
}

export function KV({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 text-[0.9375rem] sm:grid-cols-2">
      {items.map(([k, v], i) => (
        <div key={i}>
          <dt className="text-sm text-muted">{k}</dt>
          <dd className="mt-0.5 font-semibold">{v ?? '–'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Timeline({ events }: { events: { key: string | number; label: ReactNode; at: string; actor?: string | null; note?: string | null }[] }) {
  const locale = useLocale();
  return (
    <ol className="relative space-y-4 border-l border-line pl-5">
      {events.map((e) => (
        <li key={e.key} className="relative">
          <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-brand-500 ring-4 ring-white" aria-hidden />
          <p className="text-sm font-medium">{e.label}</p>
          <p className="text-xs text-muted">
            {fmt.dateTime(e.at, locale)}
            {e.actor ? ` · ${e.actor}` : ''}
          </p>
          {e.note && <p className="mt-1 text-sm">{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}

/** Due date with a coloured hint (overdue red, soon amber). */
export function DueDate({ date, overdue, soonDays = 14 }: { date: string | null | undefined; overdue?: boolean; soonDays?: number }) {
  const locale = useLocale();
  if (!date) return <span>–</span>;
  const days = daysUntil(date);
  const late = overdue ?? days < 0;
  return (
    <span className={late ? 'font-semibold text-danger' : days <= soonDays ? 'font-medium text-warning' : undefined}>
      {fmt.date(date, locale)}
    </span>
  );
}
