export default function ForbiddenPage() {
  return (
    <main className="mx-auto max-w-xl py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-error">Access denied</p>
      <h1 className="mt-2 text-4xl font-bold">You do not have permission to open this page.</h1>
      <p className="mt-4 text-base-content/70">
        Sign in with an account that has the required role, or return to the store catalog.
      </p>
      <a className="btn btn-primary mt-8" href="/stores">
        Browse stores
      </a>
    </main>
  );
}
