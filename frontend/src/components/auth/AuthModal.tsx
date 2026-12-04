"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BrainCircuit,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  Zap,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { getPasswordStrength } from "@/lib/password-strength";

const REMEMBER_EMAIL_KEY = "neurocart-remember-email";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden focusable="false">
      <path fill="#EA4335" d="M12 10.2v3.6h5.1c-.2 1.2-1.5 3.5-5.1 3.5-3.1 0-5.6-2.5-5.6-5.6S8.9 6.1 12 6.1c1.8 0 3 .8 3.7 1.5l2.5-2.4C16.9 3.7 14.6 2.7 12 2.7 6.9 2.7 2.7 6.9 2.7 12s4.2 9.3 9.3 9.3c5.4 0 8.9-3.8 8.9-9.1 0-.6-.1-1-.2-1.4H12z" />
    </svg>
  );
}

type AuthModalProps = {
  mode: "signin" | "signup";
  googleOAuthEnabled: boolean;
  passwordResetEnabled: boolean;
  onClose: () => void;
};

function AuthIconField({
  id,
  label,
  type = "text",
  name,
  autoComplete,
  required,
  minLength,
  maxLength,
  autoFocus,
  icon: Icon,
  trailing,
  defaultValue,
  value,
  onChange,
}: {
  id: string;
  label: string;
  type?: string;
  name: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  autoFocus?: boolean;
  icon: typeof Mail;
  trailing?: React.ReactNode;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-300">
        {label}
      </label>
      <div className="nc-auth-field group relative flex items-center">
        <Icon
          size={18}
          className="pointer-events-none absolute left-3.5 text-zinc-500 transition-colors group-focus-within:text-purple-400"
          aria-hidden
        />
        <input
          id={id}
          name={name}
          type={type}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          autoFocus={autoFocus}
          defaultValue={defaultValue}
          value={value}
          onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          className="nc-auth-input w-full py-3 pl-11 pr-11 text-sm text-white outline-none placeholder:text-zinc-600"
        />
        {trailing ? <div className="absolute right-2 flex items-center">{trailing}</div> : null}
      </div>
    </div>
  );
}

export default function AuthModal({
  mode,
  googleOAuthEnabled,
  passwordResetEnabled,
  onClose,
}: AuthModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const formId = useId();
  const signup = mode === "signup";

  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const rememberedEmail =
    !signup && typeof window !== "undefined"
      ? (() => {
          try {
            return window.localStorage.getItem(REMEMBER_EMAIL_KEY) ?? "";
          } catch {
            return "";
          }
        })()
      : "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    if (mode === "signup" || typeof window === "undefined") return true;
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return true;
    }
  });
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetPending, setResetPending] = useState(false);

  const strength = getPasswordStrength(password);
  const titleId = `${formId}-auth-title`;

  function closeDialog() {
    if (dialog.current?.open) dialog.current.close();
    onClose();
  }

  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending) return;

    setPending(true);
    setError("");
    setSuccess("");

    const data = new FormData(event.currentTarget);

    const credentials = {
      email: String(data.get("email") ?? "").trim(),
      password: String(data.get("password") ?? ""),
    };

    const name = String(data.get("name") ?? "").trim();

    if (signup && !name) {
      setError("Please enter your name.");
      setPending(false);
      return;
    }

    if (signup && credentials.password !== confirmPassword) {
      setError("Passwords do not match.");
      setPending(false);
      return;
    }

    try {
      const result = signup
        ? await authClient.signUp.email({ ...credentials, name })
        : await authClient.signIn.email(credentials);

      if (result.error) {
        setError(result.error.message ?? "Authentication failed. Please try again.");
        return;
      }

      const session = await authClient.getSession({
        query: { disableCookieCache: true },
      });

      if (session.error || !session.data?.session) {
        setError("Unable to establish session. Please try signing in again.");
        return;
      }

      if (!signup && rememberMe) {
        try {
          window.localStorage.setItem(REMEMBER_EMAIL_KEY, credentials.email);
        } catch {
          /* ignore */
        }
      } else if (!signup) {
        try {
          window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
        } catch {
          /* ignore */
        }
      }

      setSuccess(signup ? "Account created. Opening your workspace…" : "Signed in successfully. Opening your workspace…");
      window.location.replace("/dashboard");
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function requestPasswordReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordResetEnabled || resetPending) return;
    setResetPending(true);
    setError("");
    setSuccess("");
    const resetEmail = String(new FormData(event.currentTarget).get("resetEmail") ?? "").trim();
    if (!resetEmail) {
      setError("Enter your account email to receive a reset link.");
      setResetPending(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: resetEmail,
          redirectTo: `${window.location.origin}/sign-in`,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof body === "object" &&
          body !== null &&
          "message" in body &&
          typeof body.message === "string"
            ? body.message
            : "Password reset is unavailable.";
        setError(message);
        return;
      }
      setSuccess("If this email exists, check your inbox for a reset link.");
      setForgotOpen(false);
    } catch {
      setError("Unable to request a password reset. Try again.");
    } finally {
      setResetPending(false);
    }
  }

  async function signInWithGoogle() {
    if (pending || !googleOAuthEnabled) return;

    setPending(true);
    setError("");

    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/dashboard",
      });

      if (result.error) {
        setError(result.error.message ?? "Google sign in failed.");
      }
    } catch {
      setError("Unable to connect to Google.");
    } finally {
      setPending(false);
    }
  }

  const visibilityToggle = (visible: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={visible}
      className="nc-btn nc-control flex h-9 w-9 items-center justify-center border-0 bg-white/5 text-zinc-400 hover:text-white"
    >
      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      aria-labelledby={titleId}
      className="nc-auth-dialog fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent p-4 backdrop:bg-black/60 sm:p-6"
    >
      <motion.div
        layout
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="nc-auth-panel nc-glass-strong relative w-full min-w-[min(100%,280px)] max-w-[min(100vw-2rem,480px)] overflow-hidden rounded-[15px] border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.55),0_0_40px_rgba(168,85,247,0.12)] sm:min-w-[440px] sm:p-8 min-[1920px]:max-w-[480px]"
      >
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-purple-500/20 blur-[80px]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-lime-400/10 blur-[70px]"
          aria-hidden
        />

        <div className="relative">
          <div className="mb-6 flex items-start justify-between gap-3">
            <Link
              href="/"
              prefetch={false}
              className="nc-btn nc-btn-ghost inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white"
            >
              <ArrowLeft size={16} aria-hidden />
              Back to Home
            </Link>
            <button
              type="button"
              onClick={closeDialog}
              aria-label="Close authentication"
              className="nc-btn nc-control flex h-10 w-10 items-center justify-center border-0 text-zinc-400 hover:bg-white/5 hover:text-white"
            >
              <span aria-hidden>✕</span>
            </button>
          </div>

          <div className="mb-7 flex items-center gap-3">
            <div className="nc-control flex h-12 w-12 items-center justify-center border-0 bg-gradient-to-br from-purple-500 to-violet-700 nc-glow-purple">
              <BrainCircuit size={24} className="text-white" aria-hidden />
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-lime-400">
                <Zap size={12} aria-hidden />
                NEUROCART
              </p>
              <p className="text-xs text-zinc-500">AI Commerce Workspace</p>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              initial={{ opacity: 0, x: signup ? 12 : -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: signup ? -12 : 12 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <h2 id={titleId} className="text-2xl font-bold tracking-tight text-white sm:text-[1.65rem]">
                {signup ? "Create your account" : "Welcome back"}
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                {signup
                  ? "Join NEUROCART to unlock live PostgreSQL-backed commerce and local AI."
                  : "Sign in to access your workspace, analytics, and AI modules."}
              </p>

              <form onSubmit={submit} className="mt-7 space-y-4" noValidate={false}>
                {signup && (
                  <AuthIconField
                    id={`${formId}-name`}
                    label="Name"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={100}
                    autoFocus
                    icon={User}
                  />
                )}

                <AuthIconField
                  key={signup ? "signup-email" : `signin-email-${rememberedEmail}`}
                  id={`${formId}-email`}
                  label="Email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  autoFocus={!signup}
                  icon={Mail}
                  defaultValue={rememberedEmail}
                />

                <div className="space-y-2">
                  <AuthIconField
                    id={`${formId}-password`}
                    label="Password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={signup ? "new-password" : "current-password"}
                    required
                    minLength={8}
                    maxLength={128}
                    icon={Lock}
                    value={password}
                    onChange={setPassword}
                    trailing={visibilityToggle(
                      showPassword,
                      () => setShowPassword((v) => !v),
                      showPassword ? "Hide password" : "Show password"
                    )}
                  />

                  {signup && (
                    <>
                      <div className="space-y-1.5 pt-1" aria-live="polite">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-500">Password strength</span>
                          <span className={strength.textClass}>{strength.label}</span>
                        </div>
                        <div className="flex gap-1.5">
                          {[1, 2, 3, 4].map((segment) => (
                            <span
                              key={segment}
                              className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                                strength.score >= segment ? strength.barClass : "bg-zinc-800"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <AuthIconField
                        id={`${formId}-confirm`}
                        label="Confirm password"
                        name="confirmPassword"
                        type={showConfirm ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        maxLength={128}
                        icon={Lock}
                        value={confirmPassword}
                        onChange={setConfirmPassword}
                        trailing={visibilityToggle(
                          showConfirm,
                          () => setShowConfirm((v) => !v),
                          showConfirm ? "Hide confirm password" : "Show confirm password"
                        )}
                      />
                    </>
                  )}
                </div>

                {!signup && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-400">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(event) => setRememberMe(event.target.checked)}
                        className="h-4 w-4 rounded-[4px] border border-white/20 bg-black/40 accent-purple-500"
                      />
                      Remember me
                    </label>
                    <button
                      type="button"
                      className="font-medium text-purple-300 underline-offset-4 transition-colors hover:text-purple-200 hover:underline"
                      aria-expanded={forgotOpen}
                      aria-controls="nc-password-recovery-panel"
                      onClick={() => {
                        setForgotOpen((open) => !open);
                        setError("");
                        setSuccess("");
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>
                )}
                {!signup && !passwordResetEnabled && (
                  <p id="nc-password-recovery-status" className="text-xs text-zinc-500" role="status">
                    Password recovery is disabled until outbound email is configured on the server.
                  </p>
                )}

                {!signup && forgotOpen && (
                  <div
                    className="rounded-[12px] border border-white/10 bg-black/25 p-4"
                    aria-labelledby="nc-password-recovery-status"
                  >
                    {passwordResetEnabled ? (
                      <form onSubmit={requestPasswordReset} className="space-y-3">
                        <p className="text-xs text-zinc-400">
                          We will email a secure reset link when your address is on file.
                        </p>
                        <input
                          id={`${formId}-reset-email`}
                          name="resetEmail"
                          type="email"
                          required
                          defaultValue={rememberedEmail}
                          placeholder="you@company.com"
                          className="nc-auth-field nc-auth-input w-full px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-600"
                          aria-label="Reset password email"
                        />
                        <button
                          type="submit"
                          disabled={resetPending}
                          className="nc-btn nc-control w-full border-purple-500/30 py-2.5 text-sm font-semibold text-purple-200 hover:bg-purple-500/10 disabled:opacity-50"
                        >
                          {resetPending ? "Sending…" : "Send reset link"}
                        </button>
                      </form>
                    ) : (
                      <p
                        id="nc-password-recovery-status"
                        className="text-xs leading-relaxed text-zinc-400"
                        role="status"
                      >
                        Password recovery is disabled until outbound email is configured
                        (set <span className="text-zinc-300">RESEND_API_KEY</span> and{" "}
                        <span className="text-zinc-300">RESEND_FROM</span> in your server environment).
                      </p>
                    )}
                  </div>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {success ? (
                    <motion.p
                      key={success}
                      role="status"
                      initial={{ opacity: 0, y: -6, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: "auto" }}
                      exit={{ opacity: 0, y: -4, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="rounded-[12px] border border-lime-500/35 bg-lime-500/10 px-3 py-2.5 text-sm text-lime-200"
                    >
                      {success}
                    </motion.p>
                  ) : null}
                  {error ? (
                    <motion.p
                      key={error}
                      role="alert"
                      initial={{ opacity: 0, y: -6, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: "auto" }}
                      exit={{ opacity: 0, y: -4, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="rounded-[12px] border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
                    >
                      {error}
                    </motion.p>
                  ) : null}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  disabled={pending}
                  whileHover={pending ? undefined : { scale: 1.01 }}
                  whileTap={pending ? undefined : { scale: 0.99 }}
                  className="nc-btn nc-btn-primary flex w-full items-center justify-center gap-2 !rounded-[12px] py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {pending ? (
                    <>
                      <Loader2 size={18} className="animate-spin" aria-hidden />
                      Please wait…
                    </>
                  ) : signup ? (
                    "Sign Up"
                  ) : (
                    "Sign In"
                  )}
                </motion.button>
              </form>
            </motion.div>
          </AnimatePresence>

          <div className="relative my-6" aria-hidden>
            <motion.div className="h-px bg-white/10" />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#0c0c14] px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              or
            </span>
          </div>

          <motion.button
            type="button"
            disabled={!googleOAuthEnabled || pending}
            onClick={signInWithGoogle}
            aria-disabled={!googleOAuthEnabled || pending}
            whileHover={!googleOAuthEnabled || pending ? undefined : { scale: 1.01 }}
            className="nc-auth-google nc-btn mt-1 flex w-full items-center justify-center gap-2.5 py-3 text-sm"
          >
            <GoogleMark />
            {googleOAuthEnabled ? "Continue with Google" : "Google sign-in unavailable"}
          </motion.button>

          {!googleOAuthEnabled && (
            <p className="mt-2 text-center text-xs text-zinc-400" role="status">
              Configure <span className="text-zinc-300">GOOGLE_CLIENT_ID</span> and{" "}
              <span className="text-zinc-300">GOOGLE_CLIENT_SECRET</span> to enable OAuth.
            </p>
          )}

          <p className="mt-6 text-center text-sm text-zinc-400">
            {signup ? "Already have an account? " : "New to NEUROCART? "}
            <Link
              href={signup ? "/sign-in" : "/sign-up"}
              prefetch={false}
              className="font-semibold text-lime-400 underline-offset-4 transition-colors hover:text-lime-300 hover:underline"
            >
              {signup ? "Sign In" : "Sign Up"}
            </Link>
          </p>
        </div>
      </motion.div>
    </dialog>
  );
}