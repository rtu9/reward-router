output "resource_group_id" {
  value = azurerm_resource_group.reward_router.id
}

output "sql_server_id" {
  value = var.enable_sql ? azurerm_mssql_server.reward_router[0].id : null
}

output "sql_database_id" {
  value = var.enable_sql ? azurerm_mssql_database.reward_router[0].id : null
}
