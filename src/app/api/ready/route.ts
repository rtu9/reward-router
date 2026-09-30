import { getRuntimeConfig } from "@/lib/config/runtime";
import { createStoreRepository } from "@/lib/repository";

export async function GET() {
  try {
    const config = getRuntimeConfig();
    const repository = createStoreRepository();
    await repository.listEnabledStores();
    return Response.json(
      { ok: true, service: "reward-router", databaseMode: config.databaseMode },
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
