export interface StoreRecord {
  id: string;
  slug: string;
  name: string;
  destinationUrl: string;
  network: string;
  trackingParameter: string;
  maxCashbackPaise: string | null;
  enabled: boolean;
  incentivePermissionVerifiedAt: string;
  updatedAt: string;
}
export type EnabledStoreRecord = StoreRecord & { maxCashbackPaise: string };
export interface StoreRepository {
  listAllStores(): Promise<StoreRecord[]>;
  listEnabledStores(): Promise<EnabledStoreRecord[]>;
  getStoreBySlug(slug: string): Promise<EnabledStoreRecord | null>;
  upsertStore(store: StoreRecord): Promise<StoreRecord>;
}
