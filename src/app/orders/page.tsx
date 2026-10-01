import { getAccountSnapshot } from "@/lib/account-service";
import { requirePrincipal } from "@/lib/auth";
import { formatInrBigInt } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const principal = await requirePrincipal();
  const { orders } = await getAccountSnapshot(principal);
  return (
    <main>
      <p className="text-sm font-medium uppercase tracking-wide text-primary">Account</p>
      <h1 className="mt-2 text-4xl font-bold">Orders & rewards</h1>
      {orders.length === 0 ? (
        <div className="alert mt-8">No affiliate conversion has been attributed to your account yet.</div>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Store</th>
                <th>Order</th>
                <th>Status</th>
                <th>Pending</th>
                <th>Redeemable</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const pending = order.components.reduce((sum, item) => sum + item.pendingRewardPaise, 0n);
                const redeemable = order.components.reduce((sum, item) => sum + item.redeemableRewardPaise, 0n);
                return (
                  <tr key={order.id}>
                    <td>{order.store.name}</td>
                    <td className="font-mono text-xs">{order.externalOrderId}</td>
                    <td>{order.status}</td>
                    <td>{formatInrBigInt(pending)}</td>
                    <td>{formatInrBigInt(redeemable)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
