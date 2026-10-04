import { getSqlPool } from "@/db/client";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { sanitizeErrorMessage } from "@/lib/http-errors";

export async function GET() {
  try {
    getRuntimeConfig();
    await (await getSqlPool()).request().query("SELECT 1 AS health");
    return Response.json(
      { ok: true, service: "reward-router", database: "azure-sql" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { ok: false, service: "reward-router", error: sanitizeErrorMessage(error, "HEALTH_CHECK_FAILED") },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
