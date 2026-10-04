CREATE TABLE [auth_accounts] (
	[id] nvarchar(128),
	[accountId] nvarchar(255) NOT NULL,
	[providerId] nvarchar(255) NOT NULL,
	[userId] nvarchar(128) NOT NULL,
	[accessToken] nvarchar(max),
	[refreshToken] nvarchar(max),
	[idToken] nvarchar(max),
	[accessTokenExpiresAt] datetime2(3),
	[refreshTokenExpiresAt] datetime2(3),
	[scope] nvarchar(1000),
	[password] nvarchar(max),
	[createdAt] datetime2(3) NOT NULL,
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [auth_accounts_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [auth_sessions] (
	[id] nvarchar(128),
	[expiresAt] datetime2(3) NOT NULL,
	[token] nvarchar(255) NOT NULL,
	[createdAt] datetime2(3) NOT NULL,
	[updatedAt] datetime2(3) NOT NULL,
	[ipAddress] nvarchar(255),
	[userAgent] nvarchar(2048),
	[userId] nvarchar(128) NOT NULL,
	CONSTRAINT [auth_sessions_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [auth_users] (
	[id] nvarchar(128),
	[name] nvarchar(255) NOT NULL,
	[email] nvarchar(320) NOT NULL,
	[emailVerified] bit NOT NULL CONSTRAINT [auth_users_emailVerified_default] DEFAULT ((0)),
	[image] nvarchar(2048),
	[createdAt] datetime2(3) NOT NULL,
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [auth_users_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
CREATE TABLE [auth_verifications] (
	[id] nvarchar(128),
	[identifier] nvarchar(255) NOT NULL,
	[value] nvarchar(max) NOT NULL,
	[expiresAt] datetime2(3) NOT NULL,
	[createdAt] datetime2(3) NOT NULL,
	[updatedAt] datetime2(3) NOT NULL,
	CONSTRAINT [auth_verifications_pkey] PRIMARY KEY([id])
);
--> statement-breakpoint
ALTER TABLE [auth_accounts] ADD CONSTRAINT [auth_accounts_userId_auth_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [auth_users]([id]) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE [auth_sessions] ADD CONSTRAINT [auth_sessions_userId_auth_users_id_fk] FOREIGN KEY ([userId]) REFERENCES [auth_users]([id]) ON DELETE CASCADE;--> statement-breakpoint
CREATE UNIQUE INDEX [auth_accounts_provider_account_uidx] ON [auth_accounts] ([providerId],[accountId]);--> statement-breakpoint
CREATE INDEX [auth_accounts_user_idx] ON [auth_accounts] ([userId]);--> statement-breakpoint
CREATE UNIQUE INDEX [auth_sessions_token_uidx] ON [auth_sessions] ([token]);--> statement-breakpoint
CREATE INDEX [auth_sessions_user_idx] ON [auth_sessions] ([userId]);--> statement-breakpoint
CREATE UNIQUE INDEX [auth_users_email_uidx] ON [auth_users] ([email]);