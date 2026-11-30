import Link from "next/link";
import { notFound } from "next/navigation";
import { EmployeeReportForm } from "@/components/employee-report-form";
import { EmployeePortalShell } from "@/components/employee-portal-shell";
import { verifyEmployeeSession } from "@/lib/employee-session";
import { getEmployeeReport } from "@/lib/employee-reports";
import { getRequestTheme } from "@/lib/theme-server";

type EmployeeReportPageProps = {
  params: Promise<{
    housekeepingId: string;
  }>;
};

export default async function EmployeeReportPage({ params }: EmployeeReportPageProps) {
  await verifyEmployeeSession();
  const theme = await getRequestTheme();
  const { housekeepingId } = await params;
  const id = Number(housekeepingId);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const report = await getEmployeeReport(id);
  if (!report) {
    notFound();
  }

  return (
    <EmployeePortalShell subtitle={[report.aptCode, report.operationName, report.checkoutTime].filter(Boolean).join(" · ")} theme={theme} title={report.structureName}>
      <Link className="text-sm text-dipendenti-primary dark:text-dipendenti-dark-100" href={`/dipendenti?date=${report.checkout}`}>
        Torna alle attività
      </Link>
      <EmployeeReportForm report={report} />
    </EmployeePortalShell>
  );
}
