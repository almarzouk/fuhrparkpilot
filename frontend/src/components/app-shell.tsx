'use client';

import clsx from 'clsx';
import {
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  CalendarPlus,
  CarFront,
  ClipboardCheck,
  Gauge,
  History,
  IdCard,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  Menu,
  ReceiptEuro,
  Settings,
  TriangleAlert,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { can, useLogout, useMe } from '@/lib/session';
import type { Role } from '@/lib/types';
import { CarShapes } from './car';
import { LocaleSwitcher, Logo } from './chrome';
import { Badge, ErrorState, Spinner } from './ui';

interface NavItem {
  href: string;
  key: string;
  icon: typeof LayoutDashboard;
  show: (r: Role) => boolean;
}

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'overview',
    items: [
      { href: '/app', key: 'dashboard', icon: LayoutDashboard, show: can.office },
      { href: '/app/mein', key: 'my', icon: Gauge, show: can.driverPortal },
    ],
  },
  {
    group: 'fleet',
    items: [
      { href: '/app/fahrzeuge', key: 'vehicles', icon: CarFront, show: (r) => r !== 'fahrer' },
      { href: '/app/fahrer', key: 'drivers', icon: Users, show: can.office },
    ],
  },
  {
    group: 'compliance',
    items: [
      { href: '/app/kontrollen', key: 'checks', icon: IdCard, show: can.licenceData },
      { href: '/app/fristen', key: 'deadlines', icon: CalendarClock, show: can.inspections },
      { href: '/app/pruefungen', key: 'inspections', icon: ClipboardCheck, show: can.inspections },
      { href: '/app/unterweisungen', key: 'instructions', icon: BookOpenCheck, show: can.instructions },
    ],
  },
  {
    group: 'operations',
    items: [
      { href: '/app/pool', key: 'pool', icon: CalendarPlus, show: can.pool },
      { href: '/app/buchungen', key: 'bookings', icon: ListChecks, show: can.pool },
      { href: '/app/schaeden', key: 'damages', icon: TriangleAlert, show: can.damages },
      { href: '/app/werkstatt', key: 'repairs', icon: Wrench, show: can.repairOrders },
      { href: '/app/kosten', key: 'costs', icon: ReceiptEuro, show: can.costs },
    ],
  },
  {
    group: 'admin',
    items: [
      { href: '/app/berichte', key: 'reports', icon: BarChart3, show: can.office },
      { href: '/app/postausgang', key: 'outbox', icon: Mail, show: can.staff },
      { href: '/app/protokoll', key: 'audit', icon: History, show: can.admin },
      { href: '/app/verwaltung', key: 'admin', icon: Settings, show: can.admin },
    ],
  },
];

function NavLinks({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const t = useTranslations('nav');
  const path = usePathname();
  return (
    <nav aria-label={t('main')} className="space-y-6">
      {NAV.map((g) => {
        const items = g.items.filter((i) => i.show(role));
        if (!items.length) return null;
        return (
          <div key={g.group}>
            <p className="mb-1 px-3.5 text-[0.8125rem] font-semibold text-chalk">{t(`groups.${g.group}`)}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const active = i.href === '/app' ? path === '/app' : path.startsWith(i.href);
                const Icon = i.icon;
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={clsx(
                        'flex items-center gap-3 rounded-xl px-3.5 pt-2.5 pb-2 text-[0.9375rem] leading-tight font-semibold transition-colors',
                        active ? 'bg-white text-asphalt' : 'text-[#dce2e7] hover:bg-white/10 hover:text-white',
                      )}
                    >
                      <Icon className={clsx('-mt-0.5 size-5 shrink-0', active ? 'text-brand-600' : 'text-chalk')} aria-hidden />
                      {t(i.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const t = useTranslations('nav');
  const tr = useTranslations('roles');
  const router = useRouter();
  const path = usePathname();
  const logout = useLogout();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [me.error, router, path]);

  if (me.isLoading || (me.error instanceof ApiError && me.error.status === 401)) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner label={t('loading')} />
      </div>
    );
  }
  if (me.error || !me.data) return <ErrorState error={me.error} retry={() => me.refetch()} />;
  const u = me.data;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-3.5 pb-6">
        <Logo href="/app" onAsphalt />
        <p className="mt-2 truncate text-sm text-chalk" title={u.tenant.name}>
          {u.tenant.name}
        </p>
      </div>
      <div className="-mx-1 flex-1 overflow-y-auto px-1 [scrollbar-color:#56616d_transparent] [scrollbar-width:thin]">
        <NavLinks role={u.role} onNavigate={() => setOpen(false)} />
      </div>
      <div className="mt-4 border-t border-white/15 pt-4">
        <Link href="/app/profil" className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-white/10" onClick={() => setOpen(false)}>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-400 pt-0.5 text-sm font-extrabold text-asphalt" aria-hidden>
            {u.name
              .replace(/\(.*\)/, '')
              .trim()
              .split(' ')
              .map((x) => x[0])
              .slice(0, 2)
              .join('')}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[0.9375rem] font-semibold text-white">{u.name}</span>
            <span className="block truncate text-sm text-chalk">{tr(u.role)}</span>
          </span>
        </Link>
        <div className="mt-2 flex items-center justify-between px-1">
          <LocaleSwitcher className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-[#dce2e7] hover:bg-white/10 hover:text-white" />
          <button onClick={logout} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-[#dce2e7] hover:bg-white/10 hover:text-white">
            <LogOut className="size-4" aria-hidden />
            {t('logout')}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[17rem_1fr]">
      <CarShapes />
      <aside className="on-asphalt asphalt hidden px-4 py-6 lg:block">
        <div className="sticky top-6 h-[calc(100vh-3rem)]">{sidebar}</div>
      </aside>
      <header className="on-asphalt asphalt sticky top-0 z-30 flex h-16 items-center justify-between px-4 lg:hidden">
        <Logo href="/app" onAsphalt />
        <button onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-xl text-white hover:bg-white/10" aria-label={t('openMenu')} aria-expanded={open}>
          <Menu className="size-6" aria-hidden />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t('main')}>
          <div className="absolute inset-0 bg-black/55" onClick={() => setOpen(false)} />
          <div className="on-asphalt asphalt absolute inset-y-0 left-0 w-[min(20rem,88vw)] px-4 py-5 shadow-2xl">
            <button onClick={() => setOpen(false)} className="absolute top-3.5 right-3 grid size-11 place-items-center rounded-xl text-white hover:bg-white/10" aria-label={t('closeMenu')}>
              <X className="size-6" aria-hidden />
            </button>
            {sidebar}
          </div>
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-[100rem] min-w-0 px-4 py-7 sm:px-7 lg:px-10 lg:py-9">
        {u.is_demo && (
          <div className="mb-4">
            <Badge tone="amber">{t('demoReadOnly')}</Badge>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
