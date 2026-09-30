export interface StoreRecord {
  id: string;
  slug: string;
  name: string;
  destinationUrl: string;
  network: string;
  enabled: boolean;
  incentivePermissionVerifiedAt: string;
  updatedAt: string;
}
export interface StoreRepository {
  listEnabledStores(): Promise<StoreRecord[]>;
  getStoreBySlug(slug: string): Promise<StoreRecord | null>;
}
