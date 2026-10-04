# Infrastructure

`terraform/` is the canonical deployment definition for Azure and the `terraform/floci/` module is the optional local ARM compatibility check. The old Bicep definitions were removed so production does not have two competing infrastructure sources of truth.

Before applying, read the module README and the repository configuration contract. Existing Azure resources must be imported into Terraform state before apply.
