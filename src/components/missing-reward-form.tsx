"use client";

import { useState } from "react";

interface ClaimStore {
  slug: string;
  name: string;
}

export function MissingRewardForm({ stores }: { stores: ClaimStore[] }) {
  const [storeSlug, setStoreSlug] = useState(stores[0]?.slug ?? "");
  const [externalOrderId, setExternalOrderId] = useState("");
  const [purchasedAt, setPurchasedAt] = useState("");
  const [orderAmountPaise, setOrderAmountPaise] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/missing-reward", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ storeSlug, externalOrderId, purchasedAt, orderAmountPaise }),
      });
      const body = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) throw new Error(body.error ?? "MISSING_REWARD_CLAIM_FAILED");
      setMessage(body.message ?? "Your claim was recorded for provider review. No reward was credited.");
      setExternalOrderId("");
      setPurchasedAt("");
      setOrderAmountPaise("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "MISSING_REWARD_CLAIM_FAILED");
    } finally {
      setBusy(false);
    }
  }

  if (stores.length === 0) return null;

  return (
    <section className="mt-10 rounded-box bg-base-200 p-6">
      <h2 className="text-xl font-semibold">Missing reward?</h2>
      <p className="mt-2 max-w-2xl text-sm text-base-content/70">
        Submit the order details before contacting support. This creates an unresolved evidence case only; a reward is
        added only after the affiliate provider reports a verifiable commission.
      </p>
      <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={submit}>
        <label className="form-control">
          <span className="label-text">Store</span>
          <select
            className="select select-bordered"
            onChange={(event) => setStoreSlug(event.target.value)}
            value={storeSlug}
          >
            {stores.map((store) => (
              <option key={store.slug} value={store.slug}>
                {store.name}
              </option>
            ))}
          </select>
        </label>
        <label className="form-control">
          <span className="label-text">Order ID</span>
          <input
            className="input input-bordered"
            onChange={(event) => setExternalOrderId(event.target.value)}
            required
            value={externalOrderId}
          />
        </label>
        <label className="form-control">
          <span className="label-text">Purchase date</span>
          <input
            className="input input-bordered"
            onChange={(event) => setPurchasedAt(event.target.value ? `${event.target.value}T00:00:00.000Z` : "")}
            required
            type="date"
            value={purchasedAt ? purchasedAt.slice(0, 10) : ""}
          />
        </label>
        <label className="form-control">
          <span className="label-text">Order amount (paise)</span>
          <input
            className="input input-bordered"
            inputMode="numeric"
            onChange={(event) => setOrderAmountPaise(event.target.value)}
            required
            value={orderAmountPaise}
          />
        </label>
        <div className="md:col-span-2">
          <button className="btn btn-primary" disabled={busy} type="submit">
            {busy ? "Submitting" : "Submit missing reward claim"}
          </button>
        </div>
      </form>
      {message ? (
        <p className="mt-4 text-sm text-success" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 text-sm text-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
