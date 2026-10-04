import type { ConnectionPool } from "mssql";
import mssql from "mssql";

if (process.env.CI !== "true") throw new Error("CI_DATABASE_PREPARATION_REQUIRES_CI");
const masterUrl = process.env.CI_SQL_MASTER_URL;
if (!masterUrl) throw new Error("MISSING_CI_SQL_MASTER_URL");
const sqlServerHost = process.env.CI_SQL_SERVER_HOST;
if (!sqlServerHost) throw new Error("MISSING_CI_SQL_SERVER_HOST");
const sqlServerPort = process.env.CI_SQL_SERVER_PORT;
if (!sqlServerPort) throw new Error("MISSING_CI_SQL_SERVER_PORT");
const escapedHost = sqlServerHost.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const escapedPort = sqlServerPort.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
if (!new RegExp(`Server=${escapedHost},${escapedPort};`, "i").test(masterUrl))
  throw new Error("CI_DATABASE_MUST_BE_LOCAL_SQL_SERVER");

let pool: ConnectionPool | undefined;
for (let attempt = 0; attempt < 60; attempt += 1) {
  try {
    pool = await new mssql.ConnectionPool(masterUrl).connect();
    break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
}
if (!pool) throw new Error("CI_SQL_SERVER_NOT_READY");
await pool.request().query("IF DB_ID(N'reward_router_ci') IS NULL BEGIN CREATE DATABASE [reward_router_ci]; END");
await pool.close();
