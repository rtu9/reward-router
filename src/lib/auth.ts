import { headers } from "next/headers";

export type AppRole = "authenticated" | "admin";
export interface AppPrincipal {
  userId: string;
  email: string;
  roles: AppRole[];
}
interface SwaPrincipal {
  userId?: string;
  userDetails?: string;
  userRoles?: string[];
}

function decodePrincipal(value: string): AppPrincipal {
  let parsed: SwaPrincipal;
  try {
    parsed = JSON.parse(Buffer.from(value, "base64").toString("utf8")) as SwaPrincipal;
  } catch {
    throw new Error("INVALID_CLIENT_PRINCIPAL");
  }
  if (!parsed.userId || !parsed.userDetails || !Array.isArray(parsed.userRoles))
    throw new Error("INVALID_CLIENT_PRINCIPAL");
  const roles = parsed.userRoles.filter((role): role is AppRole => role === "authenticated" || role === "admin");
  if (!roles.includes("authenticated")) throw new Error("AUTHENTICATION_REQUIRED");
  return { userId: parsed.userId, email: parsed.userDetails, roles };
}

export async function getPrincipal(): Promise<AppPrincipal | null> {
  const requestHeaders = await headers();
  const swa = requestHeaders.get("x-ms-client-principal");
  if (swa) return decodePrincipal(swa);

  // CI-only bridge. The value is generated from the single SQL test identity in
  // GitHub Actions. It is deliberately impossible to enable in production.
  if (process.env.CI === "true" && process.env.NODE_ENV !== "production" && process.env.CI_AUTH_TESTING === "true") {
    const ci = requestHeaders.get("x-ci-client-principal");
    if (ci) return decodePrincipal(ci);
  }
  return null;
}

export async function requirePrincipal(role: AppRole = "authenticated") {
  const principal = await getPrincipal();
  if (!principal) throw new Error("AUTHENTICATION_REQUIRED");
  if (!principal.roles.includes(role)) throw new Error("AUTHORIZATION_REQUIRED");
  return principal;
}
