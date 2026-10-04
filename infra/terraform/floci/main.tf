resource "azurerm_resource_group" "reward_router" {
  name     = var.resource_group_name
  location = var.location
  tags     = var.tags
}

resource "azurerm_mssql_server" "reward_router" {
  count                         = var.enable_sql ? 1 : 0
  name                          = var.sql_server_name
  resource_group_name           = azurerm_resource_group.reward_router.name
  location                      = azurerm_resource_group.reward_router.location
  version                       = "12.0"
  administrator_login           = var.sql_admin_login
  administrator_login_password  = var.sql_admin_password
  minimum_tls_version           = "1.2"
  public_network_access_enabled = true

  lifecycle {
    precondition {
      condition     = var.sql_server_name != null && var.sql_admin_login != null && var.sql_admin_password != null
      error_message = "SQL variables are required when enable_sql is true."
    }
  }
}

resource "azurerm_mssql_database" "reward_router" {
  count     = var.enable_sql ? 1 : 0
  name      = var.sql_database_name
  server_id = azurerm_mssql_server.reward_router[0].id
  sku_name  = "GP_S_Gen5_2"

  lifecycle {
    precondition {
      condition     = var.sql_database_name != null
      error_message = "sql_database_name is required when enable_sql is true."
    }
  }
}
