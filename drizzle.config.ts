import { defineConfig } from "drizzle-kit";

const base = {
  dialect: "mssql" as const,
  schema: "./src/db/schema.ts",
  out: "./drizzle",
};
const url = process.env.DATABASE_URL;
export default defineConfig(url ? { ...base, dbCredentials: { url } } : base);
