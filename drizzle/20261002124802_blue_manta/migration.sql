CREATE TABLE [affiliate_events] (
	[id] nvarchar(64),
	[network] nvarchar(80) NOT NULL,
	[providerEventId] nvarchar(200) NOT NULL,
	[eventType] nvarchar(80) NOT NULL,
	[payloadHash] char(64) NOT NULL,
	[occurredAt] datetime2(3) NOT NULL,
	[receivedAt] datetime2(3) NOT NULL CONSTRAINT [affiliate_events_receivedAt_default] DEFAULT (getdate()),
	[normalizedBody] nvarchar(max),
	CONSTRAINT [affiliate_events_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [app_user_roles] (
	[userId] nvarchar(128),
	[role] nvarchar(32),
	CONSTRAINT [app_user_roles_pk] PRIMARY KEY([userId],[role])
);
--> statement-breakpoint
CREATE TABLE [app_users] (
	[id] nvarchar(128),
	[email] nvarchar(320) NOT NULL,
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [app_users_createdAt_default] DEFAULT (getdate()),
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [app_users_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [attribution_claims] (
	[id] nvarchar(64),
	[network] nvarchar(80) NOT NULL,
	[externalOrderKey] nvarchar(200) NOT NULL,
	[componentKey] nvarchar(200) NOT NULL,
	[clickId] nvarchar(64) NOT NULL,
	[userId] nvarchar(128) NOT NULL,
	[claimedAt] datetime2(3) NOT NULL CONSTRAINT [attribution_claims_claimedAt_default] DEFAULT (getdate()),
	CONSTRAINT [attribution_claims_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [balance_projections] (
	[userId] nvarchar(128),
	[pendingPaise] bigint NOT NULL CONSTRAINT [balance_projections_pendingPaise_default] DEFAULT ((0)),
	[redeemablePaise] bigint NOT NULL CONSTRAINT [balance_projections_redeemablePaise_default] DEFAULT ((0)),
	[lifetimePaise] bigint NOT NULL CONSTRAINT [balance_projections_lifetimePaise_default] DEFAULT ((0)),
	[debtPaise] bigint NOT NULL CONSTRAINT [balance_projections_debtPaise_default] DEFAULT ((0)),
	[reservedPaise] bigint NOT NULL CONSTRAINT [balance_projections_reservedPaise_default] DEFAULT ((0)),
	[redeemedPaise] bigint NOT NULL CONSTRAINT [balance_projections_redeemedPaise_default] DEFAULT ((0)),
	[version] int NOT NULL CONSTRAINT [balance_projections_version_default] DEFAULT ((0)),
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [balance_projections_pkey] PRIMARY KEY([userId])
);
--> statement-breakpoint
CREATE TABLE [clicks] (
	[id] nvarchar(64),
	[trackingToken] nvarchar(128) NOT NULL,
	[userId] nvarchar(128) NOT NULL,
	[storeId] nvarchar(64) NOT NULL,
	[storeSlug] nvarchar(120) NOT NULL,
	[network] nvarchar(80) NOT NULL,
	[platformFeeBps] int NOT NULL,
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [clicks_createdAt_default] DEFAULT (getdate()),
	CONSTRAINT [clicks_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [conversion_components] (
	[id] nvarchar(64),
	[orderId] nvarchar(64) NOT NULL,
	[network] nvarchar(80) NOT NULL,
	[externalComponentId] nvarchar(200) NOT NULL,
	[status] nvarchar(40) NOT NULL,
	[pendingCommissionPaise] bigint NOT NULL CONSTRAINT [conversion_components_pendingCommissionPaise_default] DEFAULT ((0)),
	[settledCommissionPaise] bigint NOT NULL CONSTRAINT [conversion_components_settledCommissionPaise_default] DEFAULT ((0)),
	[pendingRewardPaise] bigint NOT NULL CONSTRAINT [conversion_components_pendingRewardPaise_default] DEFAULT ((0)),
	[redeemableRewardPaise] bigint NOT NULL CONSTRAINT [conversion_components_redeemableRewardPaise_default] DEFAULT ((0)),
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [conversion_components_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [gift_card_inventory] (
	[id] nvarchar(64),
	[issuer] nvarchar(80) NOT NULL,
	[denominationPaise] bigint NOT NULL,
	[codeCiphertext] varbinary(max) NOT NULL,
	[pinCiphertext] varbinary(max),
	[codeFingerprint] char(64) NOT NULL,
	[expiresAt] datetime2(3),
	[status] nvarchar(32) NOT NULL,
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [gift_card_inventory_createdAt_default] DEFAULT (getdate()),
	CONSTRAINT [gift_card_inventory_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [merchant_orders] (
	[id] nvarchar(64),
	[network] nvarchar(80) NOT NULL,
	[externalOrderId] nvarchar(200) NOT NULL,
	[userId] nvarchar(128) NOT NULL,
	[storeId] nvarchar(64) NOT NULL,
	[clickId] nvarchar(64) NOT NULL,
	[status] nvarchar(40) NOT NULL,
	[orderedAt] datetime2(3),
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [merchant_orders_createdAt_default] DEFAULT (getdate()),
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [merchant_orders_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [outbox_messages] (
	[id] nvarchar(64),
	[topic] nvarchar(120) NOT NULL,
	[messageKey] nvarchar(200) NOT NULL,
	[payload] nvarchar(max) NOT NULL,
	[status] nvarchar(24) NOT NULL CONSTRAINT [outbox_messages_status_default] DEFAULT ('pending'),
	[availableAt] datetime2(3) NOT NULL,
	[lockedUntil] datetime2(3),
	[lockOwner] nvarchar(128),
	[attempts] int NOT NULL CONSTRAINT [outbox_messages_attempts_default] DEFAULT ((0)),
	[lastError] nvarchar(2000),
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [outbox_messages_createdAt_default] DEFAULT (getdate()),
	[deliveredAt] datetime2(3),
	CONSTRAINT [outbox_messages_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [reconciliation_cases] (
	[id] nvarchar(64),
	[userId] nvarchar(128),
	[network] nvarchar(80) NOT NULL,
	[reason] nvarchar(80) NOT NULL,
	[status] nvarchar(40) NOT NULL,
	[evidenceHash] char(64),
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [reconciliation_cases_createdAt_default] DEFAULT (getdate()),
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [reconciliation_cases_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [redemption_items] (
	[redemptionId] nvarchar(64),
	[giftCardId] nvarchar(64),
	CONSTRAINT [redemption_items_pk] PRIMARY KEY([redemptionId],[giftCardId])
);
--> statement-breakpoint
CREATE TABLE [redemptions] (
	[id] nvarchar(64),
	[userId] nvarchar(128) NOT NULL,
	[amountPaise] bigint NOT NULL,
	[status] nvarchar(40) NOT NULL,
	[requestedAt] datetime2(3) NOT NULL CONSTRAINT [redemptions_requestedAt_default] DEFAULT (getdate()),
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [redemptions_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [reward_ledger_entries] (
	[id] nvarchar(64),
	[idempotencyKey] nvarchar(240) NOT NULL,
	[userId] nvarchar(128) NOT NULL,
	[kind] nvarchar(48) NOT NULL,
	[pendingDeltaPaise] bigint NOT NULL CONSTRAINT [reward_ledger_entries_pendingDeltaPaise_default] DEFAULT ((0)),
	[redeemableDeltaPaise] bigint NOT NULL CONSTRAINT [reward_ledger_entries_redeemableDeltaPaise_default] DEFAULT ((0)),
	[lifetimeDeltaPaise] bigint NOT NULL CONSTRAINT [reward_ledger_entries_lifetimeDeltaPaise_default] DEFAULT ((0)),
	[debtDeltaPaise] bigint NOT NULL CONSTRAINT [reward_ledger_entries_debtDeltaPaise_default] DEFAULT ((0)),
	[reservedDeltaPaise] bigint NOT NULL CONSTRAINT [reward_ledger_entries_reservedDeltaPaise_default] DEFAULT ((0)),
	[redeemedDeltaPaise] bigint NOT NULL CONSTRAINT [reward_ledger_entries_redeemedDeltaPaise_default] DEFAULT ((0)),
	[referenceType] nvarchar(48) NOT NULL,
	[referenceId] nvarchar(128) NOT NULL,
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [reward_ledger_entries_createdAt_default] DEFAULT (getdate()),
	CONSTRAINT [reward_ledger_entries_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [settlement_evidence] (
	[id] nvarchar(64),
	[network] nvarchar(80) NOT NULL,
	[settlementId] nvarchar(200) NOT NULL,
	[evidenceHash] char(64) NOT NULL,
	[amountPaise] bigint NOT NULL,
	[settledAt] datetime2(3) NOT NULL,
	[receivedAt] datetime2(3) NOT NULL CONSTRAINT [settlement_evidence_receivedAt_default] DEFAULT (getdate()),
	CONSTRAINT [settlement_evidence_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [stores] (
	[id] nvarchar(64),
	[slug] nvarchar(120) NOT NULL,
	[name] nvarchar(120) NOT NULL,
	[destinationUrl] nvarchar(2048) NOT NULL,
	[network] nvarchar(80) NOT NULL,
	[trackingParameter] nvarchar(64) NOT NULL,
	[enabled] bit NOT NULL CONSTRAINT [stores_enabled_default] DEFAULT ((0)),
	[incentivePermissionVerifiedAt] datetime2(3) NOT NULL,
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [stores_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
ALTER TABLE [app_user_roles] ADD CONSTRAINT [app_user_roles_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE [attribution_claims] ADD CONSTRAINT [attribution_claims_clickId_clicks_id_fk] FOREIGN KEY ([clickId]) REFERENCES [clicks]([id]);--> statement-breakpoint
ALTER TABLE [attribution_claims] ADD CONSTRAINT [attribution_claims_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]);--> statement-breakpoint
ALTER TABLE [balance_projections] ADD CONSTRAINT [balance_projections_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE [clicks] ADD CONSTRAINT [clicks_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]);--> statement-breakpoint
ALTER TABLE [clicks] ADD CONSTRAINT [clicks_storeId_stores_id_fk] FOREIGN KEY ([storeId]) REFERENCES [stores]([id]);--> statement-breakpoint
ALTER TABLE [conversion_components] ADD CONSTRAINT [conversion_components_orderId_merchant_orders_id_fk] FOREIGN KEY ([orderId]) REFERENCES [merchant_orders]([id]);--> statement-breakpoint
ALTER TABLE [merchant_orders] ADD CONSTRAINT [merchant_orders_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]);--> statement-breakpoint
ALTER TABLE [merchant_orders] ADD CONSTRAINT [merchant_orders_storeId_stores_id_fk] FOREIGN KEY ([storeId]) REFERENCES [stores]([id]);--> statement-breakpoint
ALTER TABLE [merchant_orders] ADD CONSTRAINT [merchant_orders_clickId_clicks_id_fk] FOREIGN KEY ([clickId]) REFERENCES [clicks]([id]);--> statement-breakpoint
ALTER TABLE [reconciliation_cases] ADD CONSTRAINT [reconciliation_cases_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]);--> statement-breakpoint
ALTER TABLE [redemption_items] ADD CONSTRAINT [redemption_items_redemptionId_redemptions_id_fk] FOREIGN KEY ([redemptionId]) REFERENCES [redemptions]([id]);--> statement-breakpoint
ALTER TABLE [redemption_items] ADD CONSTRAINT [redemption_items_giftCardId_gift_card_inventory_id_fk] FOREIGN KEY ([giftCardId]) REFERENCES [gift_card_inventory]([id]);--> statement-breakpoint
ALTER TABLE [redemptions] ADD CONSTRAINT [redemptions_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]);--> statement-breakpoint
ALTER TABLE [reward_ledger_entries] ADD CONSTRAINT [reward_ledger_entries_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]);--> statement-breakpoint
CREATE UNIQUE INDEX [affiliate_events_network_event_uidx] ON [affiliate_events] ([network],[providerEventId]);--> statement-breakpoint
CREATE INDEX [affiliate_events_network_occurred_idx] ON [affiliate_events] ([network],[occurredAt]);--> statement-breakpoint
CREATE UNIQUE INDEX [app_users_email_uidx] ON [app_users] ([email]);--> statement-breakpoint
CREATE UNIQUE INDEX [attribution_claims_owner_uidx] ON [attribution_claims] ([network],[externalOrderKey],[componentKey]);--> statement-breakpoint
CREATE INDEX [attribution_claims_click_idx] ON [attribution_claims] ([clickId]);--> statement-breakpoint
CREATE INDEX [attribution_claims_user_idx] ON [attribution_claims] ([userId],[claimedAt]);--> statement-breakpoint
CREATE UNIQUE INDEX [clicks_tracking_token_uidx] ON [clicks] ([trackingToken]);--> statement-breakpoint
CREATE INDEX [clicks_user_created_idx] ON [clicks] ([userId],[createdAt]);--> statement-breakpoint
CREATE INDEX [clicks_store_created_idx] ON [clicks] ([storeId],[createdAt]);--> statement-breakpoint
CREATE UNIQUE INDEX [conversion_components_network_component_uidx] ON [conversion_components] ([network],[externalComponentId]);--> statement-breakpoint
CREATE INDEX [conversion_components_order_idx] ON [conversion_components] ([orderId]);--> statement-breakpoint
CREATE UNIQUE INDEX [gift_card_inventory_fingerprint_uidx] ON [gift_card_inventory] ([codeFingerprint]);--> statement-breakpoint
CREATE INDEX [gift_card_inventory_available_idx] ON [gift_card_inventory] ([issuer],[status],[denominationPaise]);--> statement-breakpoint
CREATE UNIQUE INDEX [merchant_orders_network_order_uidx] ON [merchant_orders] ([network],[externalOrderId]);--> statement-breakpoint
CREATE INDEX [merchant_orders_user_created_idx] ON [merchant_orders] ([userId],[createdAt]);--> statement-breakpoint
CREATE UNIQUE INDEX [outbox_topic_key_uidx] ON [outbox_messages] ([topic],[messageKey]);--> statement-breakpoint
CREATE INDEX [outbox_dispatch_idx] ON [outbox_messages] ([status],[availableAt],[createdAt]);--> statement-breakpoint
CREATE INDEX [reconciliation_status_created_idx] ON [reconciliation_cases] ([status],[createdAt]);--> statement-breakpoint
CREATE UNIQUE INDEX [redemption_items_gift_card_uidx] ON [redemption_items] ([giftCardId]);--> statement-breakpoint
CREATE INDEX [redemptions_user_requested_idx] ON [redemptions] ([userId],[requestedAt]);--> statement-breakpoint
CREATE INDEX [redemptions_status_requested_idx] ON [redemptions] ([status],[requestedAt]);--> statement-breakpoint
CREATE UNIQUE INDEX [reward_ledger_idempotency_uidx] ON [reward_ledger_entries] ([idempotencyKey]);--> statement-breakpoint
CREATE INDEX [reward_ledger_user_created_idx] ON [reward_ledger_entries] ([userId],[createdAt]);--> statement-breakpoint
CREATE INDEX [reward_ledger_reference_idx] ON [reward_ledger_entries] ([referenceType],[referenceId]);--> statement-breakpoint
CREATE UNIQUE INDEX [settlement_evidence_network_settlement_uidx] ON [settlement_evidence] ([network],[settlementId]);--> statement-breakpoint
CREATE INDEX [settlement_evidence_settled_idx] ON [settlement_evidence] ([settledAt]);--> statement-breakpoint
CREATE UNIQUE INDEX [stores_slug_uidx] ON [stores] ([slug]);--> statement-breakpoint
CREATE INDEX [stores_enabled_name_idx] ON [stores] ([enabled],[name]);