import Link from "next/link";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { formatInrBigInt } from "@/lib/money";
import { createStoreRepository } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function StoresPage() {
  try {
    const stores = await createStoreRepository().listEnabledStores();
    return (
      <div>
        <h1 className="text-4xl font-bold">Stores</h1>
        <p className="mt-2 text-base-content/70">
          Only merchants with verified incentive permission and exact attribution support are enabled.
        </p>
        {stores.length === 0 ? (
          <div className="alert mt-8">No production merchants are configured yet.</div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stores.map((store) => (
              <article className="card bg-base-100 shadow-sm" key={store.id}>
                <div className="card-body">
                  <h2 className="card-title">{store.name}</h2>
                  <div className="badge badge-primary badge-outline">
                    Up to {formatInrBigInt(BigInt(store.maxCashbackPaise))} cashback
                  </div>
                  <p className="text-sm text-base-content/70">
                    The cap is configured for this platform. Your final reward uses the exact commission reported and
                    settled for your tracked order, up to this amount.
                  </p>
                  <div className="card-actions mt-3 justify-end">
                    <Link
                      className="btn btn-primary"
                      href={`/api/go/${encodeURIComponent(store.slug)}`}
                      prefetch={false}
                    >
                      Shop with tracking
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  } catch (error) {
    const message = sanitizeErrorMessage(error, "STORE_CATALOG_UNAVAILABLE");
    return (
      <div>
        <h1 className="text-4xl font-bold">Stores</h1>
        <div className="alert alert-error mt-8" role="alert">
          Store catalog unavailable: {message}
        </div>
      </div>
    );
  }
}
