variable "resource_group_name" {
  type        = string
  description = "Existing or new resource group that owns the RewardRouter resources. Import existing resources before apply."
}

variable "location" {
  type        = string
  description = "Azure region for the resource group, SQL resources, and Static Web App."
}

variable "sql_server_name" {
  type        = string
  description = "Globally unique Azure SQL logical server name."
}

variable "sql_database_name" {
  type        = string
  description = "Azure SQL database name."
}

variable "sql_admin_login" {
  type        = string
  description = "Azure SQL administrator login."
}

variable "sql_admin_password" {
  type        = string
  sensitive   = true
  description = "Azure SQL administrator password. Keep it in the deployment secret store."
}

variable "sql_sku_name" {
  type        = string
  description = "Azure SQL database SKU."
}

variable "sql_auto_pause_delay_in_minutes" {
  type        = number
  description = "Azure SQL serverless auto-pause delay."
}

variable "sql_min_capacity" {
  type        = number
  description = "Azure SQL serverless minimum capacity."
}

variable "sql_max_size_gb" {
  type        = number
  description = "Maximum Azure SQL database size in GB."
}

variable "sql_storage_account_type" {
  type        = string
  description = "Azure SQL database backup storage redundancy."
}

variable "additional_sql_firewall_rules" {
  type = map(object({
    start_ip_address = string
    end_ip_address   = string
  }))
  default     = {}
  description = "Explicit operator-approved SQL firewall rules. Keep this empty unless public access is required."
}

variable "static_web_app_name" {
  type        = string
  description = "Azure Static Web App resource name."
}

variable "app_url" {
  type        = string
  description = "Canonical HTTPS application origin used by BetterAuth callbacks and absolute links."

  validation {
    condition     = can(regex("^https://", var.app_url))
    error_message = "app_url must use HTTPS."
  }
}

variable "database_url" {
  type        = string
  sensitive   = true
  description = "TLS-validating MSSQL connection string consumed by the application."
}

variable "better_auth_secret" {
  type        = string
  sensitive   = true
  description = "BetterAuth session signing secret."
}

variable "microsoft_client_id" {
  type        = string
  description = "Microsoft OAuth application client ID."
}

variable "microsoft_client_secret" {
  type        = string
  sensitive   = true
  description = "Microsoft OAuth application client secret."
}

variable "microsoft_tenant_id" {
  type        = string
  default     = null
  description = "Optional Microsoft tenant restriction."
}

variable "better_auth_db_pool_min" {
  type        = number
  description = "BetterAuth MSSQL pool minimum."
}

variable "better_auth_db_pool_max" {
  type        = number
  description = "BetterAuth MSSQL pool maximum."
}

variable "reward_issuer" {
  type        = string
  description = "The one gift-card issuer enabled for the initial redemption product. Set this to Amazon."
}

variable "affiliate_webhook_max_age_seconds" {
  type        = number
  description = "Maximum accepted age for signed affiliate webhook timestamps."
}

variable "affiliate_webhook_secrets" {
  type        = map(string)
  sensitive   = true
  default     = {}
  description = "Network-name to HMAC secret map. Keys become AFFILIATE_WEBHOOK_SECRET_* app settings."
}

variable "default_platform_fee_bps" {
  type        = number
  description = "Operator-configured platform fee in basis points."
}

variable "minimum_redemption_paise" {
  type        = number
  description = "Minimum redemption amount in paise."
}

variable "maximum_redemption_paise" {
  type        = number
  description = "Maximum redemption amount in paise."
}

variable "reconciliation_batch_size" {
  type        = number
  description = "Maximum settlement reconciliation batch size."
}

variable "account_history_limit" {
  type        = number
  description = "Maximum number of account orders returned to a signed-in user."
}

variable "max_request_body_bytes" {
  type        = number
  description = "Maximum accepted request body size in bytes."
}

variable "outbox_batch_size" {
  type        = number
  description = "Maximum number of outbox messages leased by one relay run."
}

variable "outbox_lease_duration_seconds" {
  type        = number
  description = "Duration of an outbox message lease."
}

variable "outbox_max_attempts" {
  type        = number
  description = "Maximum outbox delivery attempts before dead-lettering."
}

variable "outbox_backoff_multiplier_seconds" {
  type        = number
  description = "Retry backoff multiplier for outbox delivery failures."
}

variable "outbox_dispatch_url" {
  type        = string
  default     = null
  description = "Optional HTTPS endpoint that accepts signed transactional outbox events. Required before enabling a relay."
}

variable "outbox_dispatch_secret" {
  type        = string
  sensitive   = true
  default     = null
  description = "Optional HMAC secret for the configured transactional outbox endpoint."
}

variable "outbox_dispatch_timeout_ms" {
  type        = string
  default     = null
  description = "Optional timeout for transactional outbox endpoint requests."
}

variable "gift_card_encryption_key" {
  type        = string
  sensitive   = true
  description = "Base64-encoded 32-byte AES-256-GCM key for gift-card inventory."
}

variable "applicationinsights_connection_string" {
  type        = string
  sensitive   = true
  default     = null
  description = "Optional Application Insights connection string."
}

variable "application_insights_name" {
  type        = string
  description = "Application Insights component name."
}

variable "log_analytics_workspace_name" {
  type        = string
  description = "Log Analytics workspace name used by Application Insights."
}

variable "log_analytics_sku" {
  type        = string
  description = "Log Analytics workspace SKU."
}

variable "log_analytics_retention_in_days" {
  type        = number
  description = "Log Analytics retention period."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Operator-managed Azure resource tags."
}
