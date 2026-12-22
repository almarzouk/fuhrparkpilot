"use client";

import { Languages } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { api } from "@/lib/api";
import { CarShapes } from "./car";

export const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export function DemoBanner() {
  const t = useTranslations("chrome");
  if (!DEMO) return null;
  return (
    <div
      className="bg-[#ffc533] px-4 pt-2 pb-1.5 text-center text-[0.8125rem] leading-tight font-semibold text-[#2b1d00] print:hidden"
      role="note"
    >
      {t("demoBanner")}
      <span className="max-sm:hidden"> · {t("demoBannerMore")}</span>
    </div>
  );
}

export function LocaleSwitcher({ className }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("chrome");
  const next = locale === "de" ? "en" : "de";
  return (
    <button
      type="button"
      onClick={() => {
        document.cookie = `locale=${next}; path=/; max-age=31536000; samesite=lax`;
        // Logged-in users keep the choice in their profile (ignored for demo accounts).
        api("/me/locale", { method: "PUT", body: { locale: next } }).catch(() => undefined);
        router.refresh();
      }}
      className={
        className ??
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted hover:bg-white hover:text-ink"
      }
      title={t("switchLanguage")}
      lang={next}
    >
      <Languages className="size-4" aria-hidden />
      {next === "en" ? "English" : "Deutsch"}
      <span className="sr-only" lang={locale}>
        {" "}
        ({t("switchLanguage")})
      </span>
    </button>
  );
}

/** A parking bay seen from above with one car in it. */
export function Logo({ href = "/", onAsphalt }: { href?: string; onAsphalt?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight ${onAsphalt ? "text-white" : "text-ink"}`}
    >
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
        <rect width="34" height="34" rx="9" fill="#2cc0f5" />
        <path d="M7.500 28V6.500h19V28" fill="none" stroke="#fff" strokeWidth="2.200" />
        <path d="M17 9.500c3.300 0 4.700 1.400 4.900 4.200.3 4 .3 8.500 0 12.400-.2 2.600-1.600 3.900-4.900 3.900s-4.700-1.300-4.900-3.900c-.3-3.900-.3-8.400 0-12.400.2-2.800 1.600-4.200 4.900-4.200Z" fill="#1c2127" />
        <path d="M13.700 17.300c1.700-1.500 4.900-1.500 6.600 0l-.8 2.700h-5zM14.300 25.400h5.400l.5 1.900c-1.500 1-4.900 1-6.400 0z" fill="#8fd8f6" />
      </svg>
      <span className="pt-0.5">FuhrparkPilot</span>
    </Link>
  );
}

export function SiteFooter() {
  const t = useTranslations("chrome");
  return (
    <footer className="on-asphalt asphalt text-chalk print:hidden">
      <div className="mx-auto flex max-w-[82rem] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-9 text-[0.9375rem]">
        <p>© 2026 FuhrparkPilot · {t("footerNote")}</p>
        <nav aria-label={t("legalNav")} className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/impressum" className="hover:text-white hover:underline">
            {t("imprint")}
          </Link>
          <Link href="/datenschutz" className="hover:text-white hover:underline">
            {t("privacy")}
          </Link>
          <Link href="/barrierefreiheit" className="hover:text-white hover:underline">
            {t("accessibility")}
          </Link>
          <LocaleSwitcher className="inline-flex items-center gap-1.5 hover:text-white" />
        </nav>
      </div>
    </footer>
  );
}

export function PublicShell({
  children,
  right,
}: {
  children: ReactNode;
  right?: ReactNode;
}) {
  const t = useTranslations("chrome");
  return (
    <div className="flex min-h-screen flex-col">
      <CarShapes />
      <header className="on-asphalt asphalt relative z-10">
        <div className="mx-auto flex h-18 max-w-[82rem] items-center justify-between px-5">
          <Logo onAsphalt />
          <div className="flex items-center gap-3">
            {right ?? (
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-xl bg-white px-5 pt-0.5 font-bold text-asphalt transition-colors hover:bg-brand-100"
              >
                {t("login")}
              </Link>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
