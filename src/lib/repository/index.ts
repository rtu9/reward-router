import { getRuntimeConfig } from "@/lib/config/runtime";
import { DrizzleStoreRepository } from "@/lib/repository/drizzle";
import type { StoreRepository } from "@/lib/repository/types";

export function createStoreRepository(env: NodeJS.ProcessEnv = process.env): StoreRepository {
  getRuntimeConfig(env);
  return new DrizzleStoreRepository();
}
