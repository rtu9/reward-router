import { prisma } from "@/lib/prisma";
import type { StoreRecord, StoreRepository } from "@/lib/repository/types";

function toRecord(store: {
  id: string;
  slug: string;
  name: string;
  destinationUrl: string;
  network: string;
  trackingParameter: string;
  enabled: boolean;
  incentivePermissionVerifiedAt: Date;
  updatedAt: Date;
}): StoreRecord {
  return {
    ...store,
    incentivePermissionVerifiedAt: store.incentivePermissionVerifiedAt.toISOString(),
    updatedAt: store.updatedAt.toISOString(),
  };
}

export class PrismaStoreRepository implements StoreRepository {
  async listAllStores() {
    const stores = await prisma.store.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }] });
    return stores.map(toRecord);
  }

  async listEnabledStores() {
    const stores = await prisma.store.findMany({
      where: { enabled: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });
    return stores.map(toRecord);
  }

  async getStoreBySlug(slug: string) {
    const store = await prisma.store.findFirst({ where: { slug, enabled: true } });
    return store ? toRecord(store) : null;
  }

  async upsertStore(store: StoreRecord) {
    const data = {
      slug: store.slug,
      name: store.name,
      destinationUrl: store.destinationUrl,
      network: store.network,
      trackingParameter: store.trackingParameter,
      enabled: store.enabled,
      incentivePermissionVerifiedAt: new Date(store.incentivePermissionVerifiedAt),
    };
    const saved = await prisma.store.upsert({
      where: { id: store.id },
      create: { id: store.id, ...data },
      update: data,
    });
    return toRecord(saved);
  }
}
