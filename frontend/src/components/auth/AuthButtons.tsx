"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { authClient } from "@/lib/auth-client";

export default function AuthButtons() {
  const { data: session, isPending, error: sessionError } = authClient.useSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setPending(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) setError("Unable to sign out. Try again.");
      else window.location.replace("/");
    } catch {
      setError("Unable to connect. Try again.");
    } finally {
      setPending(false);
    }
  }

  if (isPending) return <span className="text-xs text-zinc-400">Loading account…</span>;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {session ? (
        <>
          <span
            className="hidden max-w-32 truncate text-sm text-lime-400 sm:block"
            title={session.user.email}
          >
            {session.user.name}
          </span>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={signOut}
            disabled={pending}
            className="nc-btn nc-btn-ghost px-3 py-2 text-xs sm:px-4 sm:text-sm disabled:opacity-50"
          >
            Sign Out
          </motion.button>
        </>
      ) : (
        <>
          <Link href="/sign-in" prefetch={false} className="nc-btn nc-btn-ghost px-3 py-2 text-xs sm:px-4 sm:text-sm">
            Sign In
          </Link>
          <Link
            href="/sign-up"
            prefetch={false}
            className="nc-btn nc-btn-primary px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm"
          >
            Sign Up
          </Link>
        </>
      )}
      {(error || sessionError) && (
        <span role="alert" className="text-xs text-red-400">
          {error || "Unable to load your session."}
        </span>
      )}
    </div>
  );
}