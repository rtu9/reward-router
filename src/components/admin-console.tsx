"use client";

import { useCallback, useEffect, useState } from "react";

interface StoreRecord {
  id: string;
  slug: string;
  name: string;
  destinationUrl: string;
  network: string;
  trackingParameter: string;
  maxCashbackPaise: string | null;
  enabled: boolean;
  incentivePermissionVerifiedAt: string;
  updatedAt: string;
}

interface InventoryRow {
  issuer: string;
  denominationPaise: string;
  status: string;
  count: number;
}

interface ReconciliationCase {
  id: string;
  userId: string | null;
  network: string;
  reason: string;
  status: string;
  externalOrderId: string | null;
  requestedAmountPaise?: string;
  occurredAt?: string;
  createdAt: string;
}

interface RelayStatus {
  pending: number;
  inFlight: number;
  delivered: number;
  deadLetter: number;
}

interface StoreForm {
  id: string;
  slug: string;
  name: string;
  destinationUrl: string;
  network: string;
  trackingParameter: string;
  maxCashbackPaise: string;
  incentivePermissionVerifiedAt: string;
  enabled: boolean;
}

const emptyStoreForm: StoreForm = {
  id: "",
  slug: "",
  name: "",
  destinationUrl: "",
  network: "",
  trackingParameter: "",
  maxCashbackPaise: "",
  incentivePermissionVerifiedAt: "",
  enabled: false,
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "ADMIN_REQUEST_FAILED");
  return body;
}

function displayError(error: unknown) {
  return error instanceof Error ? error.message : "ADMIN_REQUEST_FAILED";
}

function updateForm(setForm: React.Dispatch<React.SetStateAction<StoreForm>>, field: keyof StoreForm, value: string) {
  setForm((current) => ({ ...current, [field]: value }));
}

export function AdminConsole() {
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [cases, setCases] = useState<ReconciliationCase[]>([]);
  const [relay, setRelay] = useState<RelayStatus | null>(null);
  const [storeForm, setStoreForm] = useState<StoreForm>(emptyStoreForm);
  const [inventoryJson, setInventoryJson] = useState("");
  const [settlementJson, setSettlementJson] = useState("");
  const [settlementNetwork, setSettlementNetwork] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [storeData, inventoryData, caseData, relayData] = await Promise.all([
        requestJson<{ stores: StoreRecord[] }>("/api/admin/stores"),
        requestJson<{ inventory: InventoryRow[] }>("/api/admin/inventory"),
        requestJson<{ cases: ReconciliationCase[] }>("/api/admin/reconciliation"),
        requestJson<RelayStatus>("/api/admin/relay"),
      ]);
      setStores(storeData.stores);
      setInventory(inventoryData.inventory);
      setCases(caseData.cases);
      setRelay(relayData);
    } catch (caught) {
      setError(displayError(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function submitStore(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const payload = {
        ...storeForm,
        id: storeForm.id || undefined,
        maxCashbackPaise: storeForm.maxCashbackPaise,
        incentivePermissionVerifiedAt: new Date(storeForm.incentivePermissionVerifiedAt).toISOString(),
      };
      await requestJson("/api/admin/stores", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      setStoreForm(emptyStoreForm);
      setNotice("Store configuration saved.");
      await refresh();
    } catch (caught) {
      setError(displayError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function loadInventory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const items = JSON.parse(inventoryJson) as unknown;
      if (!Array.isArray(items) || items.length === 0) throw new Error("INVALID_ITEMS");
      const result = await requestJson<{ addedCount: number }>("/api/admin/inventory", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items }),
      });
      setInventoryJson("");
      setNotice(`${result.addedCount} inventory item(s) encrypted and added.`);
      await refresh();
    } catch (caught) {
      setError(displayError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function applySettlement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const records = JSON.parse(settlementJson) as unknown;
      if (!Array.isArray(records) || records.length === 0 || !settlementNetwork) {
        throw new Error("INVALID_SETTLEMENT_RECORDS");
      }
      const result = await requestJson<{ result: { settledCount: number; unresolvedCount: number } }>(
        "/api/admin/reconciliation",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ network: settlementNetwork, records }),
        },
      );
      setSettlementJson("");
      setNotice(`Settlement applied: ${result.result.settledCount}; unresolved: ${result.result.unresolvedCount}.`);
      await refresh();
    } catch (caught) {
      setError(displayError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function runRelay() {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await requestJson("/api/admin/relay", { method: "POST" });
      setNotice("Outbox relay run completed.");
      await refresh();
    } catch (caught) {
      setError(displayError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 space-y-8">
      {loading ? <p className="text-sm text-base-content/70">Loading operational state.</p> : null}
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <form className="card bg-base-100 shadow-sm" onSubmit={submitStore}>
          <div className="card-body gap-4">
            <div>
              <h2 className="card-title">Verified store configuration</h2>
              <p className="mt-1 text-sm text-base-content/70">
                Enter only a store approved by the affiliate network. Leave the ID empty to create a new record.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="form-control">
                <span className="label-text">Existing store ID</span>
                <input
                  className="input input-bordered"
                  onChange={(event) => updateForm(setStoreForm, "id", event.target.value)}
                  value={storeForm.id}
                />
              </label>
              <label className="form-control">
                <span className="label-text">Slug</span>
                <input
                  className="input input-bordered"
                  onChange={(event) => updateForm(setStoreForm, "slug", event.target.value)}
                  required
                  value={storeForm.slug}
                />
              </label>
              <label className="form-control">
                <span className="label-text">Display name</span>
                <input
                  className="input input-bordered"
                  onChange={(event) => updateForm(setStoreForm, "name", event.target.value)}
                  required
                  value={storeForm.name}
                />
              </label>
              <label className="form-control">
                <span className="label-text">Affiliate network</span>
                <input
                  className="input input-bordered"
                  onChange={(event) => updateForm(setStoreForm, "network", event.target.value)}
                  required
                  value={storeForm.network}
                />
              </label>
              <label className="form-control sm:col-span-2">
                <span className="label-text">HTTPS destination URL</span>
                <input
                  className="input input-bordered"
                  onChange={(event) => updateForm(setStoreForm, "destinationUrl", event.target.value)}
                  required
                  type="url"
                  value={storeForm.destinationUrl}
                />
              </label>
              <label className="form-control">
                <span className="label-text">Tracking parameter</span>
                <input
                  className="input input-bordered"
                  onChange={(event) => updateForm(setStoreForm, "trackingParameter", event.target.value)}
                  required
                  value={storeForm.trackingParameter}
                />
              </label>
              <label className="form-control">
                <span className="label-text">Maximum cashback (paise)</span>
                <input
                  className="input input-bordered"
                  inputMode="numeric"
                  onChange={(event) => updateForm(setStoreForm, "maxCashbackPaise", event.target.value)}
                  required
                  value={storeForm.maxCashbackPaise}
                />
              </label>
              <label className="form-control">
                <span className="label-text">Permission verified at</span>
                <input
                  className="input input-bordered"
                  onChange={(event) => updateForm(setStoreForm, "incentivePermissionVerifiedAt", event.target.value)}
                  required
                  type="datetime-local"
                  value={storeForm.incentivePermissionVerifiedAt}
                />
              </label>
            </div>
            <label className="label cursor-pointer justify-start gap-3">
              <input
                checked={storeForm.enabled}
                className="toggle toggle-primary"
                onChange={(event) => setStoreForm((current) => ({ ...current, enabled: event.target.checked }))}
                type="checkbox"
              />
              <span className="label-text">Enable only after destination and tracking are verified</span>
            </label>
            <button className="btn btn-primary" disabled={busy} type="submit">
              Save store
            </button>
          </div>
        </form>

        <form className="card bg-base-100 shadow-sm" onSubmit={loadInventory}>
          <div className="card-body gap-4">
            <div>
              <h2 className="card-title">Load issuer inventory</h2>
              <p className="mt-1 text-sm text-base-content/70">
                Paste a JSON array of real issuer items. Codes and PINs are encrypted on receipt and are never listed
                back here.
              </p>
            </div>
            <label className="form-control">
              <span className="label-text">Inventory JSON</span>
              <textarea
                className="textarea textarea-bordered min-h-48 font-mono text-xs"
                onChange={(event) => setInventoryJson(event.target.value)}
                required
                value={inventoryJson}
              />
            </label>
            <p className="text-xs text-base-content/60">
              Each item needs issuer, denominationPaise, and code. pin and expiresAt are optional.
            </p>
            <button className="btn btn-primary" disabled={busy} type="submit">
              Encrypt and load inventory
            </button>
          </div>
        </form>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <form className="card bg-base-100 shadow-sm" onSubmit={applySettlement}>
          <div className="card-body gap-4">
            <div>
              <h2 className="card-title">Apply provider settlement</h2>
              <p className="mt-1 text-sm text-base-content/70">
                Paste signed-provider settlement records only. Unmatched records remain unresolved and create no credit.
              </p>
            </div>
            <label className="form-control">
              <span className="label-text">Network</span>
              <input
                className="input input-bordered"
                onChange={(event) => setSettlementNetwork(event.target.value)}
                required
                value={settlementNetwork}
              />
            </label>
            <label className="form-control">
              <span className="label-text">Settlement JSON</span>
              <textarea
                className="textarea textarea-bordered min-h-48 font-mono text-xs"
                onChange={(event) => setSettlementJson(event.target.value)}
                required
                value={settlementJson}
              />
            </label>
            <p className="text-xs text-base-content/60">
              Each record needs settlementId, externalOrderId, amountPaise, and settledAt. externalComponentId is
              optional only when the order has one component.
            </p>
            <button className="btn btn-primary" disabled={busy} type="submit">
              Apply settlement evidence
            </button>
          </div>
        </form>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="card-title">Outbox operations</h2>
                <p className="mt-1 text-sm text-base-content/70">
                  Delivery is optional and never changes financial authority.
                </p>
              </div>
              <button className="btn btn-outline btn-sm" disabled={busy} onClick={runRelay} type="button">
                Run relay
              </button>
            </div>
            {relay ? (
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-base-content/60">Pending</dt>
                  <dd className="font-semibold">{relay.pending}</dd>
                </div>
                <div>
                  <dt className="text-base-content/60">In flight</dt>
                  <dd className="font-semibold">{relay.inFlight}</dd>
                </div>
                <div>
                  <dt className="text-base-content/60">Delivered</dt>
                  <dd className="font-semibold">{relay.delivered}</dd>
                </div>
                <div>
                  <dt className="text-base-content/60">Dead letter</dt>
                  <dd className="font-semibold">{relay.deadLetter}</dd>
                </div>
              </dl>
            ) : null}
          </div>
        </section>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <section className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Configured stores</h2>
            {stores.length === 0 ? (
              <p className="text-sm text-base-content/70">No store records are configured.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Network</th>
                      <th>Cap</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stores.map((store) => (
                      <tr key={store.id}>
                        <td>{store.name}</td>
                        <td>{store.network}</td>
                        <td>{store.maxCashbackPaise ?? "not set"}</td>
                        <td>{store.enabled ? "enabled" : "disabled"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Inventory summary</h2>
            {inventory.length === 0 ? (
              <p className="text-sm text-base-content/70">No inventory has been loaded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>Issuer</th>
                      <th>Denomination</th>
                      <th>Status</th>
                      <th>Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.map((item) => (
                      <tr key={`${item.issuer}:${item.denominationPaise}:${item.status}`}>
                        <td>{item.issuer}</td>
                        <td>{item.denominationPaise}</td>
                        <td>{item.status}</td>
                        <td>{item.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </section>

      <section className="card bg-base-100 shadow-sm">
        <div className="card-body">
          <h2 className="card-title">Reconciliation cases</h2>
          {cases.length === 0 ? (
            <p className="text-sm text-base-content/70">No unresolved cases are currently visible.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Network</th>
                    <th>Reason</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((item) => (
                    <tr key={item.id}>
                      <td>{item.network}</td>
                      <td>{item.reason}</td>
                      <td>{item.externalOrderId ?? "not provided"}</td>
                      <td>{item.status}</td>
                      <td>{new Date(item.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
