import { describe, expect, it } from "vitest";
import { readRequestBody } from "@/lib/request-body";

describe("request body limits", () => {
  it("preserves the raw body when it is within the configured limit", async () => {
    const body = JSON.stringify({ eventId: "event-1" });
    const request = new Request("https://reward-router.test/api/affiliate/events", {
      method: "POST",
      body,
    });

    await expect(readRequestBody(request, body.length)).resolves.toBe(body);
  });

  it("rejects an oversized content-length before reading the body", async () => {
    const request = new Request("https://reward-router.test/api/affiliate/events", {
      method: "POST",
      headers: { "content-length": "100" },
      body: "small",
    });

    await expect(readRequestBody(request, 10)).rejects.toThrow("PAYLOAD_TOO_LARGE");
  });

  it("stops reading a chunked body once it exceeds the limit", async () => {
    const request = new Request("https://reward-router.test/api/affiliate/events", {
      method: "POST",
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("0123456789"));
          controller.enqueue(new TextEncoder().encode("overflow"));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit);

    await expect(readRequestBody(request, 10)).rejects.toThrow("PAYLOAD_TOO_LARGE");
  });
});
