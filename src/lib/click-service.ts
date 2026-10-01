import { randomBytes, randomUUID } from "node:crypto";
import { getRuntimeConfig } from "@/lib/config/runtime";
import { prisma } from "@/lib/prisma";
import type { StoreRecord } from "@/lib/repository/types";

export async function createTrackedDestination(userId: string, store: StoreRecord) {
  const config = getRuntimeConfig();
  const clickId = randomUUID();
  const trackingToken = randomBytes(24).toString("base64url");

  await prisma.$transaction(async (tx) => {
    await tx.appUser.upsert({
      where: { id: userId },
      create: { id: userId, email: `${userId}@swa.invalid` },
      update: {},
    });
    await tx.click.create({
      data: {
        id: clickId,
        trackingToken,
        userId,
        storeId: store.id,
        storeSlug: store.slug,
        network: store.network,
        platformFeeBps: config.defaultPlatformFeeBps,
      },
    });
  });

  const destination = new URL(store.destinationUrl);
  destination.searchParams.set(store.trackingParameter, trackingToken);
  return { clickId, trackingToken, destination: destination.toString() };
}
