import { closeDb } from "../src/db/client";
import { getRuntimeConfig } from "../src/lib/config/runtime";
import { pollAndRelayBatch } from "../src/lib/outbox-relay";

const runtime = getRuntimeConfig();
const lockOwner = process.env.RELAY_LOCK_OWNER;
if (!lockOwner) throw new Error("MISSING_RELAY_LOCK_OWNER");

try {
  const result = await pollAndRelayBatch({
    lockOwner,
    batchSize: runtime.outboxBatchSize,
    leaseDurationSeconds: runtime.outboxLeaseDurationSeconds,
    maxAttempts: runtime.outboxMaxAttempts,
    backoffMultiplierSeconds: runtime.outboxBackoffMultiplierSeconds,
    handler: async (topic, key, _payload) => {
      console.log(`[relay] Dispatched topic=${topic} key=${key}`);
    },
  });

  console.log(
    `[relay] Outbox batch complete: processed=${result.processed}, delivered=${result.delivered}, failed=${result.failed}`,
  );
} finally {
  await closeDb();
}
