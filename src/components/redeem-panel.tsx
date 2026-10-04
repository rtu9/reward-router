"use client";

import { useState } from "react";

interface RedemptionOption {
  issuer: string;
  denominationPaise: string;
  availableCount: number;
}

interface RedemptionRecord {
  id: string;
  amountPaise: string;
  status: string;
  requestedAt: string;
}

interface DeliveredCard {
  redemptionId: string;
  issuer: string;
  denominationPaise: string;
  code: string;
  pin?: string;
  deliveredAt: string;
}

interface RedeemPanelProps {
  inventory: RedemptionOption[];
  redemptions: RedemptionRecord[];
}

function formatPaise(value: string) {
  const amount = BigInt(value);
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const rupees = absolute / 100n;
  const paise = absolute % 100n;
  const formattedRupees = new Intl.NumberFormat("en-IN").format(rupees);
  return `${negative ? "-" : ""}₹${formattedRupees}.${paise.toString().padStart(2, "0")}`;
}

function readableError(error: unknown) {
  if (!(error instanceof Error)) return "The redemption could not be completed.";
  const messages: Record<string, string> = {
    INSUFFICIENT_REDEEMABLE_BALANCE: "Your redeemable balance is not large enough for this card.",
    NO_INVENTORY_AVAILABLE: "That denomination is no longer available. Refresh and choose another card.",
    REDEMPTION_IN_PROGRESS: "This redemption is already being completed. Check your redemption history.",
    REDEMPTION_NOT_FOUND: "That delivered card could not be found for this account.",
  };
  return messages[error.message] ?? "The redemption could not be completed. Please try again.";
}

export function RedeemPanel({ inventory, redemptions: initialRedemptions }: RedeemPanelProps) {
  const [redemptions, setRedemptions] = useState(initialRedemptions);
  const [selected, setSelected] = useState(
    inventory[0] ? `${inventory[0].issuer}:${inventory[0].denominationPaise}` : "",
  );
  const [delivery, setDelivery] = useState<DeliveredCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);

  async function loadDeliveredCard(redemptionId: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/redeem?redemptionId=${encodeURIComponent(redemptionId)}`, {
        cache: "no-store",
      });
      const body = (await response.json()) as DeliveredCard & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "REDEMPTION_NOT_FOUND");
      setDelivery(body);
    } catch (caught) {
      setError(readableError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function redeem() {
    const option = inventory.find((item) => `${item.issuer}:${item.denominationPaise}` === selected);
    if (!option) return;

    setBusy(true);
    setError(null);
    setDelivery(null);
    const requestKey = idempotencyKey ?? crypto.randomUUID();
    if (!idempotencyKey) setIdempotencyKey(requestKey);
    try {
      const response = await fetch("/api/redeem", {
        body: JSON.stringify({ issuer: option.issuer, denominationPaise: option.denominationPaise }),
        cache: "no-store",
        headers: {
          "content-type": "application/json",
          "idempotency-key": requestKey,
        },
        method: "POST",
      });
      const body = (await response.json()) as DeliveredCard & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "REDEMPTION_FAILED");
      setDelivery(body);
      setIdempotencyKey(null);
      setRedemptions((current) => [
        {
          id: body.redemptionId,
          amountPaise: body.denominationPaise,
          status: "delivered",
          requestedAt: body.deliveredAt,
        },
        ...current,
      ]);
    } catch (caught) {
      setError(readableError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 space-y-8">
      {inventory.length > 0 ? (
        <section className="rounded-box bg-base-200 p-6">
          <h2 className="text-xl font-semibold">Choose a card</h2>
          <p className="mt-2 text-sm text-base-content/70">
            Cards are delivered from verified, encrypted inventory. A redemption is charged only after a card is
            available and decrypted successfully.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="form-control w-full max-w-sm">
              <span className="label-text mb-2">Amazon denomination</span>
              <select
                className="select select-bordered"
                disabled={busy}
                onChange={(event) => setSelected(event.target.value)}
                value={selected}
              >
                {inventory.map((item) => (
                  <option
                    key={`${item.issuer}:${item.denominationPaise}`}
                    value={`${item.issuer}:${item.denominationPaise}`}
                  >
                    {formatPaise(item.denominationPaise)} ({item.availableCount} available)
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary" disabled={busy || !selected} onClick={redeem} type="button">
              {busy ? "Processing" : "Redeem gift card"}
            </button>
          </div>
        </section>
      ) : (
        <div className="alert">No issuer-backed gift-card inventory is currently available.</div>
      )}

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {delivery ? (
        <section className="rounded-box border border-success/40 bg-success/10 p-6" role="status">
          <p className="text-sm font-medium uppercase tracking-wide text-success">Delivered</p>
          <h2 className="mt-2 text-xl font-semibold">Your {delivery.issuer} gift card</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-base-content/70">Code</dt>
              <dd className="mt-1 break-all font-mono text-lg">{delivery.code}</dd>
            </div>
            {delivery.pin ? (
              <div>
                <dt className="text-sm text-base-content/70">PIN</dt>
                <dd className="mt-1 break-all font-mono text-lg">{delivery.pin}</dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-5 text-sm text-base-content/70">
            Keep this code private. It is shown only to your signed-in account and can be reopened from your history.
          </p>
        </section>
      ) : null}

      <section>
        <h2 className="text-xl font-semibold">Redemption history</h2>
        {redemptions.length === 0 ? (
          <p className="mt-3 text-base-content/70">No gift cards have been redeemed from this account.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {redemptions.map((redemption) => (
                  <tr key={redemption.id}>
                    <td>{formatPaise(redemption.amountPaise)}</td>
                    <td>{redemption.status}</td>
                    <td>{new Date(redemption.requestedAt).toLocaleString()}</td>
                    <td>
                      {redemption.status === "delivered" ? (
                        <button
                          className="btn btn-ghost btn-sm"
                          disabled={busy}
                          onClick={() => loadDeliveredCard(redemption.id)}
                          type="button"
                        >
                          View card
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
