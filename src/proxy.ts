import { type NextRequest, NextResponse } from "next/server";
import { hasApplicationRole } from "@/lib/account-service";
import { auth } from "@/lib/auth-server";

const AUTHENTICATED_PREFIXES = ["/dashboard", "/orders", "/redeem", "/api/me", "/api/redeem", "/api/missing-reward"];
const ADMIN_PREFIXES = ["/admin", "/api/admin"];

function requiresPrefix(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function signInRedirect(request: NextRequest) {
  const callbackURL = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  const signInURL = new URL("/sign-in", request.url);
  signInURL.searchParams.set("callbackURL", callbackURL);
  return NextResponse.redirect(signInURL, 302);
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isAdminRoute = requiresPrefix(pathname, ADMIN_PREFIXES);
  const isAuthenticatedRoute = isAdminRoute || requiresPrefix(pathname, AUTHENTICATED_PREFIXES);
  if (!isAuthenticatedRoute) return NextResponse.next();

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return signInRedirect(request);

  if (isAdminRoute && !(await hasApplicationRole(session.user.id, "admin"))) {
    if (pathname.startsWith("/api/")) return Response.json({ error: "AUTHORIZATION_REQUIRED" }, { status: 403 });
    return NextResponse.rewrite(new URL("/forbidden", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/orders/:path*",
    "/redeem/:path*",
    "/api/me",
    "/api/redeem/:path*",
    "/api/missing-reward",
    "/admin/:path*",
    "/api/admin/:path*",
  ],
};
