import { getPrincipal } from "@/lib/auth";
import { sanitizeErrorMessage } from "@/lib/http-errors";

export async function GET() {
  try {
    const principal = await getPrincipal();
    if (!principal) return Response.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    return Response.json(
      { userId: principal.userId, email: principal.email, roles: principal.roles },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "AUTHENTICATION_REQUIRED") {
      return Response.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    }
    return Response.json(
      { error: sanitizeErrorMessage(error, "ACCOUNT_LOOKUP_FAILED") },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
