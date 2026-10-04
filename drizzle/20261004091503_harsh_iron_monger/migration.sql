ALTER TABLE [redemptions] ADD [idempotencyKey] nvarchar(200);--> statement-breakpoint
UPDATE [redemptions] SET [idempotencyKey] = CONCAT('legacy:', [id]) WHERE [idempotencyKey] IS NULL;--> statement-breakpoint
ALTER TABLE [redemptions] ALTER COLUMN [idempotencyKey] nvarchar(200) NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX [redemptions_user_idempotency_uidx] ON [redemptions] ([userId],[idempotencyKey]);
