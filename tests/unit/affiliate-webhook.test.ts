import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { verifyAffiliateWebhook } from "@/lib/affiliate/webhook";

const secretName = "AFFILIATE_WEBHOOK_SECRET_IMPACT";
const originalSecret = process.env[secretName];
const originalIssuer = process.env.REWARD_ISSUER;
const originalMaxAge = process.env.AFFILIATE_WEBHOOK_MAX_AGE_SECONDS;

afterEach(() => {
  if (originalSecret === undefined) delete process.env[secretName];
  else process.env[secretName] = originalSecret;
  if (originalIssuer === undefined) delete process.env.REWARD_ISSUER;
  else process.env.REWARD_ISSUER = originalIssuer;
  if (originalMaxAge === undefined) delete process.env.AFFILIATE_WEBHOOK_MAX_AGE_SECONDS;
  else process.env.AFFILIATE_WEBHOOK_MAX_AGE_SECONDS = originalMaxAge;
});

function signedRequest(body: string, timestamp: number) {
  const secret = "unit-test-affiliate-secret";
  process.env[secretName] = secret;
  process.env.REWARD_ISSUER = "Amazon";
  process.env.AFFILIATE_WEBHOOK_MAX_AGE_SECONDS = "300";
  const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`, "utf8").digest("hex");
  return new Request("https://reward-router.test/api/affiliate/events", {
    method: "POST",
    headers: {
      "x-affiliate-signature": `sha256=${signature}`,
      "x-affiliate-timestamp": String(timestamp),
    },
    body,
  });
}

describe("affiliate webhook verification", () => {
  it("accepts a current HMAC-signed payload for the normalized network", () => {
    const body = JSON.stringify({ eventId: "event-1" });
    expect(
      verifyAffiliateWebhook(signedRequest(body, 1_700_000_000), body, "Impact", 1_700_000_000_000),
    ).toBeUndefined();
  });

  it("rejects tampered payloads and stale timestamps", () => {
    const body = JSON.stringify({ eventId: "event-2" });
    const request = signedRequest(body, 1_700_000_000);
    expect(() => verifyAffiliateWebhook(request, `${body} `, "impact", 1_700_000_000_000)).toThrow(
      "INVALID_AFFILIATE_SIGNATURE",
    );

    const staleRequest = signedRequest(body, 1_699_999_000);
    expect(() => verifyAffiliateWebhook(staleRequest, body, "impact", 1_700_000_000_000)).toThrow(
      "STALE_AFFILIATE_WEBHOOK",
    );
  });
});
