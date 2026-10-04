import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import {
  affiliateEvents,
  appUsers,
  attributionClaims,
  balanceProjections,
  clicks,
  conversionComponents,
  giftCardInventory,
  merchantOrders,
  outboxMessages,
  reconciliationCases,
  redemptionItems,
  redemptions,
  rewardLedgerEntries,
  settlementEvidence,
  stores,
  transactionEvents,
} from "@/db/schema";
import { ingestAffiliateEvent } from "@/lib/attribution-service";
import type { AppPrincipal } from "@/lib/auth";
import { createTrackedDestination } from "@/lib/click-service";
import {
  addGiftCardInventoryBatch,
  getDeliveredGiftCard,
  getInventorySummary,
  redeemGiftCard,
} from "@/lib/gift-card-service";
import { ingestSettlementBatch } from "@/lib/reconciliation-service";
import type { StoreRecord } from "@/lib/repository/types";

const hasDb = Boolean(process.env.DATABASE_URL);
const encryptionKey = Buffer.alloc(32, "x").toString("base64");
process.env.GIFT_CARD_ENCRYPTION_KEY ??= encryptionKey;
process.env.REWARD_ISSUER ??= "Amazon";
process.env.AFFILIATE_WEBHOOK_MAX_AGE_SECONDS ??= "300";
process.env.DEFAULT_PLATFORM_FEE_BPS ??= "0";
process.env.MINIMUM_REDEMPTION_PAISE ??= "7500";
process.env.MAXIMUM_REDEMPTION_PAISE ??= "1000000";
process.env.RECONCILIATION_BATCH_SIZE ??= "100";
process.env.ACCOUNT_HISTORY_LIMIT ??= "100";
process.env.MAX_REQUEST_BODY_BYTES ??= "256000";
process.env.RELAY_BATCH_SIZE ??= "50";
process.env.OUTBOX_LEASE_DURATION_SECONDS ??= "30";
process.env.OUTBOX_MAX_ATTEMPTS ??= "5";
process.env.OUTBOX_BACKOFF_MULTIPLIER_SECONDS ??= "5";

describe.runIf(hasDb)("Durable Azure SQL / Drizzle Financial Flow", () => {
  it("executes complete lifecycle: click -> attribution -> settlement -> encrypted redemption", async () => {
    const db = await getDb();
    const unique = randomBytes(4).toString("hex");
    const userId = `user-${unique}`;
    const otherUser = `other-${unique}`;
    const email = `user-${unique}@test.local`;
    const storeId = `store-${unique}`;
    const storeSlug = `merchant-${unique}`;
    const settlementId = `stl-${unique}-1`;
    const now = new Date();

    const principal: AppPrincipal = {
      userId,
      email,
      roles: ["authenticated"],
    };

    try {
      // 1. Setup user and store
      await db.insert(appUsers).values({
        id: userId,
        email,
        createdAt: now,
        updatedAt: now,
      });
      await db.insert(balanceProjections).values({
        userId,
        updatedAt: now,
      });

      const store: StoreRecord = {
        id: storeId,
        slug: storeSlug,
        name: `Merchant ${unique}`,
        destinationUrl: "https://merchant.example.com/shop",
        network: "impact",
        trackingParameter: "subid1",
        maxCashbackPaise: "7500",
        enabled: true,
        incentivePermissionVerifiedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      if (store.maxCashbackPaise === null) throw new Error("TEST_STORE_CAP_MISSING");

      await db.insert(stores).values({
        id: store.id,
        slug: store.slug,
        name: store.name,
        destinationUrl: store.destinationUrl,
        network: store.network,
        trackingParameter: store.trackingParameter,
        maxCashbackPaise: BigInt(store.maxCashbackPaise),
        enabled: store.enabled,
        incentivePermissionVerifiedAt: now,
        updatedAt: now,
      });

      // 2. Tracked click activation
      const tracked = await createTrackedDestination(principal, store);
      expect(tracked.trackingToken).toBeTruthy();
      expect(tracked.destination).toContain(`subid1=${tracked.trackingToken}`);

      // 3. Ingest pending conversion event (10,000 paise commission = ₹100.00)
      const eventId = `evt-${unique}-1`;
      const orderId = `ord-${unique}-1`;
      const convId = `conv-${unique}-1`;

      const ingestResult = await ingestAffiliateEvent({
        eventId,
        network: "impact",
        trackingToken: tracked.trackingToken,
        conversionId: convId,
        merchantOrderId: orderId,
        status: "pending",
        salePaise: 100_000n,
        commissionPaise: 10_000n,
        occurredAt: now.toISOString(),
      });

      expect(ingestResult.status).toBe("applied");
      expect(ingestResult.pendingRewardPaise).toBe(7_500n);
      expect(ingestResult.redeemableRewardPaise).toBe(0n);

      // 4. Exact replay returns idempotent result
      const replayResult = await ingestAffiliateEvent({
        eventId,
        network: "impact",
        trackingToken: tracked.trackingToken,
        conversionId: convId,
        merchantOrderId: orderId,
        status: "pending",
        salePaise: 100_000n,
        commissionPaise: 10_000n,
        occurredAt: now.toISOString(),
      });
      expect(replayResult.status).toBe("replayed");
      expect(replayResult.pendingRewardPaise).toBe(7_500n);

      // 5. Changed event payload with same ID fails with EVENT_ID_COLLISION
      await expect(
        ingestAffiliateEvent({
          eventId,
          network: "impact",
          trackingToken: tracked.trackingToken,
          conversionId: convId,
          merchantOrderId: orderId,
          status: "pending",
          salePaise: 200_000n, // altered
          commissionPaise: 20_000n,
          occurredAt: now.toISOString(),
        }),
      ).rejects.toThrow("EVENT_ID_COLLISION");

      // 6. Cross-user collision: another user claims same conversion
      await db.insert(appUsers).values({
        id: otherUser,
        email: `${otherUser}@test.local`,
        createdAt: now,
        updatedAt: now,
      });
      const otherClickId = `click-other-${unique}`;
      const otherToken = `token-other-${unique}`;
      await db.insert(clicks).values({
        id: otherClickId,
        trackingToken: otherToken,
        userId: otherUser,
        storeId,
        storeSlug,
        network: "impact",
        platformFeeBps: 0,
        maxCashbackPaise: 7_500n,
        createdAt: now,
      });

      await expect(
        ingestAffiliateEvent({
          eventId: `evt-other-${unique}`,
          network: "impact",
          trackingToken: otherToken,
          conversionId: convId, // same conversion ID
          merchantOrderId: orderId, // same merchant order ID
          status: "pending",
          salePaise: 100_000n,
          commissionPaise: 10_000n,
          occurredAt: now.toISOString(),
        }),
      ).rejects.toThrow("CONVERSION_ID_COLLISION");

      // 7. Reconcile settlement batch -> pending converts to redeemable
      const batchResult = await ingestSettlementBatch("impact", [
        {
          settlementId,
          externalOrderId: orderId,
          externalComponentId: `${convId}:order`,
          amountPaise: 7_500n,
          settledAt: new Date().toISOString(),
        },
      ]);

      expect(batchResult.settledCount).toBe(1);
      expect(batchResult.unresolvedCount).toBe(0);

      // 8. Add encrypted gift card inventory item (₹75 = 7,500 paise)
      const giftSecret = `AMZN-GIFT-${unique}`;
      const pinSecret = "1234";
      await addGiftCardInventoryBatch([
        {
          issuer: "Amazon",
          denominationPaise: 7_500n,
          code: giftSecret,
          pin: pinSecret,
        },
      ]);

      const inventorySummary = await getInventorySummary();
      const amazonSummary = inventorySummary.find((s) => s.issuer === "Amazon");
      expect(amazonSummary).toBeDefined();

      // 9. Redeem gift card using settled redeemable balance
      const redeemed = await redeemGiftCard(principal, {
        issuer: "Amazon",
        denominationPaise: 7_500n,
        idempotencyKey: `redeem-${unique}-1`,
      });

      expect(redeemed.issuer).toBe("Amazon");
      expect(redeemed.denominationPaise).toBe(7_500n);
      expect(redeemed.code).toBe(giftSecret);
      expect(redeemed.pin).toBe(pinSecret);

      const replayedRedemption = await redeemGiftCard(principal, {
        issuer: "Amazon",
        denominationPaise: 7_500n,
        idempotencyKey: `redeem-${unique}-1`,
      });
      expect(replayedRedemption.redemptionId).toBe(redeemed.redemptionId);
      expect(replayedRedemption.code).toBe(giftSecret);

      const recovered = await getDeliveredGiftCard(principal, redeemed.redemptionId);
      expect(recovered.code).toBe(giftSecret);
      expect(recovered.pin).toBe(pinSecret);

      const journalRows = await db
        .select({ eventType: transactionEvents.eventType })
        .from(transactionEvents)
        .where(inArray(transactionEvents.userId, [userId]));
      expect(journalRows.map((row) => row.eventType)).toEqual(
        expect.arrayContaining([
          "AFFILIATE_EVENT_ACCEPTED",
          "CONVERSION_APPLIED",
          "SETTLEMENT_APPLIED",
          "LEDGER_ENTRY_APPLIED",
          "REDEMPTION_RESERVED",
          "REDEMPTION_DELIVERED",
        ]),
      );

      // 10. Attempt second redemption with no inventory left -> NO_INVENTORY_AVAILABLE
      await expect(
        redeemGiftCard(principal, {
          issuer: "Amazon",
          denominationPaise: 7_500n,
          idempotencyKey: `redeem-${unique}-2`,
        }),
      ).rejects.toThrow();
    } finally {
      try {
        const redemptionIds = (
          await db
            .select({ id: redemptions.id })
            .from(redemptions)
            .where(inArray(redemptions.userId, [userId, otherUser]))
        ).map((row) => row.id);
        const giftCardIds =
          redemptionIds.length === 0
            ? []
            : (
                await db
                  .select({ giftCardId: redemptionItems.giftCardId })
                  .from(redemptionItems)
                  .where(inArray(redemptionItems.redemptionId, redemptionIds))
              ).map((row) => row.giftCardId);
        await db.delete(transactionEvents).where(inArray(transactionEvents.userId, [userId, otherUser]));
        if (giftCardIds.length > 0) {
          await db.delete(transactionEvents).where(inArray(transactionEvents.aggregateId, giftCardIds));
        }
        await db.delete(redemptionItems);
        await db.delete(redemptions).where(inArray(redemptions.userId, [userId, otherUser]));
        await db.delete(giftCardInventory).where(eq(giftCardInventory.issuer, "Amazon"));
        await db.delete(rewardLedgerEntries).where(inArray(rewardLedgerEntries.userId, [userId, otherUser]));
        await db.delete(reconciliationCases).where(inArray(reconciliationCases.userId, [userId, otherUser]));
        await db.delete(conversionComponents).where(eq(conversionComponents.network, "impact"));
        await db.delete(merchantOrders).where(inArray(merchantOrders.userId, [userId, otherUser]));
        await db.delete(attributionClaims).where(inArray(attributionClaims.userId, [userId, otherUser]));
        await db.delete(clicks).where(inArray(clicks.userId, [userId, otherUser]));
        await db.delete(balanceProjections).where(inArray(balanceProjections.userId, [userId, otherUser]));
        await db.delete(appUsers).where(inArray(appUsers.id, [userId, otherUser]));
        await db.delete(stores).where(eq(stores.id, storeId));
        await db.delete(settlementEvidence).where(eq(settlementEvidence.settlementId, settlementId));
        await db.delete(affiliateEvents).where(eq(affiliateEvents.network, "impact"));
        await db.delete(outboxMessages).where(eq(outboxMessages.topic, "affiliate.attribution"));
      } catch (cleanupErr) {
        console.error("Cleanup error in drizzle-financial.test.ts:", cleanupErr);
      }
    }
  });
});
