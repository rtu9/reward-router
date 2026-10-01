import { getRuntimeConfig } from "@/lib/config/runtime";
import { PrismaStoreRepository } from "@/lib/repository/prisma";
import type { StoreRepository } from "@/lib/repository/types";

export function createStoreRepository(env: NodeJS.ProcessEnv = process.env): StoreRepository {
  getRuntimeConfig(env);
  return new PrismaStoreRepository();
}
