import { and, eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db/client";
import { appUserRoles, appUsers, authUsers, balanceProjections } from "../src/db/schema";

const email = process.env.REWARD_ROUTER_ADMIN_EMAIL;
if (!email) throw new Error("MISSING_REWARD_ROUTER_ADMIN_EMAIL");

const db = await getDb();
const authUser = (await db.select().from(authUsers).where(eq(authUsers.email, email)))[0];
if (!authUser) throw new Error("BETTER_AUTH_USER_NOT_FOUND");

await db.transaction(async (tx) => {
  const now = new Date();
  const appUser = (await tx.select().from(appUsers).where(eq(appUsers.id, authUser.id)))[0];
  if (appUser) {
    await tx.update(appUsers).set({ email: authUser.email, updatedAt: now }).where(eq(appUsers.id, authUser.id));
  } else {
    await tx.insert(appUsers).values({ id: authUser.id, email: authUser.email, createdAt: now, updatedAt: now });
  }

  const balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, authUser.id)))[0];
  if (!balance) await tx.insert(balanceProjections).values({ userId: authUser.id, updatedAt: now });

  for (const role of ["authenticated", "admin"] as const) {
    const existing = (
      await tx
        .select()
        .from(appUserRoles)
        .where(and(eq(appUserRoles.userId, authUser.id), eq(appUserRoles.role, role)))
    )[0];
    if (!existing) await tx.insert(appUserRoles).values({ role, userId: authUser.id });
  }
});

await closeDb();
console.log(`Admin role assigned to ${email}`);
