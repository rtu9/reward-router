# Terraform deployment

This directory is the canonical Azure deployment definition. It provisions the resource group, Azure SQL server/database/firewall rules, Log Analytics, Application Insights, and Azure Static Web App. Static Web App application settings are generated from operator-provided Terraform variables so BetterAuth, affiliate HMAC secrets, and gift-card encryption keys are never committed to the repository.

Terraform state contains infrastructure secrets because Azure resources expose sensitive settings through their management API. Use an encrypted, access-controlled Azure Storage backend and never commit state files or plan files.

Terraform is run in the pinned `hashicorp/terraform:1.8.5` container in CI and for local syntax checks. The production workflow does not install Terraform on the runner. For a local Azure CLI-authenticated check, use the pinned Azure CLI container, mount the local Azure CLI profile read-only, copy it to an ephemeral writable `AZURE_CONFIG_DIR`, and run the verified Terraform binary there. The official Terraform image does not include `az`.

## First deployment

1. Copy `terraform.tfvars.example` to a private operator location. Supply real values through the secret manager or `TF_VAR_*`; do not commit the copy.
2. Authenticate the Terraform AzureRM provider with Azure CLI for a local operator run or OIDC in CI. The AzureRM provider accepts the GitHub Actions OIDC request variables when Terraform runs inside the container.
3. Initialize with the organization’s remote state configuration:

```sh
terraform_docker init \
  -backend-config="resource_group_name=$TF_STATE_RESOURCE_GROUP" \
  -backend-config="storage_account_name=$TF_STATE_STORAGE_ACCOUNT" \
  -backend-config="container_name=$TF_STATE_CONTAINER" \
  -backend-config="key=$TF_STATE_KEY"
```

4. Import the existing resource group, SQL resources, or Static Web App before the first apply if they already exist. Do not create a second production resource set to avoid an import.
5. Review the plan and apply only the reviewed plan.

```sh
terraform_docker fmt -check
terraform_docker validate
terraform_docker plan -var-file=/secure/operator/reward-router.tfvars -out=/secure/operator/reward-router.tfplan
terraform_docker apply /secure/operator/reward-router.tfplan
```

The `terraform_docker` command above is the repository's Docker wrapper: it must mount this module and the private operator directory, pass operator `TF_VAR_*` values without putting them in source control, and use `hashicorp/terraform:1.8.5`. The deployment workflow contains the complete wrapper, including the OIDC environment hand-off.

The deployment workflow uses the same module and obtains the Static Web Apps deployment token from the Terraform state output. The token is masked before the upload step.

`azurerm_mssql_server` administrator credentials and app settings are sensitive values, but Terraform cannot make them absent from state. Restrict state access and rotate them through the operator secret process.
