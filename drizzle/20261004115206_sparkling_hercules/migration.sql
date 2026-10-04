CREATE TABLE [transaction_events] (
	[eventSequence] bigint IDENTITY(1, 1),
	[id] nvarchar(64),
	[eventKey] nvarchar(400) NOT NULL,
	[aggregateType] nvarchar(48) NOT NULL,
	[aggregateId] nvarchar(128) NOT NULL,
	[eventType] nvarchar(64) NOT NULL,
	[userId] nvarchar(128),
	[payloadHash] char(64) NOT NULL,
	[payload] nvarchar(max) NOT NULL,
	[occurredAt] datetime2(3) NOT NULL,
	[createdAt] datetime2(3) NOT NULL CONSTRAINT [transaction_events_createdAt_default] DEFAULT (getdate()),
	CONSTRAINT [transaction_events_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
ALTER TABLE [transaction_events] ADD CONSTRAINT [transaction_events_userId_app_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [app_users]([id]);--> statement-breakpoint
CREATE UNIQUE INDEX [transaction_events_key_uidx] ON [transaction_events] ([eventKey]);--> statement-breakpoint
CREATE UNIQUE INDEX [transaction_events_sequence_uidx] ON [transaction_events] ([eventSequence]);--> statement-breakpoint
CREATE INDEX [transaction_events_aggregate_idx] ON [transaction_events] ([aggregateType],[aggregateId],[eventSequence]);--> statement-breakpoint
CREATE INDEX [transaction_events_user_idx] ON [transaction_events] ([userId],[eventSequence]);