import { redirect } from "next/navigation";
import { EmployeeLoginForm } from "@/components/employee-login-form";
import { getEmployeeSessionUser } from "@/lib/employee-session";
import { getRequestTheme } from "@/lib/theme-server";

export default async function DipendentiLoginPage() {
  const user = await getEmployeeSessionUser();
  if (user) {
    redirect("/dipendenti");
  }

  const theme = await getRequestTheme();
  return <EmployeeLoginForm initialTheme={theme} />;
}
