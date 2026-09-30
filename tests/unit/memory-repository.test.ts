import { describe, expect, it } from "vitest";
import { MemoryStoreRepository } from "@/lib/repository/memory";

const stores = [
  {
    id: "2",
    slug: "zeta",
    name: "Zeta",
    destinationUrl: "https://example.invalid/zeta",
    network: "n1",
    trackingParameter: "subid",
    enabled: true,
    incentivePermissionVerifiedAt: "2026-09-01T00:00:00Z",
    updatedAt: "2026-09-01T00:00:00Z",
  },
  {
    id: "1",
    slug: "alpha",
    name: "Alpha",
    destinationUrl: "https://example.invalid/alpha",
    network: "n1",
    trackingParameter: "subid",
    enabled: true,
    incentivePermissionVerifiedAt: "2026-09-01T00:00:00Z",
    updatedAt: "2026-09-01T00:00:00Z",
  },
  {
    id: "3",
    slug: "disabled",
    name: "Disabled",
    destinationUrl: "https://example.invalid/disabled",
    network: "n1",
    trackingParameter: "subid",
    enabled: false,
    incentivePermissionVerifiedAt: "2026-09-01T00:00:00Z",
    updatedAt: "2026-09-01T00:00:00Z",
  },
];
describe("MemoryStoreRepository", () => {
  it("returns only enabled stores in deterministic name order", async () => {
    const repository = new MemoryStoreRepository(stores);
    await expect(repository.listEnabledStores()).resolves.toMatchObject([{ slug: "alpha" }, { slug: "zeta" }]);
  });
  it("does not expose disabled stores", async () => {
    const repository = new MemoryStoreRepository(stores);
    await expect(repository.getStoreBySlug("disabled")).resolves.toBeNull();
  });
  it("persists store writes only inside the explicit test repository instance", async () => {
    const repository = new MemoryStoreRepository();
    await repository.upsertStore(stores[0]);
    await expect(repository.getStoreBySlug("zeta")).resolves.toMatchObject({ trackingParameter: "subid" });
  });
});
