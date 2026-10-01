BEGIN TRY

BEGIN TRAN;

-- CreateSchema
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'dbo') EXEC sp_executesql N'CREATE SCHEMA [dbo];';

-- CreateTable
CREATE TABLE [dbo].[app_users] (
    [id] NVARCHAR(128) NOT NULL,
    [email] NVARCHAR(320) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [app_users_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [app_users_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [app_users_email_key] UNIQUE NONCLUSTERED ([email])
);

-- CreateTable
CREATE TABLE [dbo].[app_user_roles] (
    [userId] NVARCHAR(128) NOT NULL,
    [role] NVARCHAR(32) NOT NULL,
    CONSTRAINT [app_user_roles_pkey] PRIMARY KEY CLUSTERED ([userId],[role])
);

-- CreateTable
CREATE TABLE [dbo].[stores] (
    [id] NVARCHAR(64) NOT NULL,
    [slug] NVARCHAR(120) NOT NULL,
    [name] NVARCHAR(120) NOT NULL,
    [destinationUrl] NVARCHAR(2048) NOT NULL,
    [network] NVARCHAR(80) NOT NULL,
    [trackingParameter] NVARCHAR(64) NOT NULL,
    [enabled] BIT NOT NULL CONSTRAINT [stores_enabled_df] DEFAULT 0,
    [incentivePermissionVerifiedAt] DATETIME2 NOT NULL,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [stores_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [stores_slug_key] UNIQUE NONCLUSTERED ([slug])
);

-- CreateTable
CREATE TABLE [dbo].[clicks] (
    [id] NVARCHAR(64) NOT NULL,
    [trackingToken] NVARCHAR(128) NOT NULL,
    [userId] NVARCHAR(128) NOT NULL,
    [storeId] NVARCHAR(64) NOT NULL,
    [storeSlug] NVARCHAR(120) NOT NULL,
    [network] NVARCHAR(80) NOT NULL,
    [platformFeeBps] INT NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [clicks_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [clicks_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [clicks_trackingToken_key] UNIQUE NONCLUSTERED ([trackingToken])
);

-- CreateTable
CREATE TABLE [dbo].[affiliate_events] (
    [id] NVARCHAR(64) NOT NULL,
    [network] NVARCHAR(80) NOT NULL,
    [providerEventId] NVARCHAR(200) NOT NULL,
    [eventType] NVARCHAR(80) NOT NULL,
    [payloadHash] CHAR(64) NOT NULL,
    [occurredAt] DATETIME2 NOT NULL,
    [receivedAt] DATETIME2 NOT NULL CONSTRAINT [affiliate_events_receivedAt_df] DEFAULT CURRENT_TIMESTAMP,
    [normalizedBody] NVARCHAR(max),
    CONSTRAINT [affiliate_events_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [affiliate_events_network_providerEventId_key] UNIQUE NONCLUSTERED ([network],[providerEventId])
);

-- CreateTable
CREATE TABLE [dbo].[attribution_claims] (
    [id] NVARCHAR(64) NOT NULL,
    [network] NVARCHAR(80) NOT NULL,
    [externalOrderKey] NVARCHAR(200) NOT NULL,
    [componentKey] NVARCHAR(200) NOT NULL,
    [clickId] NVARCHAR(64) NOT NULL,
    [userId] NVARCHAR(128) NOT NULL,
    [claimedAt] DATETIME2 NOT NULL CONSTRAINT [attribution_claims_claimedAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [attribution_claims_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [attribution_claims_network_externalOrderKey_componentKey_key] UNIQUE NONCLUSTERED ([network],[externalOrderKey],[componentKey])
);

-- CreateTable
CREATE TABLE [dbo].[merchant_orders] (
    [id] NVARCHAR(64) NOT NULL,
    [network] NVARCHAR(80) NOT NULL,
    [externalOrderId] NVARCHAR(200) NOT NULL,
    [userId] NVARCHAR(128) NOT NULL,
    [storeId] NVARCHAR(64) NOT NULL,
    [clickId] NVARCHAR(64) NOT NULL,
    [status] NVARCHAR(40) NOT NULL,
    [orderedAt] DATETIME2,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [merchant_orders_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [merchant_orders_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [merchant_orders_network_externalOrderId_key] UNIQUE NONCLUSTERED ([network],[externalOrderId])
);

-- CreateTable
CREATE TABLE [dbo].[conversion_components] (
    [id] NVARCHAR(64) NOT NULL,
    [orderId] NVARCHAR(64) NOT NULL,
    [network] NVARCHAR(80) NOT NULL,
    [externalComponentId] NVARCHAR(200) NOT NULL,
    [status] NVARCHAR(40) NOT NULL,
    [pendingCommissionPaise] BIGINT NOT NULL CONSTRAINT [conversion_components_pendingCommissionPaise_df] DEFAULT 0,
    [settledCommissionPaise] BIGINT NOT NULL CONSTRAINT [conversion_components_settledCommissionPaise_df] DEFAULT 0,
    [pendingRewardPaise] BIGINT NOT NULL CONSTRAINT [conversion_components_pendingRewardPaise_df] DEFAULT 0,
    [redeemableRewardPaise] BIGINT NOT NULL CONSTRAINT [conversion_components_redeemableRewardPaise_df] DEFAULT 0,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [conversion_components_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [conversion_components_network_externalComponentId_key] UNIQUE NONCLUSTERED ([network],[externalComponentId])
);

-- CreateTable
CREATE TABLE [dbo].[settlement_evidence] (
    [id] NVARCHAR(64) NOT NULL,
    [network] NVARCHAR(80) NOT NULL,
    [settlementId] NVARCHAR(200) NOT NULL,
    [evidenceHash] CHAR(64) NOT NULL,
    [amountPaise] BIGINT NOT NULL,
    [settledAt] DATETIME2 NOT NULL,
    [receivedAt] DATETIME2 NOT NULL CONSTRAINT [settlement_evidence_receivedAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [settlement_evidence_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [settlement_evidence_network_settlementId_key] UNIQUE NONCLUSTERED ([network],[settlementId])
);

-- CreateTable
CREATE TABLE [dbo].[reward_ledger_entries] (
    [id] NVARCHAR(64) NOT NULL,
    [idempotencyKey] NVARCHAR(240) NOT NULL,
    [userId] NVARCHAR(128) NOT NULL,
    [kind] NVARCHAR(48) NOT NULL,
    [pendingDeltaPaise] BIGINT NOT NULL CONSTRAINT [reward_ledger_entries_pendingDeltaPaise_df] DEFAULT 0,
    [redeemableDeltaPaise] BIGINT NOT NULL CONSTRAINT [reward_ledger_entries_redeemableDeltaPaise_df] DEFAULT 0,
    [lifetimeDeltaPaise] BIGINT NOT NULL CONSTRAINT [reward_ledger_entries_lifetimeDeltaPaise_df] DEFAULT 0,
    [debtDeltaPaise] BIGINT NOT NULL CONSTRAINT [reward_ledger_entries_debtDeltaPaise_df] DEFAULT 0,
    [reservedDeltaPaise] BIGINT NOT NULL CONSTRAINT [reward_ledger_entries_reservedDeltaPaise_df] DEFAULT 0,
    [redeemedDeltaPaise] BIGINT NOT NULL CONSTRAINT [reward_ledger_entries_redeemedDeltaPaise_df] DEFAULT 0,
    [referenceType] NVARCHAR(48) NOT NULL,
    [referenceId] NVARCHAR(128) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [reward_ledger_entries_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [reward_ledger_entries_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [reward_ledger_entries_idempotencyKey_key] UNIQUE NONCLUSTERED ([idempotencyKey])
);

-- CreateTable
CREATE TABLE [dbo].[balance_projections] (
    [userId] NVARCHAR(128) NOT NULL,
    [pendingPaise] BIGINT NOT NULL CONSTRAINT [balance_projections_pendingPaise_df] DEFAULT 0,
    [redeemablePaise] BIGINT NOT NULL CONSTRAINT [balance_projections_redeemablePaise_df] DEFAULT 0,
    [lifetimePaise] BIGINT NOT NULL CONSTRAINT [balance_projections_lifetimePaise_df] DEFAULT 0,
    [debtPaise] BIGINT NOT NULL CONSTRAINT [balance_projections_debtPaise_df] DEFAULT 0,
    [reservedPaise] BIGINT NOT NULL CONSTRAINT [balance_projections_reservedPaise_df] DEFAULT 0,
    [redeemedPaise] BIGINT NOT NULL CONSTRAINT [balance_projections_redeemedPaise_df] DEFAULT 0,
    [version] INT NOT NULL CONSTRAINT [balance_projections_version_df] DEFAULT 0,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [balance_projections_pkey] PRIMARY KEY CLUSTERED ([userId])
);

-- CreateTable
CREATE TABLE [dbo].[reconciliation_cases] (
    [id] NVARCHAR(64) NOT NULL,
    [userId] NVARCHAR(128),
    [network] NVARCHAR(80) NOT NULL,
    [reason] NVARCHAR(80) NOT NULL,
    [status] NVARCHAR(40) NOT NULL,
    [evidenceHash] CHAR(64),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [reconciliation_cases_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [reconciliation_cases_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[gift_card_inventory] (
    [id] NVARCHAR(64) NOT NULL,
    [issuer] NVARCHAR(80) NOT NULL,
    [denominationPaise] BIGINT NOT NULL,
    [codeCiphertext] VARBINARY(max) NOT NULL,
    [pinCiphertext] VARBINARY(max),
    [codeFingerprint] CHAR(64) NOT NULL,
    [expiresAt] DATETIME2,
    [status] NVARCHAR(32) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [gift_card_inventory_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [gift_card_inventory_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [gift_card_inventory_codeFingerprint_key] UNIQUE NONCLUSTERED ([codeFingerprint])
);

-- CreateTable
CREATE TABLE [dbo].[redemptions] (
    [id] NVARCHAR(64) NOT NULL,
    [userId] NVARCHAR(128) NOT NULL,
    [amountPaise] BIGINT NOT NULL,
    [status] NVARCHAR(40) NOT NULL,
    [requestedAt] DATETIME2 NOT NULL CONSTRAINT [redemptions_requestedAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [redemptions_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[redemption_items] (
    [redemptionId] NVARCHAR(64) NOT NULL,
    [giftCardId] NVARCHAR(64) NOT NULL,
    CONSTRAINT [redemption_items_pkey] PRIMARY KEY CLUSTERED ([redemptionId],[giftCardId]),
    CONSTRAINT [redemption_items_giftCardId_key] UNIQUE NONCLUSTERED ([giftCardId])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [stores_enabled_name_idx] ON [dbo].[stores]([enabled], [name]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [clicks_userId_createdAt_idx] ON [dbo].[clicks]([userId], [createdAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [clicks_storeId_createdAt_idx] ON [dbo].[clicks]([storeId], [createdAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [affiliate_events_network_occurredAt_idx] ON [dbo].[affiliate_events]([network], [occurredAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [attribution_claims_clickId_idx] ON [dbo].[attribution_claims]([clickId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [attribution_claims_userId_claimedAt_idx] ON [dbo].[attribution_claims]([userId], [claimedAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [merchant_orders_userId_createdAt_idx] ON [dbo].[merchant_orders]([userId], [createdAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [conversion_components_orderId_idx] ON [dbo].[conversion_components]([orderId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [settlement_evidence_settledAt_idx] ON [dbo].[settlement_evidence]([settledAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [reward_ledger_entries_userId_createdAt_idx] ON [dbo].[reward_ledger_entries]([userId], [createdAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [reward_ledger_entries_referenceType_referenceId_idx] ON [dbo].[reward_ledger_entries]([referenceType], [referenceId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [reconciliation_cases_status_createdAt_idx] ON [dbo].[reconciliation_cases]([status], [createdAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [gift_card_inventory_issuer_status_denominationPaise_idx] ON [dbo].[gift_card_inventory]([issuer], [status], [denominationPaise]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [redemptions_userId_requestedAt_idx] ON [dbo].[redemptions]([userId], [requestedAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [redemptions_status_requestedAt_idx] ON [dbo].[redemptions]([status], [requestedAt]);

-- AddForeignKey
ALTER TABLE [dbo].[app_user_roles] ADD CONSTRAINT [app_user_roles_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[app_users]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[clicks] ADD CONSTRAINT [clicks_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[app_users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[clicks] ADD CONSTRAINT [clicks_storeId_fkey] FOREIGN KEY ([storeId]) REFERENCES [dbo].[stores]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[merchant_orders] ADD CONSTRAINT [merchant_orders_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[app_users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[merchant_orders] ADD CONSTRAINT [merchant_orders_storeId_fkey] FOREIGN KEY ([storeId]) REFERENCES [dbo].[stores]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[merchant_orders] ADD CONSTRAINT [merchant_orders_clickId_fkey] FOREIGN KEY ([clickId]) REFERENCES [dbo].[clicks]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[conversion_components] ADD CONSTRAINT [conversion_components_orderId_fkey] FOREIGN KEY ([orderId]) REFERENCES [dbo].[merchant_orders]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[reward_ledger_entries] ADD CONSTRAINT [reward_ledger_entries_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[app_users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[balance_projections] ADD CONSTRAINT [balance_projections_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[app_users]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[reconciliation_cases] ADD CONSTRAINT [reconciliation_cases_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[app_users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[redemptions] ADD CONSTRAINT [redemptions_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[app_users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[redemption_items] ADD CONSTRAINT [redemption_items_redemptionId_fkey] FOREIGN KEY ([redemptionId]) REFERENCES [dbo].[redemptions]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[redemption_items] ADD CONSTRAINT [redemption_items_giftCardId_fkey] FOREIGN KEY ([giftCardId]) REFERENCES [dbo].[gift_card_inventory]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

