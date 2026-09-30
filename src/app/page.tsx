import Link from "next/link";

export default function HomePage() {
  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-base-100 p-8 shadow-sm md:p-14">
        <div className="max-w-3xl">
          <div className="badge badge-outline mb-5">100% affiliate reward while sustainable</div>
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
