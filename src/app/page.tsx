import Link from "next/link";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { formatInrBigInt } from "@/lib/money";
import { createStoreRepository } from "@/lib/repository";
import type { EnabledStoreRecord } from "@/lib/repository/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let stores: EnabledStoreRecord[] = [];
  let catalogError: string | null = null;
  try {
    stores = await createStoreRepository().listEnabledStores();
  } catch (error) {
    catalogError = sanitizeErrorMessage(error, "STORE_CATALOG_UNAVAILABLE");
    stores = [];
  }
  const highestCap = stores.reduce<bigint | null>((highest, store) => {
    const cap = BigInt(store.maxCashbackPaise);
    return highest === null || cap > highest ? cap : highest;
  }, null);

  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-base-100 p-8 shadow-sm md:p-14">
        <div className="max-w-3xl">
          <div className="badge badge-outline mb-5">Transparent affiliate rewards</div>
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
            The affiliate commission received for your order, returned transparently.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-base-content/70">
            Activate a tracked store link, shop normally, see the reward pending when the affiliate source reports it,
            and redeem it after the exact commission is settled.
          </p>
          <div className="mt-8 flex gap-3">
            <Link href="/stores" className="btn btn-primary">
              Browse stores
            </Link>
            <Link href="/how-it-works" className="btn btn-ghost">
              How it works
            </Link>
          </div>
        </div>
      </section>
      {catalogError ? (
        <div className="alert alert-error" role="alert">
          Current platform limits are unavailable: {catalogError}
        </div>
      ) : stores.length > 0 && highestCap !== null ? (
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-primary p-6 text-primary-content shadow-sm">
            <p className="text-sm font-medium uppercase tracking-wide opacity-80">Current platform limit</p>
            <p className="mt-2 text-3xl font-bold">Up to {formatInrBigInt(highestCap)}</p>
            <p className="mt-2 text-sm opacity-80">The live cap is read from the configured store offers.</p>
          </div>
          <div className="rounded-2xl bg-base-100 p-6 shadow-sm">
            <p className="text-sm font-medium uppercase tracking-wide text-primary">Eligible platforms</p>
            <p className="mt-2 text-3xl font-bold">{stores.length}</p>
            <p className="mt-2 text-sm text-base-content/70">
              Each platform is enabled only after its terms are verified.
            </p>
          </div>
        </section>
      ) : (
        <div className="alert">Platform offers will appear here after verified affiliate configuration.</div>
      )}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Exact tracking</h2>
            <p>Every affiliate event must resolve to one click, conversion and merchant order.</p>
          </div>
        </div>
        <div className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">No hidden rate logic</h2>
            <p>
              The platform share is configurable; the user sees the reward derived from the actual affiliate commission.
            </p>
          </div>
        </div>
        <div className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">Settlement-backed</h2>
            <p>Approval alone does not become redeemable. Settlement does.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
