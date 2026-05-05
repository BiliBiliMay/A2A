"use client";

import { signIn } from "next-auth/react";
import { LogIn } from "lucide-react";

export function SignInButtons({
  microsoftConfigured,
  demoMode,
  compact = false,
}: {
  microsoftConfigured: boolean;
  demoMode: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-wrap gap-3 ${compact ? "justify-end" : ""}`}>
      {microsoftConfigured ? (
        <button
          type="button"
          onClick={() => signIn("azure-ad", { callbackUrl: "/dashboard" })}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 text-sm font-semibold text-white transition hover:bg-stone-800"
        >
          <LogIn size={17} aria-hidden />
          Sign in with Microsoft
        </button>
      ) : null}
      {demoMode ? (
        <button
          type="button"
          onClick={() =>
            signIn("demo", {
              email: "hunter@example.com",
              callbackUrl: "/dashboard",
            })
          }
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-950 transition hover:border-stone-500"
        >
          <LogIn size={17} aria-hidden />
          Try demo mode
        </button>
      ) : null}
    </div>
  );
}
