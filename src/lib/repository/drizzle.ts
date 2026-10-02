import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { stores } from "@/db/schema";
import type { StoreRecord, StoreRepository } from "@/lib/repository/types";

function toRecord(store: typeof stores.$inferSelect): StoreRecord {
  return {
    id: store.id,
    slug: store.slug,
    name: store.name,
    destinationUrl: store.destinationUrl,
    network: store.network,
    trackingParameter: store.trackingParameter,
    enabled: store.enabled,
    incentivePermissionVerifiedAt: store.incentivePermissionVerifiedAt.toISOString(),
    updatedAt: store.updatedAt.toISOString(),
  };
}

export class DrizzleStoreRepository implements StoreRepository {
  async listAllStores() {
    return (await (await getDb()).select().from(stores).orderBy(asc(stores.name), asc(stores.id))).map(toRecord);
  }
  async listEnabledStores() {
    return (
      await (
        await getDb()
      )
        .select()
        .from(stores)
        .where(eq(stores.enabled, true))
        .orderBy(asc(stores.name), asc(stores.id))
    ).map(toRecord);
  }
  async getStoreBySlug(slug: string) {
    const row = (await (await getDb()).select().from(stores).where(eq(stores.slug, slug)))[0];
    return row?.enabled ? toRecord(row) : null;
  }
  async upsertStore(store: StoreRecord) {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const existing = (await tx.select().from(stores).where(eq(stores.id, store.id)))[0];
      const values = {
        slug: store.slug,
        name: store.name,
        destinationUrl: store.destinationUrl,
        network: store.network,
        trackingParameter: store.trackingParameter,
        enabled: store.enabled,
        incentivePermissionVerifiedAt: new Date(store.incentivePermissionVerifiedAt),
        updatedAt: new Date(store.updatedAt),
      };
      if (existing) await tx.update(stores).set(values).where(eq(stores.id, store.id));
      else await tx.insert(stores).values({ id: store.id, ...values });
      const saved = (await tx.select().from(stores).where(eq(stores.id, store.id)))[0];
      if (!saved) throw new Error("STORE_UPSERT_FAILED");
      return toRecord(saved);
    });
  }
}
