import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createOutboxDispatchHandler, getOutboxDispatchConfig } from "@/lib/outbox-dispatch";

const dispatchEnv = {
  NODE_ENV: "test",
  OUTBOX_DISPATCH_SECRET: "dispatch-secret",
  OUTBOX_DISPATCH_TIMEOUT_MS: "2500",
  OUTBOX_DISPATCH_URL: "http://127.0.0.1:9911/events",
} as const satisfies NodeJS.ProcessEnv;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("outbox dispatch configuration", () => {
  it("requires a configured endpoint, signing secret, and timeout", () => {
    expect(getOutboxDispatchConfig(dispatchEnv)).toMatchObject({
      secret: "dispatch-secret",
      timeoutMs: 2500,
      url: new URL(dispatchEnv.OUTBOX_DISPATCH_URL),
    });
    expect(() => getOutboxDispatchConfig({ ...dispatchEnv, OUTBOX_DISPATCH_URL: "https://" })).toThrow(
      "INVALID_OUTBOX_DISPATCH_URL",
    );
    expect(() => getOutboxDispatchConfig({ ...dispatchEnv, OUTBOX_DISPATCH_SECRET: "" })).toThrow(
      "MISSING_OUTBOX_DISPATCH_SECRET",
    );
    expect(() => getOutboxDispatchConfig({ ...dispatchEnv, OUTBOX_DISPATCH_TIMEOUT_MS: "0" })).toThrow(
      "INVALID_OUTBOX_DISPATCH_TIMEOUT_MS",
    );
    expect(() => getOutboxDispatchConfig({ ...dispatchEnv, NODE_ENV: "production" })).toThrow(
      "OUTBOX_DISPATCH_URL_MUST_USE_TLS",
    );
  });
});

describe("outbox dispatch handler", () => {
  it("sends the signed event and accepts a successful downstream response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    const handler = createOutboxDispatchHandler(dispatchEnv);

    await handler("reward.redemption.delivered", "redemption-1", { amountPaise: "10000" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url).toEqual(new URL(dispatchEnv.OUTBOX_DISPATCH_URL));
    expect(init.method).toBe("POST");
    const body = String(init.body);
    const timestampHeader = (init.headers as Record<string, string>)["x-reward-router-timestamp"];
    expect(Number(timestampHeader)).toBeGreaterThan(0);
    const expectedSignature = createHmac("sha256", dispatchEnv.OUTBOX_DISPATCH_SECRET)
      .update(`${timestampHeader}.${body}`, "utf8")
      .digest("hex");
    expect((init.headers as Record<string, string>)["x-reward-router-signature"]).toBe(`sha256=${expectedSignature}`);
    expect(JSON.parse(body)).toEqual({
      messageKey: "redemption-1",
      payload: { amountPaise: "10000" },
      topic: "reward.redemption.delivered",
    });
  });

  it("does not report delivery when the downstream endpoint fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network down"));
    vi.stubGlobal("fetch", fetchMock);
    const handler = createOutboxDispatchHandler(dispatchEnv);

    await expect(handler("topic", "key", {})).rejects.toThrow("OUTBOX_DISPATCH_UNREACHABLE");
  });
});
