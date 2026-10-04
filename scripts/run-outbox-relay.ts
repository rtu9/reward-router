import { closeDb } from "../src/db/client";
import { pollAndRelayBatch } from "../src/lib/outbox-relay";

const lockOwner = `scheduler-worker-${process.env.GITHUB_RUN_ID ?? "manual"}`;
const batchSize = Number(process.env.RELAY_BATCH_SIZE ?? "50");

try {
  const result = await pollAndRelayBatch({
    lockOwner,
    batchSize,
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
