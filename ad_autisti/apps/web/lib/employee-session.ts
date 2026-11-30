import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  EMPLOYEE_SESSION_COOKIE_NAME,
  type EmployeeAuthMeResponse,
  type EmployeeAuthUser,
} from "@adam/types";

const DEFAULT_API_INTERNAL_URL = "http://localhost:3001";

function getApiBaseUrl(): string {
  const value = process.env.API_INTERNAL_URL ?? DEFAULT_API_INTERNAL_URL;
  return value.endsWith("/") ? value : `${value}/`;
}

export const getEmployeeSessionUser = cache(async (): Promise<EmployeeAuthUser | null> => {
  const cookieStore = await cookies();

  if (!cookieStore.has(EMPLOYEE_SESSION_COOKIE_NAME)) {
    return null;
  }

  try {
    const response = await fetch(new URL("employee-auth/me", getApiBaseUrl()), {
      cache: "no-store",
      headers: {
        cookie: cookieStore.toString(),
      },
    });

    if (!response.ok) {
      return null;
    }

    const session = (await response.json()) as EmployeeAuthMeResponse;
    return session.user;
  } catch {
    return null;
  }
});

export async function verifyEmployeeSession(): Promise<EmployeeAuthUser> {
  const user = await getEmployeeSessionUser();

  if (!user) {
    redirect("/dipendenti/login");
  }

  return user;
}
