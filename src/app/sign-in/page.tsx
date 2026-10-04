import { SignInButton } from "@/components/sign-in-button";

function safeCallbackURL(value: string | string[] | undefined) {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate?.startsWith("/") && !candidate.startsWith("//")) return candidate;
  return "/dashboard";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string | string[] }>;
}) {
  const params = await searchParams;
  const callbackURL = safeCallbackURL(params.callbackURL);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-medium uppercase tracking-wide text-primary">Account access</p>
      <h1 className="mt-2 text-4xl font-bold">Sign in to RewardRouter</h1>
      <p className="mt-4 max-w-md text-base-content/70">
        Use your Microsoft account to view your account, orders, and reward balance.
      </p>
      <div className="mt-8">
        <SignInButton callbackURL={callbackURL} />
      </div>
    </main>
  );
}
