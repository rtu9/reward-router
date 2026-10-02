import { getSqlPool } from "@/db/client";
import { getRuntimeConfig } from "@/lib/config/runtime";

export async function GET() {
  try {
    getRuntimeConfig();
    await (await getSqlPool()).request().query("SELECT 1 AS ready");
    return Response.json(
      { ok: true, service: "reward-router", database: "azure-sql" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "READINESS_CHECK_FAILED";
    return Response.json(
      { ok: false, service: "reward-router", error: message },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
