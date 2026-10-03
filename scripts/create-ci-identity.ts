import { count, eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db/client";
import { appUserRoles, appUsers, balanceProjections } from "../src/db/schema";

if (process.env.CI !== "true") throw new Error("CI_IDENTITY_CREATION_REQUIRES_CI");
const url = process.env.DATABASE_URL ?? "";
if (!/Server=(127\.0\.0\.1|localhost)(,1433)?;/i.test(url))
  throw new Error("CI_IDENTITY_DATABASE_MUST_BE_LOCAL_SQL_SERVER");
const db = await getDb();
const before = (await db.select({ value: count() }).from(appUsers))[0]?.value;
if (before === undefined) throw new Error("CI_IDENTITY_COUNT_FAILED");
if (before !== 0) throw new Error("CI_DATABASE_MUST_START_EMPTY");
const userId = "ci-user-0001",
  email = "ci-user@reward-router.invalid",
  now = new Date();
await db.transaction(async (tx) => {
  await tx.insert(appUsers).values({ id: userId, email, createdAt: now, updatedAt: now });
  await tx.insert(appUserRoles).values([
    { userId, role: "authenticated" },
    { userId, role: "admin" },
  ]);
  await tx.insert(balanceProjections).values({ userId, updatedAt: now });
});
const roles = (await db.select({ role: appUserRoles.role }).from(appUserRoles).where(eq(appUserRoles.userId, userId)))
  .map((x) => x.role)
  .sort();
const after = (await db.select({ value: count() }).from(appUsers))[0]?.value;
if (after === undefined) throw new Error("CI_IDENTITY_COUNT_FAILED");
if (after !== 1 || roles.join(",") !== "admin,authenticated") throw new Error("CI_IDENTITY_ROLES_INVALID");
const encode = (selectedRoles: string[]) =>
  Buffer.from(JSON.stringify({ userId, userDetails: email, userRoles: selectedRoles }), "utf8").toString("base64");
process.stdout.write(`CI_USER_PRINCIPAL=${encode(["authenticated"])}\n`);
process.stdout.write(`CI_ADMIN_PRINCIPAL=${encode(["authenticated", "admin"])}\n`);
await closeDb();
