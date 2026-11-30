import Link from "next/link";
import { EmployeePortalShell } from "@/components/employee-portal-shell";
import { verifyEmployeeSession } from "@/lib/employee-session";
import { getEmployeeReportActivities, todayInRome } from "@/lib/employee-reports";
import { getRequestTheme } from "@/lib/theme-server";

type DipendentiPageProps = {
  searchParams: Promise<{
    date?: string;
  }>;
};

export default async function DipendentiPage({ searchParams }: DipendentiPageProps) {
  await verifyEmployeeSession();
  const theme = await getRequestTheme();
  const params = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? params.date! : todayInRome();
  const report = await getEmployeeReportActivities(date);
  const activities = report?.activities ?? [];

  return (
    <EmployeePortalShell subtitle="Qui ci sono solo le attività assegnate a te." theme={theme} title="Report">
      <form className="dipendenti-glass-strong grid gap-3 rounded-3xl border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" method="get">
        <label className="grid gap-1.5 text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
          <span className="pl-4">Data</span>
          <input
            className="min-h-12 rounded-full border border-[color:var(--dipendenti-glass-border)] bg-[var(--dipendenti-glass-muted)] px-4 text-dipendenti-text dark:text-dipendenti-dark-100"
            defaultValue={date}
            name="date"
            type="date"
          />
        </label>
        <button className="min-h-12 rounded-full bg-dipendenti-primary px-5 text-dipendenti-on-primary dark:bg-dipendenti-dark-300 dark:text-dipendenti-dark-950" type="submit">
          Mostra
        </button>
      </form>

      {activities.length === 0 ? (
        <section className="dipendenti-glass-strong rounded-3xl border px-5 py-10 text-center">
          <p>Nessuna attività assegnata a te per questa data.</p>
        </section>
      ) : (
        <ul className="grid gap-3">
          {activities.map((activity) => (
            <li key={activity.id}>
              <Link
                className="dipendenti-glass-strong grid gap-1 rounded-3xl border px-5 py-4 transition hover:border-dipendenti-primary"
                href={`/dipendenti/report/${activity.id}`}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-lg">{activity.structureName}</span>
                  <span className="text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">{activity.checkoutTime || "Orario libero"}</span>
                </span>
                <span className="text-sm text-dipendenti-muted dark:text-dipendenti-dark-300">
                  {[activity.aptCode, activity.operationName].filter(Boolean).join(" · ")}
                </span>
                <span className="text-xs uppercase tracking-[0.14em] text-dipendenti-primary dark:text-dipendenti-dark-300">
                  {activity.hasReport ? "Report già compilato" : "Report da compilare"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </EmployeePortalShell>
  );
}
