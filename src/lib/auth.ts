import { headers } from "next/headers";
import { ensurePrincipalAccount, hasApplicationRole } from "@/lib/account-service";
import { auth } from "@/lib/auth-server";

export type AppRole = "authenticated" | "admin";
export interface AppPrincipal {
  userId: string;
  email: string;
  roles: AppRole[];
}

export async function getPrincipal(): Promise<AppPrincipal | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const principal: AppPrincipal = {
    userId: session.user.id,
    email: session.user.email,
    roles: ["authenticated"],
  };
  await ensurePrincipalAccount(principal);
  if (await hasApplicationRole(principal.userId, "admin")) principal.roles.push("admin");
  return principal;
}

export async function requirePrincipal(role: AppRole = "authenticated") {
  const principal = await getPrincipal();
  if (!principal) throw new Error("AUTHENTICATION_REQUIRED");
  if (!principal.roles.includes(role)) throw new Error("AUTHORIZATION_REQUIRED");
  return principal;
}
