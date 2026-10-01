import { getAccountSnapshot } from "@/lib/account-service";
import { requirePrincipal } from "@/lib/auth";
import { formatInrBigInt } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const principal = await requirePrincipal();
  const { balance } = await getAccountSnapshot(principal);
  return (
    <main>
      <p className="text-sm font-medium uppercase tracking-wide text-primary">Account</p>
      <h1 className="mt-2 text-4xl font-bold">Dashboard</h1>
      <p className="mt-3 text-base-content/70">Signed in as {principal.email}</p>
      <div className="stats stats-vertical mt-8 w-full shadow lg:stats-horizontal">
        <div className="stat">
          <div className="stat-title">Lifetime earned</div>
          <div className="stat-value text-primary">{formatInrBigInt(balance.lifetimePaise)}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Redeemable now</div>
          <div className="stat-value">{formatInrBigInt(balance.redeemablePaise)}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Pending</div>
          <div className="stat-value">{formatInrBigInt(balance.pendingPaise)}</div>
        </div>
      </div>
      {balance.debtPaise > 0n ? (
        <div className="alert alert-warning mt-6">
          Reversal balance: {formatInrBigInt(balance.debtPaise)}. New confirmed rewards offset this amount first.
        </div>
      ) : null}
    </main>
  );
}
