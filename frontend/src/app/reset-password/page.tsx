"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import {
  AuthBrandHeader,
  AuthPanelShell,
  AuthSecureFooter,
  AuthStatusMessage,
  AuthTopBar,
} from "@/components/auth/AuthChrome";
import { authClient } from "@/lib/auth-client";
import { getPasswordStrength } from "@/lib/password-strength";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const errorParam = params.get("error");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmHint, setConfirmHint] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(
    errorParam ? "This reset link is invalid or has expired. Request a new one from Sign In." : "",
  );
  const [success, setSuccess] = useState("");
  const strength = useMemo(() => getPasswordStrength(password), [password]);

  function validateConfirm(nextConfirm: string, nextPassword = password) {
    if (!nextConfirm) {
      setConfirmHint("");
      return true;
    }
    if (nextConfirm !== nextPassword) {
      setConfirmHint("Passwords do not match.");
      return false;
    }
    setConfirmHint("");
    return true;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!token) {
      setError("This page needs a valid reset token from your reset link.");
      return;
    }
    if (!validateConfirm(confirm)) {
      setError("Passwords do not match.");
      return;
    }
    setPending(true);
    setError("");
    setSuccess("");
    try {
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (result.error) {
        setError(result.error.message ?? "Unable to reset this password. Request a new link.");
        return;
      }
      setSuccess("Password updated. Opening sign in…");
      window.setTimeout(() => router.replace("/sign-in"), 800);
    } catch {
      setError("Unable to reset this password. Try again.");
    } finally {
      setPending(false);
    }
  }

  const visibilityToggle = (visible: boolean, onToggle: () => void, label: string) => (
    <motion.button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={visible}
      whileTap={{ scale: 0.94 }}
      className="nc-btn nc-control flex h-9 w-9 items-center justify-center border-0 bg-white/5 text-zinc-400 hover:text-white"
    >
      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
    </motion.button>
  );

  return (
    <AuthPanelShell>
      <AuthTopBar showClose={false} />

      <AuthBrandHeader />

      <h1 className="mt-6 text-center text-2xl font-bold tracking-tight text-white">Set a new password</h1>
      <p className="mt-2 text-center text-sm text-zinc-400">Choose a strong password with at least 8 characters.</p>

      <form onSubmit={submit} className="mt-6 space-y-4" aria-busy={pending}>
        <label className="grid gap-2 text-sm font-medium text-zinc-300" htmlFor="reset-password">
          New password
          <span className="nc-auth-field relative flex items-center">
            <Lock size={18} className="pointer-events-none absolute left-3.5 text-zinc-500" aria-hidden />
            <input
              id="reset-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={password}
              placeholder="Enter your new password"
              onChange={(event) => {
                setPassword(event.target.value);
                if (confirm) validateConfirm(confirm, event.target.value);
              }}
              className="nc-auth-input w-full py-3 pl-11 pr-12 text-sm text-white outline-none placeholder:text-zinc-600"
            />
            <span className="absolute right-2">{visibilityToggle(showPassword, () => setShowPassword((v) => !v), showPassword ? "Hide password" : "Show password")}</span>
          </span>
        </label>

        <div className="space-y-1.5" aria-live="polite">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-500">Password strength</span>
            <span className={strength.textClass}>{strength.label}</span>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((segment) => (
              <span
                key={segment}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                  strength.score >= segment ? strength.barClass : "bg-zinc-800"
                }`}
              />
            ))}
          </div>
        </div>

        <label className="grid gap-2 text-sm font-medium text-zinc-300" htmlFor="reset-confirm">
          Confirm password
          <span
            className={`nc-auth-field relative flex items-center ${confirmHint ? "border-red-500/45" : ""}`}
          >
            <Lock size={18} className="pointer-events-none absolute left-3.5 text-zinc-500" aria-hidden />
            <input
              id="reset-confirm"
              type={showConfirm ? "text" : "password"}
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={confirm}
              placeholder="Re-enter your password"
              onChange={(event) => {
                setConfirm(event.target.value);
                validateConfirm(event.target.value);
              }}
              onBlur={() => validateConfirm(confirm)}
              className="nc-auth-input w-full py-3 pl-11 pr-12 text-sm text-white outline-none placeholder:text-zinc-600"
            />
            <span className="absolute right-2">{visibilityToggle(showConfirm, () => setShowConfirm((v) => !v), showConfirm ? "Hide confirm password" : "Show confirm password")}</span>
          </span>
        </label>
        {confirmHint ? (
          <p className="text-xs text-red-300/90" role="status">
            {confirmHint}
          </p>
        ) : null}

        <AnimatePresence mode="wait" initial={false}>
          {success ? <AuthStatusMessage tone="success">{success}</AuthStatusMessage> : null}
          {error ? <AuthStatusMessage tone="error">{error}</AuthStatusMessage> : null}
        </AnimatePresence>

        <motion.button
          type="submit"
          disabled={pending || !token}
          whileHover={pending ? undefined : { scale: 1.015 }}
          whileTap={pending ? undefined : { scale: 0.985 }}
          className="nc-btn nc-btn-auth-primary flex w-full items-center justify-center gap-2 py-3.5 text-sm font-semibold text-white disabled:opacity-55"
        >
          {pending ? (
            <>
              <Loader2 size={18} className="animate-spin" aria-hidden />
              Saving…
            </>
          ) : (
            <>
              Update password
              <ArrowRight size={18} aria-hidden />
            </>
          )}
        </motion.button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-400">
        <Link href="/sign-in" prefetch={false} className="font-semibold text-lime-400 hover:text-lime-300">
          Back to Sign In
        </Link>
      </p>

      <AuthSecureFooter />
    </AuthPanelShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="nc-auth-page relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -left-[10%] top-[8%] h-[min(70vw,520px)] w-[min(70vw,520px)] rounded-full bg-purple-600/25 blur-[120px]" />
        <div className="absolute -right-[5%] bottom-[5%] h-[min(65vw,480px)] w-[min(65vw,480px)] rounded-full bg-lime-500/18 blur-[110px]" />
      </div>
      <div className="relative z-10 mx-auto flex min-h-screen w-full items-center justify-center px-4 py-10 sm:px-6">
        <Suspense fallback={<p className="text-lime-400">Loading reset form…</p>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </main>
  );
}