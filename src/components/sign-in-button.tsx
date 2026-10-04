"use client";

import { createAuthClient } from "better-auth/react";
import { useState } from "react";

const authClient = createAuthClient();

export function SignInButton({ callbackURL }: { callbackURL: string }) {
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setError(null);
    const result = await authClient.signIn.social({ provider: "microsoft", callbackURL });
    if (result.error) setError("Microsoft sign-in could not be started. Please try again.");
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button className="btn btn-primary" type="button" onClick={signIn}>
        Continue with Microsoft
      </button>
      {error ? (
        <p className="text-sm text-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
