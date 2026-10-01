import { getPrincipal } from "@/lib/auth";

export async function GET() {
  try {
    const principal = await getPrincipal();
    if (!principal) return Response.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    return Response.json(
      { userId: principal.userId, email: principal.email, roles: principal.roles },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "INVALID_CLIENT_PRINCIPAL" }, { status: 401 });
  }
}
