# Floci ARM/Terraform compatibility

Floci-az exposes an Azure-compatible ARM control plane and supports Terraform compatibility tests. This small module is intentionally separate from the production Azure module:

- it creates a control-plane resource group in Floci;
- it can attempt Azure SQL management resources when the selected Floci image and services expose them;
- it does not claim to provision Azure Static Web Apps, because Static Web Apps is not part of the documented Floci service surface;
- the checked-in Compose parity stack still runs the production-built app against a SQL Server 2022 data-plane container, with Floci running alongside it.

Supply all identifiers and the Floci metadata endpoint from the local operator environment. No tenant, client, subscription, endpoint, or secret is embedded here.

Example shape:

```sh
docker run --rm \
  --user "$(id -u):$(id -g)" \
  --volume "$PWD:/workspace" \
  --workdir /workspace \
  --env HOME=/tmp \
  hashicorp/terraform:1.8.5 init
docker run --rm \
  --user "$(id -u):$(id -g)" \
  --volume "$PWD:/workspace" \
  --workdir /workspace \
  --env HOME=/tmp \
  hashicorp/terraform:1.8.5 plan \
  -var='metadata_host=...' \
  -var='subscription_id=...' \
  -var='tenant_id=...' \
  -var='client_id=...' \
  -var='client_secret=...' \
  -var='resource_group_name=...' \
  -var='location=...' \
  -out=/workspace/floci.tfplan
docker run --rm \
  --user "$(id -u):$(id -g)" \
  --volume "$PWD:/workspace" \
  --workdir /workspace \
  --env HOME=/tmp \
  hashicorp/terraform:1.8.5 apply /workspace/floci.tfplan
```

Use `enable_sql=true` only after a local Floci compatibility plan confirms that the SQL management service is enabled. The application’s normal local/CI path remains `docker compose up --build --wait`, which is the parity-tested path.
