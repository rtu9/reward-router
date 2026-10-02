import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { appUsers, balanceProjections, conversionComponents, merchantOrders, stores } from "@/db/schema";
import type { AppPrincipal } from "@/lib/auth";

export async function ensurePrincipalAccount(principal: AppPrincipal) {
  const db = await getDb();
  return db.transaction(async (tx) => {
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

export async function getAccountSnapshot(principal: AppPrincipal) {
  const { balance } = await ensurePrincipalAccount(principal);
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
    .orderBy(desc(merchantOrders.createdAt));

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
    orders: orderRows.slice(0, 100).map((order) => ({
      id: order.id,
      externalOrderId: order.externalOrderId,
      status: order.status,
      createdAt: order.createdAt,
      store: { name: order.storeName, slug: order.storeSlug },
      components: componentsByOrder.get(order.id) ?? [],
    })),
  };
}
