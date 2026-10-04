import { createHmac, timingSafeEqual } from "node:crypto";
import { affiliateWebhookSecretName, normalizeAffiliateNetwork } from "@/lib/affiliate/network";
import { getRewardRuntimeConfig } from "@/lib/config/runtime";

function requiredSignature(request: Request) {
  const signature = request.headers.get("x-affiliate-signature");
  if (!signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) throw new Error("INVALID_AFFILIATE_SIGNATURE");
  return signature.slice("sha256=".length);
}

function requiredTimestamp(request: Request) {
  const raw = request.headers.get("x-affiliate-timestamp");
  if (!raw || !/^\d+$/.test(raw)) throw new Error("INVALID_AFFILIATE_TIMESTAMP");
  const timestamp = Number(raw);
  if (!Number.isSafeInteger(timestamp)) throw new Error("INVALID_AFFILIATE_TIMESTAMP");
  return timestamp;
}

export function verifyAffiliateWebhook(request: Request, body: string, network: string, now = Date.now()) {
  const normalizedNetwork = normalizeAffiliateNetwork(network);
  const secretName = affiliateWebhookSecretName(normalizedNetwork);
  const secret = process.env[secretName];
  if (!secret) throw new Error(`MISSING_${secretName}`);

  const timestamp = requiredTimestamp(request);
  const config = getRewardRuntimeConfig();
  if (Math.abs(Math.floor(now / 1_000) - timestamp) > config.affiliateWebhookMaxAgeSeconds) {
    throw new Error("STALE_AFFILIATE_WEBHOOK");
  }

  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`, "utf8").digest("hex");
  const actualBuffer = Buffer.from(requiredSignature(request), "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
    throw new Error("INVALID_AFFILIATE_SIGNATURE");
  }
}
