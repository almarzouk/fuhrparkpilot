'use client';

import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { QueryBlock } from '@/components/fleet';
import { Badge, Card, CardHeader, PageHeader, StatusBadge, Table, Tabs, Td, Th } from '@/components/ui';
import { api, apiUrl } from '@/lib/api';
import { fmt } from '@/lib/format';
import { can, useMe } from '@/lib/session';

type Report = 'tco' | 'compliance' | 'leasing' | 'damages' | 'instructions';
const PATH: Record<Report, string> = {
  tco: '/reports/tco',
  compliance: '/reports/licence-compliance',
  leasing: '/reports/leasing',
  damages: '/reports/damages',
  instructions: '/reports/instructions',
};
type Row = Record<string, string | number | null>;

export default function ReportsPage() {
  const t = useTranslations('reports');
  const tc = useTranslations('common');
  const me = useMe();
  const reports: Report[] = ['tco', ...(can.licenceData(me.data?.role) ? (['compliance'] as Report[]) : []), 'leasing', 'damages', 'instructions'];
  const [report, setReport] = useState<Report>('tco');
  const q = useQuery({
    queryKey: ['reports', report],
    queryFn: () => api<{ data: Row[]; summary: Record<string, number | string> }>(PATH[report]),
  });
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          <a href={apiUrl(PATH[report], { format: 'csv' })} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium shadow-sm hover:bg-surface">
            <Download className="size-4" aria-hidden /> {tc('csv')}
          </a>
        }
      />
      <div className="mb-5 overflow-x-auto">
        <Tabs value={report} onChange={setReport} label={t('title')} items={reports.map((r) => ({ value: r, label: t(r) }))} />
      </div>
      <Card>
        <CardHeader title={t(report)} />
        <QueryBlock query={q} rows={8}>
          {(r) => <ReportTable report={report} rows={r.data} summary={r.summary} />}
        </QueryBlock>
      </Card>
    </>
  );
}

function ReportTable({ report, rows, summary }: { report: Report; rows: Row[]; summary: Record<string, number | string> }) {
  const t = useTranslations('reports');
  const tc = useTranslations('common');
  const tv = useTranslations('vehicles');
  const tcat = useTranslations('enums.cost');
  const tdr = useTranslations('drivers');
  const ti = useTranslations('instructions');
  const td = useTranslations('damages');
  const locale = useLocale();
  const n = (x: unknown) => fmt.number(x as number, locale);
  const c = (x: unknown) => fmt.cents(x as number, locale);
  const d = (x: unknown) => fmt.date(x as string, locale);

  type Col = { h: ReactNode; v: (r: Row) => ReactNode; right?: boolean };
  const all: Record<Report, Col[]> = {
    tco: [
      { h: tv('plate'), v: (r) => <strong>{r.plate}</strong> },
      { h: tc('vehicle'), v: (r) => r.vehicle },
      { h: tv('costCenter'), v: (r) => r.cost_center ?? '–' },
      { h: tcat('fuel'), v: (r) => c(r.fuel_cents), right: true },
      { h: tcat('repair'), v: (r) => c(r.repair_cents), right: true },
      { h: tcat('leasing'), v: (r) => c(r.leasing_cents), right: true },
      { h: tcat('other'), v: (r) => c(r.other_cents), right: true },
      { h: t('total'), v: (r) => <strong>{c(r.total_cents)}</strong>, right: true },
      { h: 'km', v: (r) => n(r.km), right: true },
      { h: t('perKm'), v: (r) => (r.cents_per_km == null ? '–' : fmt.decimal(r.cents_per_km as number, locale)), right: true },
    ],
    compliance: [
      { h: tdr('personnelNo'), v: (r) => r.personnel_no },
      { h: tc('driver'), v: (r) => <strong>{r.name}</strong> },
      { h: tc('location'), v: (r) => r.location ?? '–' },
      { h: tdr('lastCheck'), v: (r) => d(r.last_check) },
      { h: tdr('nextCheck'), v: (r) => d(r.next_due) },
      { h: tc('status'), v: (r) => <StatusBadge status={String(r.status)} /> },
      { h: tdr('licence'), v: (r) => (r.exchange === 'none' ? '–' : <StatusBadge status={String(r.exchange)} />) },
    ],
    leasing: [
      { h: tv('plate'), v: (r) => <strong>{r.plate}</strong> },
      { h: t('lessor'), v: (r) => r.lessor },
      { h: t('end'), v: (r) => d(r.end_date) },
      { h: t('monthsLeft'), v: (r) => r.months_left, right: true },
      { h: t('included'), v: (r) => n(r.included_km), right: true },
      { h: t('forecast'), v: (r) => n(r.forecast_km), right: true },
      { h: t('overKm'), v: (r) => ((r.over_km as number) > 0 ? <span className="font-semibold text-danger">{n(r.over_km)}</span> : '0'), right: true },
      { h: t('extraCost'), v: (r) => c(r.extra_cost_cents), right: true },
    ],
    damages: [
      { h: tc('date'), v: (r) => d(r.date) },
      { h: tv('plate'), v: (r) => <strong>{r.plate}</strong> },
      { h: td('severity'), v: (r) => <StatusBadge status={String(r.severity)} /> },
      { h: tc('status'), v: (r) => <StatusBadge status={String(r.status)} /> },
      { h: td('thirdParty'), v: (r) => r.third_party },
      { h: td('cost'), v: (r) => c(r.cost_cents), right: true },
    ],
    instructions: [
      { h: tc('details'), v: (r) => <strong>{r.title}</strong> },
      { h: ti('year'), v: (r) => r.year },
      { h: ti('due'), v: (r) => d(r.due_on) },
      { h: '✓', v: (r) => r.confirmed, right: true },
      { h: ti('missing'), v: (r) => ((r.missing as number) > 0 ? <span className="font-semibold text-warning">{r.missing}</span> : 0), right: true },
    ],
  };
  const cols = all[report];

  return (
    <>
      <div className="flex flex-wrap gap-2 border-b border-line px-6 py-3.5">
        {Object.entries(summary).map(([k, v]) => (
          <Badge key={k} tone="brand">
            {t.has(`summary.${k}` as 'summary.ok') ? t(`summary.${k}` as 'summary.ok') : k}: {k.endsWith('_cents') ? c(v) : k === 'from' || k === 'to' ? d(v) : typeof v === 'number' ? n(v) : v}
          </Badge>
        ))}
      </div>
      <Table caption={t(report)}>
        <thead>
          <tr>
            {cols.map((col, i) => (
              <Th key={i} className={col.right ? 'text-right' : undefined}>
                {col.h}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-surface">
              {cols.map((col, j) => (
                <Td key={j} className={col.right ? 'tabular text-right whitespace-nowrap' : undefined}>
                  {col.v(r)}
                </Td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
