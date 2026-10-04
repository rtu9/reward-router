output "sql_server_fqdn" {
  value       = azurerm_mssql_server.reward_router.fully_qualified_domain_name
  description = "Azure SQL server FQDN."
}

output "sql_database_name" {
  value       = azurerm_mssql_database.reward_router.name
  description = "Azure SQL database name."
}

output "static_web_app_default_hostname" {
  value       = azurerm_static_web_app.reward_router.default_host_name
  description = "Static Web Apps default hostname."
}

output "static_web_app_api_key" {
  value       = azurerm_static_web_app.reward_router.api_key
  sensitive   = true
  description = "Deployment token for the Static Web Apps upload action."
}
