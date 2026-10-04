import { getSqlPool } from "@/db/client";
import { getBetterAuthRuntimeConfig, getRewardRuntimeConfig, getRuntimeConfig } from "@/lib/config/runtime";
import { sanitizeErrorMessage } from "@/lib/http-errors";

export async function GET() {
  try {
    getRuntimeConfig();
    getBetterAuthRuntimeConfig();
    getRewardRuntimeConfig();
    await (await getSqlPool()).request().query("SELECT 1 AS ready");
    return Response.json(
      { ok: true, service: "reward-router", database: "azure-sql" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { ok: false, service: "reward-router", error: sanitizeErrorMessage(error, "READINESS_CHECK_FAILED") },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
