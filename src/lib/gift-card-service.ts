import { createHash, randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { balanceProjections, giftCardInventory, outboxMessages, redemptionItems, redemptions } from "@/db/schema";
import type { AppPrincipal } from "@/lib/auth";
import { getRewardRuntimeConfig, getRuntimeConfig } from "@/lib/config/runtime";
import { decryptGiftCardSecret, type EncryptedGiftCardSecret, encryptGiftCardSecret } from "@/lib/gift-card-crypto";
import { assertSqlPaise } from "@/lib/money";
import { appendLedgerMutation } from "@/lib/reward-ledger";

export interface AddGiftCardItemInput {
  issuer: string;
  denominationPaise: bigint | number;
  code: string;
  pin?: string;
  expiresAt?: string;
}

export interface RedeemGiftCardInput {
  issuer: string;
  denominationPaise: bigint | number;
}

export interface DeliveredGiftCard {
  redemptionId: string;
  issuer: string;
  denominationPaise: bigint;
  code: string;
  pin?: string;
  deliveredAt: string;
}

function getEncryptionKey(): string {
  const key = process.env.GIFT_CARD_ENCRYPTION_KEY;
  if (!key) throw new Error("MISSING_GIFT_CARD_ENCRYPTION_KEY");
  return key;
}

function assertConfiguredIssuer(issuer: string) {
  const configuredIssuer = getRewardRuntimeConfig().rewardIssuer;
  if (issuer.trim().toLowerCase() !== configuredIssuer.toLowerCase()) {
    throw new Error("UNSUPPORTED_REWARD_ISSUER");
  }
  return configuredIssuer;
}

export async function addGiftCardInventoryBatch(items: AddGiftCardItemInput[]): Promise<{ addedCount: number }> {
  if (items.length === 0) throw new Error("EMPTY_GIFT_CARD_BATCH");
  const key = getEncryptionKey();
  const db = await getDb();
  return db.transaction(async (tx) => {
    let addedCount = 0;

    for (const item of items) {
      if (!item.issuer || item.issuer.trim().length === 0) throw new Error("INVALID_ISSUER");
      const issuer = assertConfiguredIssuer(item.issuer);
      if (!item.code || item.code.trim().length === 0) throw new Error("EMPTY_GIFT_CARD_SECRET");
      const denominationPaise = assertSqlPaise(BigInt(item.denominationPaise), "INVALID_DENOMINATION");
      if (denominationPaise <= 0n) throw new Error("INVALID_DENOMINATION");

      const codeFingerprint = createHash("sha256").update(`${issuer}:${item.code.trim()}`).digest("hex");

      const encryptedCode = encryptGiftCardSecret(item.code.trim(), key);
      const codeCiphertext = Buffer.from(JSON.stringify(encryptedCode), "utf8");

      let pinCiphertext: Buffer | null = null;
      if (item.pin && item.pin.trim().length > 0) {
        const encryptedPin = encryptGiftCardSecret(item.pin.trim(), key);
        pinCiphertext = Buffer.from(JSON.stringify(encryptedPin), "utf8");
      }

      const expiresAt = item.expiresAt ? new Date(item.expiresAt) : null;
      if (expiresAt && !Number.isFinite(expiresAt.getTime())) throw new Error("INVALID_EXPIRY");

      await tx.insert(giftCardInventory).values({
        id: randomUUID(),
        issuer,
        denominationPaise,
        codeCiphertext,
        pinCiphertext,
        codeFingerprint,
        expiresAt,
        status: "available",
        createdAt: new Date(),
      });

      addedCount += 1;
    }

    return { addedCount };
  });
}

export async function getInventorySummary() {
  const { rewardIssuer } = getRewardRuntimeConfig();
  const db = await getDb();
  return db
    .select({
      issuer: giftCardInventory.issuer,
      denominationPaise: giftCardInventory.denominationPaise,
      status: giftCardInventory.status,
      count: count(),
    })
    .from(giftCardInventory)
    .where(eq(giftCardInventory.issuer, rewardIssuer))
    .groupBy(giftCardInventory.issuer, giftCardInventory.denominationPaise, giftCardInventory.status)
    .orderBy(asc(giftCardInventory.issuer), asc(giftCardInventory.denominationPaise));
}

export async function listUserRedemptions(principal: AppPrincipal) {
  const db = await getDb();
  return db
    .select({
      id: redemptions.id,
      amountPaise: redemptions.amountPaise,
      status: redemptions.status,
      requestedAt: redemptions.requestedAt,
      updatedAt: redemptions.updatedAt,
    })
    .from(redemptions)
    .where(eq(redemptions.userId, principal.userId))
    .orderBy(desc(redemptions.requestedAt));
}

export async function redeemGiftCard(principal: AppPrincipal, input: RedeemGiftCardInput): Promise<DeliveredGiftCard> {
  const config = getRuntimeConfig();
  const issuer = assertConfiguredIssuer(input.issuer);
  const denominationPaise = assertSqlPaise(BigInt(input.denominationPaise), "INVALID_DENOMINATION");
  if (
    denominationPaise < BigInt(config.minimumRedemptionPaise) ||
    denominationPaise > BigInt(config.maximumRedemptionPaise)
  ) {
    throw new Error("INVALID_REDEMPTION_RANGE");
  }

  const key = getEncryptionKey();
  const db = await getDb();
  const redemptionId = randomUUID();
  const now = new Date();

  return db.transaction(async (tx) => {
    await tx.execute(sql.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"));

    // 1. Verify user balance
    let balance = (
      await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, principal.userId))
    )[0];

    if (!balance) {
      await tx.insert(balanceProjections).values({ userId: principal.userId, updatedAt: now });
      balance = (await tx.select().from(balanceProjections).where(eq(balanceProjections.userId, principal.userId)))[0];
    }

    if (!balance || balance.redeemablePaise < denominationPaise) {
      throw new Error("INSUFFICIENT_REDEEMABLE_BALANCE");
    }

    // 2. Locate and lock one available inventory item
    const candidates = await tx
      .select()
      .from(giftCardInventory)
      .where(
        and(
          eq(giftCardInventory.issuer, issuer),
          eq(giftCardInventory.denominationPaise, denominationPaise),
          eq(giftCardInventory.status, "available"),
          or(isNull(giftCardInventory.expiresAt), gt(giftCardInventory.expiresAt, now)),
        ),
      )
      .orderBy(asc(giftCardInventory.createdAt));

    const selectedItem = candidates[0];
    if (!selectedItem) {
      throw new Error("NO_INVENTORY_AVAILABLE");
    }

    // Mark inventory item reserved
    await tx.update(giftCardInventory).set({ status: "reserved" }).where(eq(giftCardInventory.id, selectedItem.id));

    // Record redemption
    await tx.insert(redemptions).values({
      id: redemptionId,
      userId: principal.userId,
      amountPaise: denominationPaise,
      status: "reserved",
      requestedAt: now,
      updatedAt: now,
    });

    // Link redemption to item
    await tx.insert(redemptionItems).values({
      redemptionId,
      giftCardId: selectedItem.id,
    });

    // Record ledger reservation
    await appendLedgerMutation({
      idempotencyKey: `redemption:${redemptionId}:reserved`,
      userId: principal.userId,
      kind: "REDEMPTION_RESERVED",
      referenceType: "redemption",
      referenceId: redemptionId,
      redeemableDeltaPaise: -denominationPaise,
      reservedDeltaPaise: denominationPaise,
    });

    // 3. Decrypt Code and PIN
    let code: string;
    let pin: string | undefined;
    try {
      const codePayload = JSON.parse(
        Buffer.from(selectedItem.codeCiphertext).toString("utf8"),
      ) as EncryptedGiftCardSecret;
      code = decryptGiftCardSecret(codePayload, key);

      if (selectedItem.pinCiphertext) {
        const pinPayload = JSON.parse(
          Buffer.from(selectedItem.pinCiphertext).toString("utf8"),
        ) as EncryptedGiftCardSecret;
        pin = decryptGiftCardSecret(pinPayload, key);
      }
    } catch {
      throw new Error("GIFT_CARD_DECRYPTION_FAILED");
    }

    // 4. Complete Delivery
    await tx.update(redemptions).set({ status: "delivered", updatedAt: now }).where(eq(redemptions.id, redemptionId));

    await tx.update(giftCardInventory).set({ status: "delivered" }).where(eq(giftCardInventory.id, selectedItem.id));

    await appendLedgerMutation({
      idempotencyKey: `redemption:${redemptionId}:delivered`,
      userId: principal.userId,
      kind: "REDEMPTION_DELIVERED",
      referenceType: "redemption",
      referenceId: redemptionId,
      reservedDeltaPaise: -denominationPaise,
      redeemedDeltaPaise: denominationPaise,
    });

    // 5. Outbox Event
    await tx.insert(outboxMessages).values({
      id: randomUUID(),
      topic: "reward.redemption.delivered",
      messageKey: redemptionId,
      payload: JSON.stringify({
        redemptionId,
        userId: principal.userId,
        issuer: selectedItem.issuer,
        denominationPaise: denominationPaise.toString(),
        deliveredAt: now.toISOString(),
      }),
      status: "pending",
      availableAt: now,
      attempts: 0,
      createdAt: now,
    });

    return {
      redemptionId,
      issuer: selectedItem.issuer,
      denominationPaise,
      code,
      pin,
      deliveredAt: now.toISOString(),
    };
  });
}
