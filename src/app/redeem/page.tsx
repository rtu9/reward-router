import { RedeemPanel } from "@/components/redeem-panel";
import { ensurePrincipalAccount } from "@/lib/account-service";
import { requirePrincipal } from "@/lib/auth";
import { listUserRedemptions } from "@/lib/gift-card-service";
import { listAvailableGiftCardInventory } from "@/lib/inventory-service";
import { formatInrBigInt } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function RedeemPage() {
  const principal = await requirePrincipal();
  const { balance } = await ensurePrincipalAccount(principal);
  const inventory = await listAvailableGiftCardInventory();
  const redemptions = await listUserRedemptions(principal);
  return (
    <main>
      <p className="text-sm font-medium uppercase tracking-wide text-primary">Rewards</p>
      <h1 className="mt-2 text-4xl font-bold">Redeem</h1>
      <div className="stat mt-8 rounded-box bg-base-200">
        <div className="stat-title">Redeemable balance</div>
        <div className="stat-value text-primary">{formatInrBigInt(balance.redeemablePaise)}</div>
      </div>
      <RedeemPanel
        inventory={inventory.map((item) => ({
          issuer: item.issuer,
          denominationPaise: item.denominationPaise.toString(),
          availableCount: item.available,
        }))}
        redemptions={redemptions.map((item) => ({
          id: item.id,
          amountPaise: item.amountPaise.toString(),
          status: item.status,
          requestedAt: item.requestedAt.toISOString(),
        }))}
      />
    </main>
  );
}
