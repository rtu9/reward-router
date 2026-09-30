import { requirePrincipal } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const principal = await requirePrincipal("admin");
  return (
    <main>
      <p className="text-sm font-medium uppercase tracking-wide text-primary">Administration</p>
      <h1 className="mt-2 text-4xl font-bold">Operations</h1>
      <p className="mt-3 max-w-2xl text-base-content/70">
        Signed in as {principal.email}. Store activation, affiliate settlement reconciliation, and reward inventory
        operations are restricted to administrators.
      </p>
      <div className="alert mt-8">
        No merchant or reward inventory is created automatically. Configure only verified production records through
        audited administration operations.
      </div>
    </main>
  );
}
