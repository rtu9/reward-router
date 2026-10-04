import { count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { outboxMessages } from "@/db/schema";
import { requirePrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { createOutboxDispatchHandler } from "@/lib/outbox-dispatch";
import { pollAndRelayBatch } from "@/lib/outbox-relay";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

export async function GET() {
  try {
    await requirePrincipal("admin");
    const db = await getDb();

    const pendingCount = await db
      .select({ val: count() })
      .from(outboxMessages)
      .where(eq(outboxMessages.status, "pending"));
    const inFlightCount = await db
      .select({ val: count() })
      .from(outboxMessages)
      .where(eq(outboxMessages.status, "in_flight"));
    const deliveredCount = await db
      .select({ val: count() })
      .from(outboxMessages)
      .where(eq(outboxMessages.status, "delivered"));
    const deadLetterCount = await db
      .select({ val: count() })
      .from(outboxMessages)
      .where(eq(outboxMessages.status, "dead_letter"));

    return Response.json(
      {
        pending: pendingCount[0]?.val ?? 0,
        inFlight: inFlightCount[0]?.val ?? 0,
        delivered: deliveredCount[0]?.val ?? 0,
        deadLetter: deadLetterCount[0]?.val ?? 0,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status = message === "AUTHENTICATION_REQUIRED" ? 401 : message === "AUTHORIZATION_REQUIRED" ? 403 : 500;
    return Response.json({ error: sanitizeErrorMessage(error, "REQUEST_FAILED") }, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requirePrincipal("admin");
    assertSameOrigin(request);
    const runtime = getRuntimeConfig();

    const result = await pollAndRelayBatch({
      lockOwner: "admin-api-relay",
      batchSize: runtime.outboxBatchSize,
      leaseDurationSeconds: runtime.outboxLeaseDurationSeconds,
      maxAttempts: runtime.outboxMaxAttempts,
      backoffMultiplierSeconds: runtime.outboxBackoffMultiplierSeconds,
      handler: createOutboxDispatchHandler(),
    });

    return Response.json(
      {
        ok: true,
        ...result,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status =
      message === "AUTHENTICATION_REQUIRED"
        ? 401
        : message === "AUTHORIZATION_REQUIRED" || isSameOriginError(error)
          ? 403
          : 500;
    return Response.json({ error: sanitizeErrorMessage(error, "REQUEST_FAILED") }, { status });
  }
}
