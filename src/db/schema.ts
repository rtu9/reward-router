import {
  bigint,
  bit,
  char,
  datetime2,
  index,
  int,
  mssqlTable,
  nvarchar,
  primaryKey,
  uniqueIndex,
  varbinary,
} from "drizzle-orm/mssql-core";

const createdAt = () => datetime2({ mode: "date", precision: 3 }).notNull().defaultGetDate();
const money = () => bigint({ mode: "bigint" }).notNull().default(0n);

export const appUsers = mssqlTable(
  "app_users",
  {
    id: nvarchar({ length: 128 }).primaryKey(),
    email: nvarchar({ length: 320 }).notNull(),
    createdAt: createdAt(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [uniqueIndex("app_users_email_uidx").on(t.email)],
);

export const appUserRoles = mssqlTable(
  "app_user_roles",
  {
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    role: nvarchar({ length: 32 }).notNull(),
  },
  (t) => [primaryKey({ name: "app_user_roles_pk", columns: [t.userId, t.role] })],
);

export const authUsers = mssqlTable(
  "auth_users",
  {
    id: nvarchar({ length: 128 }).primaryKey(),
    name: nvarchar({ length: 255 }).notNull(),
    email: nvarchar({ length: 320 }).notNull(),
    emailVerified: bit().notNull().default(false),
    image: nvarchar({ length: 2048 }),
    createdAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [uniqueIndex("auth_users_email_uidx").on(t.email)],
);

export const authSessions = mssqlTable(
  "auth_sessions",
  {
    id: nvarchar({ length: 128 }).primaryKey(),
    expiresAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    token: nvarchar({ length: 255 }).notNull(),
    createdAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    ipAddress: nvarchar({ length: 255 }),
    userAgent: nvarchar({ length: 2048 }),
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("auth_sessions_token_uidx").on(t.token), index("auth_sessions_user_idx").on(t.userId)],
);

export const authAccounts = mssqlTable(
  "auth_accounts",
  {
    id: nvarchar({ length: 128 }).primaryKey(),
    accountId: nvarchar({ length: 255 }).notNull(),
    providerId: nvarchar({ length: 255 }).notNull(),
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    accessToken: nvarchar({ length: "max" }),
    refreshToken: nvarchar({ length: "max" }),
    idToken: nvarchar({ length: "max" }),
    accessTokenExpiresAt: datetime2({ mode: "date", precision: 3 }),
    refreshTokenExpiresAt: datetime2({ mode: "date", precision: 3 }),
    scope: nvarchar({ length: 1000 }),
    password: nvarchar({ length: "max" }),
    createdAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [
    uniqueIndex("auth_accounts_provider_account_uidx").on(t.providerId, t.accountId),
    index("auth_accounts_user_idx").on(t.userId),
  ],
);

export const authVerifications = mssqlTable(
  "auth_verifications",
  {
    id: nvarchar({ length: 128 }).primaryKey(),
    identifier: nvarchar({ length: 255 }).notNull(),
    value: nvarchar({ length: "max" }).notNull(),
    expiresAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    createdAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [index("auth_verifications_identifier_idx").on(t.identifier)],
);

export const stores = mssqlTable(
  "stores",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    slug: nvarchar({ length: 120 }).notNull(),
    name: nvarchar({ length: 120 }).notNull(),
    destinationUrl: nvarchar({ length: 2048 }).notNull(),
    network: nvarchar({ length: 80 }).notNull(),
    trackingParameter: nvarchar({ length: 64 }).notNull(),
    maxCashbackPaise: bigint({ mode: "bigint" }),
    enabled: bit().notNull().default(false),
    incentivePermissionVerifiedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [uniqueIndex("stores_slug_uidx").on(t.slug), index("stores_enabled_name_idx").on(t.enabled, t.name)],
);

export const clicks = mssqlTable(
  "clicks",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    trackingToken: nvarchar({ length: 128 }).notNull(),
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => appUsers.id),
    storeId: nvarchar({ length: 64 })
      .notNull()
      .references(() => stores.id),
    storeSlug: nvarchar({ length: 120 }).notNull(),
    network: nvarchar({ length: 80 }).notNull(),
    platformFeeBps: int().notNull(),
    maxCashbackPaise: bigint({ mode: "bigint" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("clicks_tracking_token_uidx").on(t.trackingToken),
    index("clicks_user_created_idx").on(t.userId, t.createdAt),
    index("clicks_store_created_idx").on(t.storeId, t.createdAt),
  ],
);

export const affiliateEvents = mssqlTable(
  "affiliate_events",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    network: nvarchar({ length: 80 }).notNull(),
    providerEventId: nvarchar({ length: 200 }).notNull(),
    eventType: nvarchar({ length: 80 }).notNull(),
    payloadHash: char({ length: 64 }).notNull(),
    occurredAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    receivedAt: createdAt(),
    normalizedBody: nvarchar({ length: "max" }),
  },
  (t) => [
    uniqueIndex("affiliate_events_network_event_uidx").on(t.network, t.providerEventId),
    index("affiliate_events_network_occurred_idx").on(t.network, t.occurredAt),
  ],
);

export const attributionClaims = mssqlTable(
  "attribution_claims",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    network: nvarchar({ length: 80 }).notNull(),
    externalOrderKey: nvarchar({ length: 200 }).notNull(),
    componentKey: nvarchar({ length: 200 }).notNull(),
    clickId: nvarchar({ length: 64 })
      .notNull()
      .references(() => clicks.id),
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => appUsers.id),
    claimedAt: createdAt(),
  },
  (t) => [
    uniqueIndex("attribution_claims_owner_uidx").on(t.network, t.externalOrderKey, t.componentKey),
    index("attribution_claims_click_idx").on(t.clickId),
    index("attribution_claims_user_idx").on(t.userId, t.claimedAt),
  ],
);

export const merchantOrders = mssqlTable(
  "merchant_orders",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    network: nvarchar({ length: 80 }).notNull(),
    externalOrderId: nvarchar({ length: 200 }).notNull(),
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => appUsers.id),
    storeId: nvarchar({ length: 64 })
      .notNull()
      .references(() => stores.id),
    clickId: nvarchar({ length: 64 })
      .notNull()
      .references(() => clicks.id),
    status: nvarchar({ length: 40 }).notNull(),
    orderedAt: datetime2({ mode: "date", precision: 3 }),
    createdAt: createdAt(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [
    uniqueIndex("merchant_orders_network_order_uidx").on(t.network, t.externalOrderId),
    index("merchant_orders_user_created_idx").on(t.userId, t.createdAt),
  ],
);

export const conversionComponents = mssqlTable(
  "conversion_components",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    orderId: nvarchar({ length: 64 })
      .notNull()
      .references(() => merchantOrders.id),
    network: nvarchar({ length: 80 }).notNull(),
    externalComponentId: nvarchar({ length: 200 }).notNull(),
    status: nvarchar({ length: 40 }).notNull(),
    pendingCommissionPaise: money(),
    settledCommissionPaise: money(),
    pendingRewardPaise: money(),
    redeemableRewardPaise: money(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [
    uniqueIndex("conversion_components_network_component_uidx").on(t.network, t.externalComponentId),
    index("conversion_components_order_idx").on(t.orderId),
  ],
);

export const settlementEvidence = mssqlTable(
  "settlement_evidence",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    network: nvarchar({ length: 80 }).notNull(),
    settlementId: nvarchar({ length: 200 }).notNull(),
    externalOrderId: nvarchar({ length: 200 }),
    externalComponentId: nvarchar({ length: 200 }),
    evidenceHash: char({ length: 64 }).notNull(),
    amountPaise: bigint({ mode: "bigint" }).notNull(),
    settledAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    receivedAt: createdAt(),
  },
  (t) => [
    uniqueIndex("settlement_evidence_network_settlement_uidx").on(t.network, t.settlementId),
    index("settlement_evidence_settled_idx").on(t.settledAt),
  ],
);

export const transactionEvents = mssqlTable(
  "transaction_events",
  {
    eventSequence: bigint({ mode: "bigint" }).identity(),
    id: nvarchar({ length: 64 }).primaryKey(),
    eventKey: nvarchar({ length: 400 }).notNull(),
    aggregateType: nvarchar({ length: 48 }).notNull(),
    aggregateId: nvarchar({ length: 128 }).notNull(),
    eventType: nvarchar({ length: 64 }).notNull(),
    userId: nvarchar({ length: 128 }).references(() => appUsers.id),
    payloadHash: char({ length: 64 }).notNull(),
    payload: nvarchar({ length: "max" }).notNull(),
    occurredAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("transaction_events_key_uidx").on(t.eventKey),
    uniqueIndex("transaction_events_sequence_uidx").on(t.eventSequence),
    index("transaction_events_aggregate_idx").on(t.aggregateType, t.aggregateId, t.eventSequence),
    index("transaction_events_user_idx").on(t.userId, t.eventSequence),
  ],
);

export const rewardLedgerEntries = mssqlTable(
  "reward_ledger_entries",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    idempotencyKey: nvarchar({ length: 240 }).notNull(),
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => appUsers.id),
    kind: nvarchar({ length: 48 }).notNull(),
    pendingDeltaPaise: money(),
    redeemableDeltaPaise: money(),
    lifetimeDeltaPaise: money(),
    debtDeltaPaise: money(),
    reservedDeltaPaise: money(),
    redeemedDeltaPaise: money(),
    referenceType: nvarchar({ length: 48 }).notNull(),
    referenceId: nvarchar({ length: 128 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("reward_ledger_idempotency_uidx").on(t.idempotencyKey),
    index("reward_ledger_user_created_idx").on(t.userId, t.createdAt),
    index("reward_ledger_reference_idx").on(t.referenceType, t.referenceId),
  ],
);

export const balanceProjections = mssqlTable("balance_projections", {
  userId: nvarchar({ length: 128 })
    .primaryKey()
    .references(() => appUsers.id, { onDelete: "cascade" }),
  pendingPaise: money(),
  redeemablePaise: money(),
  lifetimePaise: money(),
  debtPaise: money(),
  reservedPaise: money(),
  redeemedPaise: money(),
  version: int().notNull().default(0),
  updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
});

export const reconciliationCases = mssqlTable(
  "reconciliation_cases",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    userId: nvarchar({ length: 128 }).references(() => appUsers.id),
    storeId: nvarchar({ length: 64 }),
    network: nvarchar({ length: 80 }).notNull(),
    reason: nvarchar({ length: 80 }).notNull(),
    status: nvarchar({ length: 40 }).notNull(),
    externalOrderId: nvarchar({ length: 200 }),
    requestedAmountPaise: bigint({ mode: "bigint" }),
    occurredAt: datetime2({ mode: "date", precision: 3 }),
    evidenceHash: char({ length: 64 }),
    evidencePayload: nvarchar({ length: "max" }),
    createdAt: createdAt(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [
    index("reconciliation_status_created_idx").on(t.status, t.createdAt),
    index("reconciliation_user_created_idx").on(t.userId, t.createdAt),
  ],
);

export const giftCardInventory = mssqlTable(
  "gift_card_inventory",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    issuer: nvarchar({ length: 80 }).notNull(),
    denominationPaise: bigint({ mode: "bigint" }).notNull(),
    codeCiphertext: varbinary({ length: "max" }).notNull(),
    pinCiphertext: varbinary({ length: "max" }),
    codeFingerprint: char({ length: 64 }).notNull(),
    expiresAt: datetime2({ mode: "date", precision: 3 }),
    status: nvarchar({ length: 32 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("gift_card_inventory_fingerprint_uidx").on(t.codeFingerprint),
    index("gift_card_inventory_available_idx").on(t.issuer, t.status, t.denominationPaise),
  ],
);

export const redemptions = mssqlTable(
  "redemptions",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    userId: nvarchar({ length: 128 })
      .notNull()
      .references(() => appUsers.id),
    idempotencyKey: nvarchar({ length: 200 }).notNull(),
    amountPaise: bigint({ mode: "bigint" }).notNull(),
    status: nvarchar({ length: 40 }).notNull(),
    requestedAt: createdAt(),
    updatedAt: datetime2({ mode: "date", precision: 3 }).notNull(),
  },
  (t) => [
    uniqueIndex("redemptions_user_idempotency_uidx").on(t.userId, t.idempotencyKey),
    index("redemptions_user_requested_idx").on(t.userId, t.requestedAt),
    index("redemptions_status_requested_idx").on(t.status, t.requestedAt),
  ],
);

export const redemptionItems = mssqlTable(
  "redemption_items",
  {
    redemptionId: nvarchar({ length: 64 })
      .notNull()
      .references(() => redemptions.id),
    giftCardId: nvarchar({ length: 64 })
      .notNull()
      .references(() => giftCardInventory.id),
  },
  (t) => [
    primaryKey({ name: "redemption_items_pk", columns: [t.redemptionId, t.giftCardId] }),
    uniqueIndex("redemption_items_gift_card_uidx").on(t.giftCardId),
  ],
);

export const outboxMessages = mssqlTable(
  "outbox_messages",
  {
    id: nvarchar({ length: 64 }).primaryKey(),
    topic: nvarchar({ length: 120 }).notNull(),
    messageKey: nvarchar({ length: 200 }).notNull(),
    payload: nvarchar({ length: "max" }).notNull(),
    status: nvarchar({ length: 24 }).notNull().default("pending"),
    availableAt: datetime2({ mode: "date", precision: 3 }).notNull(),
    lockedUntil: datetime2({ mode: "date", precision: 3 }),
    lockOwner: nvarchar({ length: 128 }),
    attempts: int().notNull().default(0),
    lastError: nvarchar({ length: 2000 }),
    createdAt: createdAt(),
    deliveredAt: datetime2({ mode: "date", precision: 3 }),
  },
  (t) => [
    uniqueIndex("outbox_topic_key_uidx").on(t.topic, t.messageKey),
    index("outbox_dispatch_idx").on(t.status, t.availableAt, t.createdAt),
  ],
);
