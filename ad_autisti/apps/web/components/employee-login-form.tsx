"use client";

import { useActionState, useRef } from "react";
import Image from "next/image";
import { loginEmployeeAction } from "@/app/dipendenti/login/actions";
import type { ThemeName } from "@/lib/theme";
import { ThemeToggle } from "@/components/theme-toggle";

type EmployeeLoginFormProps = {
  initialTheme: ThemeName;
};

const initialEmployeeLoginState = {
  email: "",
  message: null,
  remember: false,
};

export function EmployeeLoginForm({ initialTheme }: EmployeeLoginFormProps) {
  const [state, formAction, isPending] = useActionState(loginEmployeeAction, initialEmployeeLoginState);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <main className="dipendenti-page-shell relative flex min-h-dvh items-center justify-center px-4 py-10 text-dipendenti-text transition-colors sm:px-6 dark:text-dipendenti-dark-100">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle initialTheme={initialTheme} shape="pillow" tone="dipendenti" />
      </div>

      <div className="grid w-full max-w-md justify-items-center gap-6">
        <Image
          alt="AD Premium"
          className="h-auto w-[110px] max-w-full dark:hidden"
          height={90}
          loading="eager"
          src="/img/ad-premium.png"
          width={90}
        />
        <Image
          alt="AD Premium"
          className="hidden h-auto w-[110px] max-w-full dark:block"
          height={90}
          loading="eager"
          src="/img/ad-premium-inv.png"
          width={90}
        />

        <section
          className="dipendenti-glass-strong grid w-full gap-5 rounded-3xl border p-6 transition-colors sm:p-8"
          aria-labelledby="dipendenti-login-title"
        >
          <h1
            className="dipendenti-title-condensed text-center text-[2.4rem] leading-none text-dipendenti-text dark:text-dipendenti-dark-100"
            id="dipendenti-login-title"
          >
            Portale dipendenti
          </h1>

          {state.message ? (
            <div className="rounded-2xl border border-red-600/20 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {state.message}
            </div>
          ) : null}

          <form action={formAction} className="grid gap-4" ref={formRef}>
            <label className="grid gap-1.5 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
              <span className="pl-4">Email</span>
              <input
                className="min-h-12 w-full rounded-full border border-[color:var(--dipendenti-glass-border)] bg-[var(--dipendenti-glass-muted)] px-4 py-2 text-base text-dipendenti-text outline-none transition placeholder:text-dipendenti-muted/70 focus:border-dipendenti-primary focus:ring-4 focus:ring-dipendenti-primary/15 dark:text-dipendenti-dark-100 dark:placeholder:text-dipendenti-dark-300/60 dark:focus:border-dipendenti-dark-300 dark:focus:ring-dipendenti-dark-300/20"
                autoComplete="email"
                defaultValue={state.email}
                enterKeyHint="next"
                name="email"
                placeholder="nome@azienda.it"
                required
                type="email"
              />
            </label>

            <label className="grid gap-1.5 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
              <span className="pl-4">Password</span>
              <input
                className="min-h-12 w-full rounded-full border border-[color:var(--dipendenti-glass-border)] bg-[var(--dipendenti-glass-muted)] px-4 py-2 text-base text-dipendenti-text outline-none transition placeholder:text-dipendenti-muted/70 focus:border-dipendenti-primary focus:ring-4 focus:ring-dipendenti-primary/15 dark:text-dipendenti-dark-100 dark:placeholder:text-dipendenti-dark-300/60 dark:focus:border-dipendenti-dark-300 dark:focus:ring-dipendenti-dark-300/20"
                autoComplete="current-password"
                enterKeyHint="done"
                name="password"
                placeholder="Password"
                required
                type="password"
              />
            </label>

            <label className="mt-2.5 flex items-center gap-2.5 pl-4 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
              <input
                className="size-5 rounded-full border-dipendenti-border text-dipendenti-primary accent-dipendenti-primary dark:border-dipendenti-dark-700 dark:accent-dipendenti-dark-300"
                defaultChecked={state.remember}
                name="remember"
                type="checkbox"
              />
              <span>Ricordami su questo dispositivo</span>
            </label>

            <button
              className="min-h-12 rounded-full border border-dipendenti-primary bg-dipendenti-primary px-5 font-light text-dipendenti-on-primary transition hover:bg-dipendenti-primary-hover disabled:cursor-not-allowed disabled:opacity-65 dark:border-dipendenti-dark-300 dark:bg-dipendenti-dark-300 dark:text-dipendenti-dark-950 dark:hover:bg-dipendenti-dark-100"
              disabled={isPending}
              onClick={() => formRef.current?.requestSubmit()}
              type="button"
            >
              {isPending ? "Accesso in corso" : "Accedi"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
