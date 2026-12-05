"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

type GoogleAccountLinkProps = {
  enabled: boolean;
};

export default function GoogleAccountLink({ enabled }: GoogleAccountLinkProps) {
  const [pending, setPending] = useState(false);
  const [linked, setLinked] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void authClient
      .listAccounts()
      .then((result) => {
        if (cancelled) return;
        const accounts = Array.isArray(result.data) ? result.data : [];
        setLinked(accounts.some((account) => account.providerId === "google"));
      })
      .catch(() => {
        if (!cancelled) setLinked(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  if (!enabled) return null;

  async function linkGoogle() {
    if (pending) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL: "/dashboard",
        errorCallbackURL: "/auth/error",
      });
      if (result.error) {
        setError(result.error.message ?? "Unable to start Google linking.");
      } else {
        setMessage("Continue in the Google window to finish linking this account.");
      }
    } catch {
      setError("Unable to connect to Google right now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="nc-card space-y-3 border-purple-500/20 bg-black/20 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">Google sign-in</h3>
          <p className="mt-1 text-sm text-zinc-400">
            Link the Google account that uses this same verified email. Explicit linking from your
            signed-in session is required when the password account is not email-verified yet.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs ${
            linked ? "bg-lime-400/10 text-lime-300" : "bg-purple-500/10 text-purple-300"
          }`}
        >
          {linked ? "Connected" : "Not connected"}
        </span>
      </div>
      {!linked ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => void linkGoogle()}
          className="nc-btn nc-btn-primary px-4 py-3 text-sm font-semibold disabled:opacity-50"
        >
          {pending ? "Opening Google…" : "Connect Google"}
        </button>
      ) : (
        <p className="text-sm text-lime-300">You can sign in with Google or email and password.</p>
      )}
      {message ? <p role="status" className="text-sm text-zinc-300">{message}</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      ) : null}
    </section>
  );
}
