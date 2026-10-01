export interface StoreRecord {
  id: string;
  slug: string;
  name: string;
  destinationUrl: string;
  network: string;
  trackingParameter: string;
  enabled: boolean;
  incentivePermissionVerifiedAt: string;
  updatedAt: string;
}
export interface StoreRepository {
  listAllStores(): Promise<StoreRecord[]>;
  listEnabledStores(): Promise<StoreRecord[]>;
  getStoreBySlug(slug: string): Promise<StoreRecord | null>;
  upsertStore(store: StoreRecord): Promise<StoreRecord>;
}
