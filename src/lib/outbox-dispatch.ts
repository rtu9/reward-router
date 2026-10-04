import { createHmac } from "node:crypto";

export interface OutboxDispatchConfig {
  url: URL;
  secret: string;
  timeoutMs: number;
}

function requiredValue(value: string | undefined, name: string) {
  if (!value || value.trim().length === 0) throw new Error(`MISSING_${name}`);
  return value;
}

function requiredTimeout(value: string | undefined) {
  const timeoutMs = Number(requiredValue(value, "OUTBOX_DISPATCH_TIMEOUT_MS"));
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new Error("INVALID_OUTBOX_DISPATCH_TIMEOUT_MS");
  }
  return timeoutMs;
}

export function getOutboxDispatchConfig(env: NodeJS.ProcessEnv = process.env): OutboxDispatchConfig {
  const rawUrl = requiredValue(env.OUTBOX_DISPATCH_URL, "OUTBOX_DISPATCH_URL");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("INVALID_OUTBOX_DISPATCH_URL");
  }
  if (url.protocol !== "https:" && !(env.NODE_ENV !== "production" && url.protocol === "http:")) {
    throw new Error("OUTBOX_DISPATCH_URL_MUST_USE_TLS");
  }

  return {
    url,
    secret: requiredValue(env.OUTBOX_DISPATCH_SECRET, "OUTBOX_DISPATCH_SECRET"),
    timeoutMs: requiredTimeout(env.OUTBOX_DISPATCH_TIMEOUT_MS),
  };
}

export function createOutboxDispatchHandler(env: NodeJS.ProcessEnv = process.env) {
  const config = getOutboxDispatchConfig(env);

  return async (topic: string, messageKey: string, payload: unknown): Promise<void> => {
    const body = JSON.stringify({ messageKey, payload, topic });
    if (!body) throw new Error("INVALID_OUTBOX_PAYLOAD");

    const timestamp = Math.floor(Date.now() / 1_000).toString();
    const signature = createHmac("sha256", config.secret).update(`${timestamp}.${body}`, "utf8").digest("hex");

    let response: Response;
    try {
      response = await fetch(config.url, {
        body,
        headers: {
          "content-type": "application/json",
          "x-reward-router-signature": `sha256=${signature}`,
          "x-reward-router-timestamp": timestamp,
        },
        method: "POST",
        signal: AbortSignal.timeout(config.timeoutMs),
      });
    } catch {
      throw new Error("OUTBOX_DISPATCH_UNREACHABLE");
    }

    if (!response.ok) throw new Error(`OUTBOX_DISPATCH_REJECTED_${response.status}`);
  };
}
