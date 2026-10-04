import { randomUUID } from "node:crypto";
import { normalizeAffiliateNetwork } from "@/lib/affiliate/network";
import { requirePrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { parsePaise } from "@/lib/money";
import { createStoreRepository } from "@/lib/repository";
import type { StoreRecord } from "@/lib/repository/types";
import { parseJsonBody, readRequestBody } from "@/lib/request-body";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const parameterPattern = /^[A-Za-z0-9_.-]{1,64}$/;

function validateStore(value: unknown): StoreRecord {
  if (!value || typeof value !== "object") throw new Error("INVALID_STORE");
  const input = value as Record<string, unknown>;
  if (input.id !== undefined && (typeof input.id !== "string" || input.id.length === 0 || input.id.length > 64)) {
    throw new Error("INVALID_STORE_ID");
  }
  if (typeof input.slug !== "string" || !slugPattern.test(input.slug)) throw new Error("INVALID_STORE_SLUG");
  if (typeof input.name !== "string" || input.name.trim().length < 2 || input.name.length > 120)
    throw new Error("INVALID_STORE_NAME");
  if (typeof input.network !== "string" || input.network.trim().length < 2 || input.network.length > 80)
    throw new Error("INVALID_NETWORK");
  if (typeof input.trackingParameter !== "string" || !parameterPattern.test(input.trackingParameter))
    throw new Error("INVALID_TRACKING_PARAMETER");
  if (typeof input.enabled !== "boolean") throw new Error("INVALID_STORE_ENABLED");
  const maxCashbackPaise = parsePaise(input.maxCashbackPaise, "INVALID_MAX_CASHBACK");
  if (maxCashbackPaise <= 0n) throw new Error("INVALID_MAX_CASHBACK");
  if (
    typeof input.incentivePermissionVerifiedAt !== "string" ||
    !Number.isFinite(Date.parse(input.incentivePermissionVerifiedAt))
  )
    throw new Error("INVALID_INCENTIVE_PERMISSION_DATE");
  if (typeof input.destinationUrl !== "string") throw new Error("INVALID_DESTINATION_URL");
  let destination: URL;
  try {
    destination = new URL(input.destinationUrl);
  } catch {
    throw new Error("INVALID_DESTINATION_URL");
  }
  if (
    destination.protocol !== "https:" ||
    destination.username ||
    destination.password ||
    ["localhost", "127.0.0.1", "::1"].includes(destination.hostname)
  )
    throw new Error("INVALID_DESTINATION_URL");
  const now = new Date().toISOString();
  return {
    id: typeof input.id === "string" ? input.id : randomUUID(),
    slug: input.slug,
    name: input.name.trim(),
    destinationUrl: destination.toString(),
    network: normalizeAffiliateNetwork(input.network),
    trackingParameter: input.trackingParameter,
    maxCashbackPaise: maxCashbackPaise.toString(),
    enabled: input.enabled,
    incentivePermissionVerifiedAt: input.incentivePermissionVerifiedAt,
    updatedAt: now,
  };
}

export async function GET() {
  try {
    await requirePrincipal("admin");
    return Response.json(
      { stores: await createStoreRepository().listAllStores() },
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
    const raw = await readRequestBody(request, getRuntimeConfig().maxRequestBodyBytes);
    const store = validateStore(parseJsonBody<unknown>(raw));
    return Response.json(await createStoreRepository().upsertStore(store), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "REQUEST_FAILED";
    const status =
      message === "AUTHENTICATION_REQUIRED"
        ? 401
        : message === "AUTHORIZATION_REQUIRED"
          ? 403
          : isSameOriginError(error)
            ? 403
            : message.startsWith("INVALID_")
              ? 400
              : 500;
    return Response.json({ error: sanitizeErrorMessage(error, "REQUEST_FAILED") }, { status });
  }
}
