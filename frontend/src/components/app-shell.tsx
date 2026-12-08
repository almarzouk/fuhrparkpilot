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
  UserCircle,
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
            <p className="mb-1.5 px-3 text-xs font-semibold tracking-wide text-muted uppercase">{t(`groups.${g.group}`)}</p>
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
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active ? 'bg-brand-50 text-brand-800' : 'text-muted hover:bg-surface hover:text-ink',
                      )}
                    >
                      <Icon className="size-4.5 shrink-0" aria-hidden />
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
      <div className="px-3 pb-6">
        <Logo href="/app" />
        <p className="mt-3 truncate text-xs text-muted" title={u.tenant.name}>
          {u.tenant.name}
        </p>
      </div>
      <div className="flex-1 overflow-y-auto">
        <NavLinks role={u.role} onNavigate={() => setOpen(false)} />
      </div>
      <div className="mt-6 border-t border-line pt-4">
        <Link href="/app/profil" className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface" onClick={() => setOpen(false)}>
          <UserCircle className="size-8 text-slate-400" aria-hidden />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{u.name}</span>
            <span className="block truncate text-xs text-muted">{tr(u.role)}</span>
          </span>
        </Link>
        <div className="mt-2 flex items-center justify-between px-1">
          <LocaleSwitcher />
          <button onClick={logout} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted hover:bg-surface hover:text-ink">
            <LogOut className="size-4" aria-hidden />
            {t('logout')}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[16rem_1fr]">
      <aside className="hidden border-r border-line bg-white px-3 py-5 lg:block">
        <div className="sticky top-5 h-[calc(100vh-2.5rem)]">{sidebar}</div>
      </aside>
      <header className="flex h-14 items-center justify-between border-b border-line bg-white px-4 lg:hidden">
        <Logo href="/app" />
        <button onClick={() => setOpen(true)} className="rounded-md p-2 hover:bg-surface" aria-label={t('openMenu')} aria-expanded={open}>
          <Menu className="size-5" aria-hidden />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t('main')}>
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-white px-3 py-5 shadow-xl">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-3 rounded-md p-1.5 hover:bg-surface" aria-label={t('closeMenu')}>
              <X className="size-5" aria-hidden />
            </button>
            {sidebar}
          </div>
        </div>
      )}
      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        {u.is_demo && (
          <div className="mb-5">
            <Badge tone="amber">{t('demoReadOnly')}</Badge>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
