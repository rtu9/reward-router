locals {
  affiliate_webhook_app_settings = {
    for network, secret in var.affiliate_webhook_secrets :
    "AFFILIATE_WEBHOOK_SECRET_${upper(replace(replace(network, ".", "_"), "-", "_"))}" => secret
  }

  outbox_dispatch_values = [
    trimspace(var.outbox_dispatch_url == null ? "" : var.outbox_dispatch_url),
    trimspace(var.outbox_dispatch_secret == null ? "" : var.outbox_dispatch_secret),
    trimspace(var.outbox_dispatch_timeout_ms == null ? "" : var.outbox_dispatch_timeout_ms),
  ]
  outbox_dispatch_empty      = alltrue([for value in local.outbox_dispatch_values : value == ""])
  outbox_dispatch_configured = alltrue([for value in local.outbox_dispatch_values : value != ""])

  app_settings = merge(
    {
      APP_URL                           = var.app_url
      DATABASE_URL                      = var.database_url
      BETTER_AUTH_SECRET                = var.better_auth_secret
      MICROSOFT_CLIENT_ID               = var.microsoft_client_id
      MICROSOFT_CLIENT_SECRET           = var.microsoft_client_secret
      BETTER_AUTH_DB_POOL_MIN           = tostring(var.better_auth_db_pool_min)
      BETTER_AUTH_DB_POOL_MAX           = tostring(var.better_auth_db_pool_max)
      DEFAULT_PLATFORM_FEE_BPS          = tostring(var.default_platform_fee_bps)
      MINIMUM_REDEMPTION_PAISE          = tostring(var.minimum_redemption_paise)
      MAXIMUM_REDEMPTION_PAISE          = tostring(var.maximum_redemption_paise)
      RECONCILIATION_BATCH_SIZE         = tostring(var.reconciliation_batch_size)
      ACCOUNT_HISTORY_LIMIT             = tostring(var.account_history_limit)
      MAX_REQUEST_BODY_BYTES            = tostring(var.max_request_body_bytes)
      RELAY_BATCH_SIZE                  = tostring(var.outbox_batch_size)
      OUTBOX_LEASE_DURATION_SECONDS     = tostring(var.outbox_lease_duration_seconds)
      OUTBOX_MAX_ATTEMPTS               = tostring(var.outbox_max_attempts)
      OUTBOX_BACKOFF_MULTIPLIER_SECONDS = tostring(var.outbox_backoff_multiplier_seconds)
      REWARD_ISSUER                     = var.reward_issuer
      AFFILIATE_WEBHOOK_MAX_AGE_SECONDS = tostring(var.affiliate_webhook_max_age_seconds)
      GIFT_CARD_ENCRYPTION_KEY          = var.gift_card_encryption_key
      APPLICATIONINSIGHTS_CONNECTION_STRING = coalesce(
        var.applicationinsights_connection_string,
        azurerm_application_insights.reward_router.connection_string,
      )
    },
    local.affiliate_webhook_app_settings,
    var.microsoft_tenant_id == null ? {} : { MICROSOFT_TENANT_ID = var.microsoft_tenant_id },
    var.applicationinsights_connection_string == null ? {} : {
      APPLICATIONINSIGHTS_CONNECTION_STRING = var.applicationinsights_connection_string
    },
    local.outbox_dispatch_configured ? {
      OUTBOX_DISPATCH_URL        = trimspace(var.outbox_dispatch_url == null ? "" : var.outbox_dispatch_url)
      OUTBOX_DISPATCH_SECRET     = var.outbox_dispatch_secret == null ? "" : var.outbox_dispatch_secret
      OUTBOX_DISPATCH_TIMEOUT_MS = trimspace(var.outbox_dispatch_timeout_ms == null ? "" : var.outbox_dispatch_timeout_ms)
    } : {},
  )
}

resource "azurerm_resource_group" "reward_router" {
  name     = var.resource_group_name
  location = var.location
  tags     = var.tags
}

resource "azurerm_mssql_server" "reward_router" {
  name                          = var.sql_server_name
  resource_group_name           = azurerm_resource_group.reward_router.name
  location                      = azurerm_resource_group.reward_router.location
  version                       = "12.0"
  administrator_login           = var.sql_admin_login
  administrator_login_password  = var.sql_admin_password
  minimum_tls_version           = "1.2"
  public_network_access_enabled = true
  tags                          = var.tags
}

resource "azurerm_mssql_database" "reward_router" {
  name                        = var.sql_database_name
  server_id                   = azurerm_mssql_server.reward_router.id
  sku_name                    = var.sql_sku_name
  auto_pause_delay_in_minutes = var.sql_auto_pause_delay_in_minutes
  min_capacity                = var.sql_min_capacity
  max_size_gb                 = var.sql_max_size_gb
  storage_account_type        = var.sql_storage_account_type
  zone_redundant              = false
  tags                        = var.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_mssql_firewall_rule" "azure_services" {
  name             = "AllowAzureServices"
  server_id        = azurerm_mssql_server.reward_router.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}

resource "azurerm_mssql_firewall_rule" "additional" {
  for_each         = var.additional_sql_firewall_rules
  name             = each.key
  server_id        = azurerm_mssql_server.reward_router.id
  start_ip_address = each.value.start_ip_address
  end_ip_address   = each.value.end_ip_address
}

resource "azurerm_log_analytics_workspace" "reward_router" {
  name                = var.log_analytics_workspace_name
  resource_group_name = azurerm_resource_group.reward_router.name
  location            = azurerm_resource_group.reward_router.location
  sku                 = var.log_analytics_sku
  retention_in_days   = var.log_analytics_retention_in_days
  tags                = var.tags
}

resource "azurerm_application_insights" "reward_router" {
  name                = var.application_insights_name
  resource_group_name = azurerm_resource_group.reward_router.name
  location            = azurerm_resource_group.reward_router.location
  application_type    = "web"
  workspace_id        = azurerm_log_analytics_workspace.reward_router.id
  retention_in_days   = var.log_analytics_retention_in_days
  tags                = var.tags
}

resource "azurerm_static_web_app" "reward_router" {
  name                = var.static_web_app_name
  resource_group_name = azurerm_resource_group.reward_router.name
  location            = azurerm_resource_group.reward_router.location
  sku_tier            = "Free"
  sku_size            = "Free"
  tags                = var.tags
  app_settings        = local.app_settings

  lifecycle {
    precondition {
      condition     = local.outbox_dispatch_empty || local.outbox_dispatch_configured
      error_message = "OUTBOX_DISPATCH_URL, OUTBOX_DISPATCH_SECRET, and OUTBOX_DISPATCH_TIMEOUT_MS must be supplied together."
    }
  }
}
