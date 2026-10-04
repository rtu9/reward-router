variable "metadata_host" {
  type        = string
  description = "Floci ARM metadata endpoint, supplied by the local Compose environment."
}

variable "subscription_id" {
  type        = string
  description = "Operator-supplied local ARM subscription identifier."
}

variable "tenant_id" {
  type        = string
  description = "Operator-supplied local ARM tenant identifier."
}

variable "client_id" {
  type        = string
  description = "Operator-supplied local ARM client identifier."
}

variable "client_secret" {
  type        = string
  sensitive   = true
  description = "Operator-supplied local ARM client secret."
}

variable "resource_group_name" {
  type        = string
  description = "Floci resource group used for Terraform compatibility checks."
}

variable "location" {
  type        = string
  description = "Azure-compatible location accepted by the Floci control plane."
}

variable "tags" {
  type    = map(string)
  default = {}
}

variable "enable_sql" {
  type        = bool
  default     = false
  description = "Attempt Floci SQL management resources only when the selected Floci services expose them."
}

variable "sql_server_name" {
  type    = string
  default = null
}

variable "sql_database_name" {
  type    = string
  default = null
}

variable "sql_admin_login" {
  type    = string
  default = null
}

variable "sql_admin_password" {
  type      = string
  sensitive = true
  default   = null
}
