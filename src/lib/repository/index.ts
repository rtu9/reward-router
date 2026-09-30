import { getRuntimeConfig } from "@/lib/config/runtime";
import { CosmosStoreRepository } from "@/lib/repository/cosmos";
import { MemoryStoreRepository } from "@/lib/repository/memory";
import type { StoreRepository } from "@/lib/repository/types";
export function createStoreRepository(env: NodeJS.ProcessEnv = process.env): StoreRepository {
  const config = getRuntimeConfig(env);
  if (config.databaseMode === "cosmos") return new CosmosStoreRepository(config);
  if (env.NODE_ENV === "production") throw new Error("MEMORY_DATABASE_DISABLED_IN_PRODUCTION");
  return new MemoryStoreRepository();
}
