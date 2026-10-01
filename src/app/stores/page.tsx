import Link from "next/link";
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
                  <p className="text-sm text-base-content/70">
                    Rewards use the commission actually reported and settled.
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
    const message = error instanceof Error ? error.message : "STORE_CATALOG_UNAVAILABLE";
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
