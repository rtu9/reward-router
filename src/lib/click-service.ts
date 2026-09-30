import { randomBytes, randomUUID } from "node:crypto";
import { CosmosClient } from "@azure/cosmos";
import { getRuntimeConfig } from "@/lib/config/runtime";
import type { StoreRecord } from "@/lib/repository/types";

interface ClickDocument {
  id: string;
  pk: string;
  type: "click";
  clickId: string;
  trackingToken: string;
  userId: string;
  storeId: string;
  storeSlug: string;
  network: string;
  platformFeeBps: number;
  createdAt: string;
}

export async function createTrackedDestination(userId: string, store: StoreRecord) {
  const config = getRuntimeConfig();
  if (config.databaseMode !== "cosmos" || !config.cosmosEndpoint || !config.cosmosKey || !config.cosmosDatabaseName || !config.cosmosContainerName) {
    throw new Error("DURABLE_CLICK_STORAGE_REQUIRED");
  }
  const clickId = randomUUID();
  const trackingToken = randomBytes(24).toString("base64url");
  const document: ClickDocument = {
    id: `click:${clickId}`,
    pk: `USER:${userId}`,
    type: "click",
    clickId,
    trackingToken,
    userId,
    storeId: store.id,
    storeSlug: store.slug,
    network: store.network,
    platformFeeBps: config.defaultPlatformFeeBps,
    createdAt: new Date().toISOString(),
  };
  const client = new CosmosClient({ endpoint: config.cosmosEndpoint, key: config.cosmosKey });
  const { resource } = await client.database(config.cosmosDatabaseName).container(config.cosmosContainerName).items.create(document);
  if (!resource) throw new Error("CLICK_WRITE_FAILED");
  const destination = new URL(store.destinationUrl);
  destination.searchParams.set(store.trackingParameter, trackingToken);
  return { clickId, trackingToken, destination: destination.toString() };
}
