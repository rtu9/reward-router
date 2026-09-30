import { requirePrincipal } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const principal = await requirePrincipal();
  return (
    <main>
      <p className="text-sm font-medium uppercase tracking-wide text-primary">Account</p>
      <h1 className="mt-2 text-4xl font-bold">Dashboard</h1>
      <p className="mt-3 text-base-content/70">Signed in as {principal.email}</p>
      <div className="alert mt-8">
        Reward totals are shown only from durable affiliate and settlement records. This page intentionally does not
        synthesize balances when no financial projection has been persisted.
      </div>
    </main>
  );
}
