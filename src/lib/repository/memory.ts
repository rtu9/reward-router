import type { StoreRecord, StoreRepository } from "@/lib/repository/types";
export class MemoryStoreRepository implements StoreRepository {
  private readonly stores = new Map<string, StoreRecord>();
  constructor(seed: StoreRecord[] = []) {
    for (const store of seed) this.stores.set(store.slug, structuredClone(store));
  }
  async listEnabledStores() {
    return [...this.stores.values()]
      .filter((store) => store.enabled)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((store) => structuredClone(store));
  }
  async getStoreBySlug(slug: string) {
    const store = this.stores.get(slug);
    return store?.enabled ? structuredClone(store) : null;
  }
  async upsertStore(store: StoreRecord) {
    this.stores.set(store.slug, structuredClone(store));
    return structuredClone(store);
  }
}
