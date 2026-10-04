import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { appUserRoles, appUsers, balanceProjections, conversionComponents, merchantOrders, stores } from "@/db/schema";
import type { AppPrincipal } from "@/lib/auth";
import { getRuntimeConfig } from "@/lib/config/runtime";

export async function ensurePrincipalAccount(principal: AppPrincipal) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));
    const now = new Date();
    const user = (await tx.select().from(appUsers).where(eq(appUsers.id, principal.userId)))[0];
    if (user)
      await tx
        .update(appUsers)
        .set({ email: principal.email, updatedAt: now })
        .where(eq(appUsers.id, principal.userId));
    else
      await tx
        .insert(appUsers)
        .values({ id: principal.userId, email: principal.email, createdAt: now, updatedAt: now });

    const balance = (
      await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, principal.userId))
    )[0];
    if (!balance) await tx.insert(balanceProjections).values({ userId: principal.userId, updatedAt: now });

    const savedUser = (await tx.select().from(appUsers).where(eq(appUsers.id, principal.userId)))[0];
    const savedBalance = (
      await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, principal.userId))
    )[0];
    if (!savedUser || !savedBalance) throw new Error("ACCOUNT_INITIALIZATION_FAILED");
    return { user: savedUser, balance: savedBalance };
  });
}

export async function hasApplicationRole(userId: string, role: "admin") {
  const db = await getDb();
  const rows = await db
    .select({ role: appUserRoles.role })
    .from(appUserRoles)
    .where(and(eq(appUserRoles.userId, userId), eq(appUserRoles.role, role)));
  return rows.length > 0;
}

export async function getAccountSnapshot(principal: AppPrincipal) {
  const { balance } = await ensurePrincipalAccount(principal);
  const { accountHistoryLimit } = getRuntimeConfig();
  const db = await getDb();
  const orderRows = await db
    .select({
      id: merchantOrders.id,
      externalOrderId: merchantOrders.externalOrderId,
      status: merchantOrders.status,
      createdAt: merchantOrders.createdAt,
      storeName: stores.name,
      storeSlug: stores.slug,
    })
    .from(merchantOrders)
    .innerJoin(stores, eq(stores.id, merchantOrders.storeId))
    .where(eq(merchantOrders.userId, principal.userId))
    .orderBy(desc(merchantOrders.createdAt))
    .offset(0)
    .fetch(accountHistoryLimit);

  const orderIds = orderRows.map((row) => row.id);
  const componentRows =
    orderIds.length === 0
      ? []
      : await db.select().from(conversionComponents).where(inArray(conversionComponents.orderId, orderIds));
  const componentsByOrder = new Map<string, typeof componentRows>();
  for (const component of componentRows) {
    const values = componentsByOrder.get(component.orderId) ?? [];
    values.push(component);
    componentsByOrder.set(component.orderId, values);
  }
  return {
    balance,
    orders: orderRows.map((order) => ({
      id: order.id,
      externalOrderId: order.externalOrderId,
      status: order.status,
      createdAt: order.createdAt,
      store: { name: order.storeName, slug: order.storeSlug },
      components: componentsByOrder.get(order.id) ?? [],
    })),
  };
}
