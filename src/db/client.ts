import { drizzle } from "drizzle-orm/node-mssql";
import mssql from "mssql";
import type { ConnectionPool } from "mssql";
import { getRuntimeConfig } from "@/lib/config/runtime";

const globalDatabase = globalThis as unknown as { rewardRouterPool?: Promise<ConnectionPool> };

export async function getSqlPool() {
  globalDatabase.rewardRouterPool ??= new mssql.ConnectionPool(getRuntimeConfig().databaseUrl).connect();
  return globalDatabase.rewardRouterPool;
}

export async function getDb() {
  return drizzle({ client: await getSqlPool() });
}

export async function closeDb() {
  const pool = await globalDatabase.rewardRouterPool;
  globalDatabase.rewardRouterPool = undefined;
  if (pool) await pool.close();
}
