ALTER TABLE [reconciliation_cases] ADD [storeId] nvarchar(64);--> statement-breakpoint
ALTER TABLE [reconciliation_cases] ADD [externalOrderId] nvarchar(200);--> statement-breakpoint
ALTER TABLE [reconciliation_cases] ADD [requestedAmountPaise] bigint;--> statement-breakpoint
ALTER TABLE [reconciliation_cases] ADD [occurredAt] datetime2(3);--> statement-breakpoint
ALTER TABLE [reconciliation_cases] ADD [evidencePayload] nvarchar(max);--> statement-breakpoint
CREATE INDEX [reconciliation_user_created_idx] ON [reconciliation_cases] ([userId],[createdAt]);