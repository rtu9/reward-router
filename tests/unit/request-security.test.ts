import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

const originalAppUrl = process.env.APP_URL;

beforeEach(() => {
  delete process.env.APP_URL;
});

afterEach(() => {
  if (originalAppUrl === undefined) delete process.env.APP_URL;
  else process.env.APP_URL = originalAppUrl;
});

describe("same-origin mutation protection", () => {
  it("accepts a matching Origin header", () => {
    const request = new Request("https://reward-router.test/api/redeem", {
      headers: { origin: "https://reward-router.test" },
    });

    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it("accepts a matching Referer when Origin is absent", () => {
    const request = new Request("https://reward-router.test/api/redeem", {
      headers: { referer: "https://reward-router.test/dashboard" },
    });

    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it("accepts the configured public origin behind a reverse proxy", () => {
    process.env.APP_URL = "https://rewardrouter.example.test";
    const request = new Request("http://internal-app/api/redeem", {
      headers: { origin: "https://rewardrouter.example.test" },
    });

    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it("rejects cross-origin and headerless mutations", () => {
    const crossOrigin = new Request("https://reward-router.test/api/redeem", {
      headers: { origin: "https://attacker.test" },
    });
    const headerless = new Request("https://reward-router.test/api/redeem");

    expect(() => assertSameOrigin(crossOrigin)).toThrow("CSRF_ORIGIN_MISMATCH");
    expect(() => assertSameOrigin(headerless)).toThrow("CSRF_ORIGIN_MISSING");
    expect(isSameOriginError(new Error("CSRF_ORIGIN_MISMATCH"))).toBe(true);
  });
});
