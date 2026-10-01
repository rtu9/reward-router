import { type NextRequest, NextResponse } from "next/server";

interface PrincipalShape {
  userRoles?: string[];
}
function rolesFrom(request: NextRequest) {
  const productionPrincipal = request.headers.get("x-ms-client-principal");
  const ciPrincipal =
    process.env.CI === "true" && process.env.NODE_ENV !== "production" && process.env.CI_AUTH_TESTING === "true"
      ? request.headers.get("x-ci-client-principal")
      : null;
  const encoded = productionPrincipal ?? ciPrincipal;
  if (!encoded) return [];
  try {
    const value = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as PrincipalShape;
    return Array.isArray(value.userRoles) ? value.userRoles : [];
  } catch {
    return [];
  }
}

export function proxy(request: NextRequest) {
  const roles = rolesFrom(request);
  if (!roles.includes("authenticated")) return new NextResponse("Authentication required", { status: 401 });
  if (request.nextUrl.pathname.startsWith("/admin") && !roles.includes("admin")) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/orders/:path*", "/redeem/:path*", "/admin/:path*"] };
