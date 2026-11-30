import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { logoutEmployeeAction } from "@/app/dipendenti/login/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ThemeName } from "@/lib/theme";

type EmployeePortalShellProps = {
  children: ReactNode;
  theme: ThemeName;
  title: string;
  subtitle?: string;
};

export function EmployeePortalShell({ children, theme, title, subtitle }: EmployeePortalShellProps) {
  return (
    <main className="dipendenti-page-shell min-h-dvh px-4 py-6 text-dipendenti-text transition-colors sm:px-6 dark:text-dipendenti-dark-100">
      <div className="mx-auto grid w-full max-w-3xl gap-5">
        <header className="flex items-center justify-between gap-3">
          <Link className="inline-flex items-center gap-3" href="/dipendenti">
            <Image alt="AD Premium" className="h-auto w-12 dark:hidden" height={48} src="/img/ad-premium.png" width={48} />
            <Image alt="AD Premium" className="hidden h-auto w-12 dark:block" height={48} src="/img/ad-premium-inv.png" width={48} />
            <span>
              <span className="block text-xs font-light uppercase tracking-[0.16em] text-dipendenti-muted dark:text-dipendenti-dark-300">Portale dipendenti</span>
              <span className="dipendenti-title-condensed block text-[1.8rem] leading-none">{title}</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle initialTheme={theme} shape="pillow" tone="dipendenti" />
            <form action={logoutEmployeeAction}>
              <button
                className="min-h-10 rounded-full border border-[color:var(--dipendenti-glass-border)] px-4 text-sm text-dipendenti-primary dark:text-dipendenti-dark-100"
                type="submit"
              >
                Esci
              </button>
            </form>
          </div>
        </header>
        {subtitle ? <p className="text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">{subtitle}</p> : null}
        {children}
      </div>
    </main>
  );
}
