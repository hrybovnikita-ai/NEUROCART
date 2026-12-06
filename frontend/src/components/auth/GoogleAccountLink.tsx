"use client";

import { useEffect, useState } from "react";
import { GoogleMark } from "@/components/auth/AuthChrome";
import { authClient } from "@/lib/auth-client";
import { authOAuthError } from "@/lib/auth-errors";

type GoogleAccountLinkProps = {
  enabled: boolean;
  email?: string | null;
  emailVerified?: boolean;
};

export default function GoogleAccountLink({
  enabled,
  email,
  emailVerified = false,
}: GoogleAccountLinkProps) {
  const [pending, setPending] = useState(false);
  const [linked, setLinked] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function refreshLinked() {
    const result = await authClient.listAccounts();
    const accounts = Array.isArray(result.data) ? result.data : [];
    setLinked(accounts.some((account) => account.providerId === "google"));
  }

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const result = await authClient.listAccounts();
          if (cancelled) return;
          const accounts = Array.isArray(result.data) ? result.data : [];
          setLinked(accounts.some((account) => account.providerId === "google"));
        } catch {
          if (!cancelled) setLinked(false);
        }
      })();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("googleLinked") !== "1") return;
    const timer = window.setTimeout(() => {
      setMessage("Google is connected. You can sign in with Google or email and password.");
      void refreshLinked().catch(() => undefined);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  if (!enabled) {
    return (
      <section className="nc-card space-y-3 border-white/10 bg-black/20 p-5" style={{ borderRadius: 15 }}>
        <h3 className="text-base font-semibold text-white">Google sign-in</h3>
        <p className="text-sm text-zinc-400">
          Set <span className="text-zinc-300">GOOGLE_CLIENT_ID</span> and{" "}
          <span className="text-zinc-300">GOOGLE_CLIENT_SECRET</span>, then register{" "}
          <span className="text-zinc-300">/api/auth/callback/google</span> in Google Cloud Console.
        </p>
      </section>
    );
  }

  async function linkGoogle() {
    if (pending) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL: "/dashboard?page=Settings&section=security&googleLinked=1",
        errorCallbackURL: "/auth/error",
        ...(email ? { loginHint: email } : {}),
      });
      if (result.error) {
        const code = result.error.code ?? "";
        setError(
          /link|email|account/i.test(code) || /link|email|account/i.test(result.error.message ?? "")
            ? authOAuthError(code || "unable_to_link_account").message
            : result.error.message ?? "Unable to start Google linking.",
        );
        return;
      }
      setMessage("Continue in the Google window. Use the same email as this NEUROCART account.");
    } catch {
      setError("Unable to connect to Google right now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="nc-card space-y-3 border-purple-500/20 bg-black/20 p-5" style={{ borderRadius: 15 }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">Connect Google</h3>
          <p className="mt-1 text-sm text-zinc-400">
            Explicitly link Google from this signed-in session. Google must confirm the same email
            ({email ?? "your account email"}). Unverified password accounts are never auto-claimed by a
            cold Google sign-in — that blocks account takeover.
          </p>
        </div>
        <span
          className={`rounded-[25px] px-3 py-1 text-xs ${
            linked ? "bg-lime-400/10 text-lime-300" : "bg-purple-500/10 text-purple-300"
          }`}
        >
          {linked ? "Connected" : "Not connected"}
        </span>
      </div>

      <p className="text-xs text-zinc-500">
        Email verified: {emailVerified || linked ? "yes" : "no (Connect Google will verify matching Google email)"}
      </p>

      {!linked ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => void linkGoogle()}
          className="nc-btn nc-btn-primary inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold disabled:opacity-50"
          style={{ borderRadius: 25 }}
        >
          <GoogleMark />
          {pending ? "Opening Google…" : "Connect Google"}
        </button>
      ) : (
        <p className="text-sm text-lime-300">You can sign in with Google or email and password on any device.</p>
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
