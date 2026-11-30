import "server-only";

import { cookies } from "next/headers";
import type { EmployeeReportActivitiesResponse, EmployeeReportDetail } from "@adam/types";

const DEFAULT_API_INTERNAL_URL = "http://localhost:3001";

function getApiBaseUrl(): string {
  const value = process.env.API_INTERNAL_URL ?? DEFAULT_API_INTERNAL_URL;
  return value.endsWith("/") ? value : `${value}/`;
}

async function employeeFetch(path: string): Promise<Response> {
  const cookieStore = await cookies();
  return fetch(new URL(path, getApiBaseUrl()), {
    cache: "no-store",
    headers: {
      cookie: cookieStore.toString(),
    },
  });
}

export async function getEmployeeReportActivities(date: string): Promise<EmployeeReportActivitiesResponse | null> {
  const response = await employeeFetch(`employee/reports?date=${encodeURIComponent(date)}`);
  if (!response.ok) return null;
  return (await response.json()) as EmployeeReportActivitiesResponse;
}

export async function getEmployeeReport(housekeepingId: number): Promise<EmployeeReportDetail | null> {
  const response = await employeeFetch(`employee/reports/${housekeepingId}`);
  if (!response.ok) return null;
  return (await response.json()) as EmployeeReportDetail;
}

export function todayInRome(): string {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Europe/Rome",
    year: "numeric",
  }).format(new Date());
}
