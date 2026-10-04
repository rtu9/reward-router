import { count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { outboxMessages } from "@/db/schema";
import { requirePrincipal } from "@/lib/auth";
import { pollAndRelayBatch } from "@/lib/outbox-relay";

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
    return Response.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    await requirePrincipal("admin");

    let batchSize = 50;
    try {
      const body = (await request.json()) as { batchSize?: unknown };
      if (typeof body.batchSize === "number" && body.batchSize > 0 && body.batchSize <= 200) {
        batchSize = Math.floor(body.batchSize);
      }
    } catch {
      // Body is optional; default to 50
    }

    const result = await pollAndRelayBatch({
      lockOwner: "admin-api-relay",
      batchSize,
      handler: async (topic, messageKey, _payload) => {
        // In serverless environment, log dispatched event. External webhooks/consumers can be plugged in here.
        console.log(`[outbox-relay] Dispatched event topic=${topic} key=${messageKey}`);
      },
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
    const status = message === "AUTHENTICATION_REQUIRED" ? 401 : message === "AUTHORIZATION_REQUIRED" ? 403 : 500;
    return Response.json({ error: message }, { status });
  }
}
