import { ensurePrincipalAccount } from "@/lib/account-service";
import { requirePrincipal } from "@/lib/auth";
import { listAvailableGiftCardInventory } from "@/lib/inventory-service";
import { formatInrBigInt } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function RedeemPage() {
  const principal = await requirePrincipal();
  const { balance } = await ensurePrincipalAccount(principal);
  const inventory = await listAvailableGiftCardInventory();
  return (
    <main>
      <p className="text-sm font-medium uppercase tracking-wide text-primary">Rewards</p>
      <h1 className="mt-2 text-4xl font-bold">Redeem</h1>
      <div className="stat mt-8 rounded-box bg-base-200">
        <div className="stat-title">Redeemable balance</div>
        <div className="stat-value text-primary">{formatInrBigInt(balance.redeemablePaise)}</div>
      </div>
      {inventory.length === 0 ? (
        <div className="alert mt-6">No issuer-backed gift-card inventory is currently available.</div>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Issuer</th>
                <th>Denomination</th>
                <th>Available</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => (
                <tr key={`${item.issuer}:${item.denominationPaise}`}>
                  <td>{item.issuer}</td>
                  <td>{formatInrBigInt(item.denominationPaise)}</td>
                  <td>{item.available}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
