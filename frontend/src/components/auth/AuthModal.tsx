"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";
import {
  AuthBrandHeader,
  AuthEmailDivider,
  AuthModeTabs,
  AuthPanelShell,
  AuthSecureFooter,
  AuthStatusMessage,
  AuthTopBar,
  GoogleMark,
} from "@/components/auth/AuthChrome";
import { authClient } from "@/lib/auth-client";
import type { PasswordResetMode } from "@/lib/auth-capabilities";
import { authFormError } from "@/lib/auth-errors";
import { getPasswordStrength } from "@/lib/password-strength";

const REMEMBER_EMAIL_KEY = "neurocart-remember-email";

type AuthModalProps = {
  mode: "signin" | "signup";
  googleOAuthEnabled: boolean;
  passwordResetEnabled: boolean;
  passwordResetMode?: PasswordResetMode;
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
  onBlur,
  placeholder,
  invalid,
  hint,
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
  onBlur?: () => void;
  placeholder?: string;
  invalid?: boolean;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-300">
        {label}
      </label>
      <div
        className={`nc-auth-field group relative flex items-center ${invalid ? "border-red-500/45 shadow-[0_0_0_2px_rgba(239,68,68,0.12)]" : ""}`}
      >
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
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onBlur={onBlur}
          onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          className="nc-auth-input w-full py-3 pl-11 pr-11 text-sm text-white outline-none placeholder:text-zinc-600"
        />
        {trailing ? <div className="absolute right-2 flex items-center">{trailing}</div> : null}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-red-300/90" role="status">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default function AuthModal({
  mode,
  googleOAuthEnabled,
  passwordResetEnabled,
  passwordResetMode = passwordResetEnabled ? "email" : "off",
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
  const [email, setEmail] = useState(rememberedEmail);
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
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [emailHint, setEmailHint] = useState("");
  const [confirmHint, setConfirmHint] = useState("");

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

  function validateEmailValue(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      setEmailHint("");
      return true;
    }
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    setEmailHint(valid ? "" : "Enter a valid email address.");
    return valid;
  }

  function validateConfirmValue(value: string, nextPassword = password) {
    if (!signup || !value) {
      setConfirmHint("");
      return true;
    }
    if (value !== nextPassword) {
      setConfirmHint("Passwords do not match.");
      return false;
    }
    setConfirmHint("");
    return true;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending) return;

    setPending(true);
    setError("");
    setSuccess("");

    const data = new FormData(event.currentTarget);

    const credentials = {
      email: String(data.get("email") ?? email).trim().toLowerCase(),
      password: String(data.get("password") ?? password),
    };

    const name = String(data.get("name") ?? "").trim();

    if (!validateEmailValue(credentials.email)) {
      setError("Please use a valid email address.");
      setPending(false);
      return;
    }

    if (signup && !name) {
      setError("Please enter your name.");
      setPending(false);
      return;
    }

    if (signup && !acceptTerms) {
      setError("Please accept the Terms of Service and Privacy Policy.");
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
        : await authClient.signIn.email({ ...credentials, rememberMe });

      if (result.error) {
        setError(authFormError(mode, result.error));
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

  async function requestPasswordReset(resetEmailRaw: string) {
    if (!passwordResetEnabled || resetPending) return;
    setResetPending(true);
    setError("");
    setSuccess("");
    const resetEmail = resetEmailRaw.trim().toLowerCase();
    if (!resetEmail) {
      setError("Enter your account email to receive a reset link.");
      setResetPending(false);
      return;
    }
    if (!validateEmailValue(resetEmail)) {
      setError("Please use a valid email address.");
      setResetPending(false);
      return;
    }
    try {
      const result = await authClient.requestPasswordReset({
        email: resetEmail,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (result.error) {
        setError(result.error.message ?? "Password reset is unavailable.");
        return;
      }
      setSuccess(
        passwordResetMode === "file"
          ? "If this email exists, a development reset link was written to frontend/.local/password-resets.log."
          : "If this email exists, check your inbox for a reset link.",
      );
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
      const session = await authClient.getSession();
      const sessionEmail = session.data?.user?.email?.trim() || "";
      const hintEmail = sessionEmail || email.trim();
      const result = session.data?.session
        ? await authClient.linkSocial({
            provider: "google",
            callbackURL: "/dashboard?page=Settings&section=security&googleLinked=1",
            errorCallbackURL: "/auth/error",
            // Prefer the signed-in account email so linking cannot target a different address.
            ...(hintEmail ? { loginHint: hintEmail } : {}),
          })
        : await authClient.signIn.social({
            provider: "google",
            callbackURL: "/dashboard",
            errorCallbackURL: "/auth/error",
            // Allow Google Sign Up for brand-new identities; existing emails still go through linking rules.
            requestSignUp: mode === "signup",
            ...(hintEmail ? { loginHint: hintEmail } : {}),
          });

      if (result.error) {
        setError(authFormError(mode, result.error));
      }
    } catch {
      setError("Unable to connect to Google.");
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
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      aria-labelledby={titleId}
      className="nc-auth-dialog fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent p-4 backdrop:bg-black/60 sm:p-6"
    >
      <AuthPanelShell>
        <AuthTopBar onClose={closeDialog} />

        <AuthBrandHeader />
        <AuthModeTabs mode={mode} />

        <motion.button
          type="button"
          disabled={!googleOAuthEnabled || pending}
          onClick={signInWithGoogle}
          aria-disabled={!googleOAuthEnabled || pending}
          whileHover={!googleOAuthEnabled || pending ? undefined : { scale: 1.01 }}
          whileTap={!googleOAuthEnabled || pending ? undefined : { scale: 0.99 }}
          className="nc-auth-google nc-btn mt-6 flex w-full items-center justify-center gap-2.5 py-3.5 text-sm font-semibold disabled:cursor-not-allowed"
        >
          <GoogleMark />
          {googleOAuthEnabled ? "Continue with Google" : "Google sign-in unavailable"}
        </motion.button>

        {!googleOAuthEnabled && (
          <p className="mt-2 text-center text-xs text-zinc-500" role="status">
            Set <span className="text-zinc-300">GOOGLE_CLIENT_ID</span> and{" "}
            <span className="text-zinc-300">GOOGLE_CLIENT_SECRET</span> to enable OAuth.
          </p>
        )}

        <AuthEmailDivider />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, x: signup ? 16 : -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: signup ? -16 : 16 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 id={titleId} className="text-center text-2xl font-bold tracking-tight text-white sm:text-[1.65rem]">
              {signup ? "Create your account" : "Welcome back"}
            </h2>
            <p className="mt-2 text-center text-sm text-zinc-400">
              {signup ? "Start building your intelligent business." : "Sign in to your intelligent workspace."}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate={false} aria-busy={pending}>
              <fieldset disabled={pending} className="min-w-0 space-y-4 border-0 p-0">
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
                    placeholder="Enter your full name"
                  />
                )}

                <AuthIconField
                  id={`${formId}-email`}
                  label="Email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  autoFocus={!signup}
                  icon={Mail}
                  value={signup ? email : undefined}
                  defaultValue={signup ? undefined : rememberedEmail}
                  onChange={signup ? setEmail : undefined}
                  onBlur={
                    signup
                      ? () => validateEmailValue(email)
                      : () => {
                          const input = document.getElementById(`${formId}-email`);
                          if (input instanceof HTMLInputElement) validateEmailValue(input.value);
                        }
                  }
                  placeholder="you@example.com"
                  invalid={Boolean(emailHint)}
                  hint={emailHint}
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
                    value={signup ? password : undefined}
                    onChange={
                      signup
                        ? (value) => {
                            setPassword(value);
                            if (confirmPassword) validateConfirmValue(confirmPassword, value);
                          }
                        : undefined
                    }
                    placeholder={signup ? "Create a password" : "Enter your password"}
                    trailing={visibilityToggle(
                      showPassword,
                      () => setShowPassword((v) => !v),
                      showPassword ? "Hide password" : "Show password",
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
                            <motion.span
                              key={segment}
                              layout
                              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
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
                        onChange={(value) => {
                          setConfirmPassword(value);
                          validateConfirmValue(value);
                        }}
                        onBlur={() => validateConfirmValue(confirmPassword)}
                        placeholder="Re-enter your password"
                        invalid={Boolean(confirmHint)}
                        hint={confirmHint}
                        trailing={visibilityToggle(
                          showConfirm,
                          () => setShowConfirm((v) => !v),
                          showConfirm ? "Hide confirm password" : "Show confirm password",
                        )}
                      />

                      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-zinc-400">
                        <input
                          type="checkbox"
                          checked={acceptTerms}
                          onChange={(event) => setAcceptTerms(event.target.checked)}
                          aria-label="I agree to the Terms of Service and Privacy Policy"
                          className="mt-0.5 h-4 w-4 rounded-[4px] border border-white/20 bg-black/40 accent-purple-500"
                        />
                        <span>
                          I agree to the{" "}
                          <Link href="/about" prefetch={false} className="text-purple-300 hover:text-purple-200">
                            Terms of Service
                          </Link>{" "}
                          and{" "}
                          <Link href="/about" prefetch={false} className="text-purple-300 hover:text-purple-200">
                            Privacy Policy
                          </Link>
                          .
                        </span>
                      </label>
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
                  <p className="text-xs text-zinc-500" role="status">
                    Password recovery is disabled until a development mailbox (PASSWORD_RESET_DELIVERY=file) or an
                    email provider is configured.
                  </p>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {forgotOpen ? (
                    <motion.div
                      key="forgot"
                      id="nc-password-recovery-panel"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-[12px] border border-white/10 bg-black/30 p-4 backdrop-blur-md">
                        {passwordResetEnabled ? (
                          <div className="space-y-3">
                            <p className="text-xs text-zinc-400">
                              {passwordResetMode === "file"
                                ? "Development only: a reset link is written to a local log file, not sent over email."
                                : "We will email a secure reset link when your address is on file."}
                            </p>
                            <input
                              id={`${formId}-reset-email`}
                              name="resetEmail"
                              type="email"
                              required
                              defaultValue={rememberedEmail || email}
                              placeholder="you@example.com"
                              className="nc-auth-field nc-auth-input w-full px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-600"
                              aria-label="Reset password email"
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  void requestPasswordReset(event.currentTarget.value);
                                }
                              }}
                            />
                            <motion.button
                              type="button"
                              disabled={resetPending}
                              whileTap={resetPending ? undefined : { scale: 0.98 }}
                              onClick={() => {
                                const input = document.getElementById(`${formId}-reset-email`);
                                void requestPasswordReset(input instanceof HTMLInputElement ? input.value : "");
                              }}
                              className="nc-btn nc-btn-auth-primary w-full py-3 text-sm font-semibold text-white disabled:opacity-50"
                            >
                              {resetPending ? (
                                <span className="inline-flex items-center justify-center gap-2">
                                  <Loader2 size={16} className="animate-spin" aria-hidden />
                                  Sending…
                                </span>
                              ) : (
                                "Send reset link"
                              )}
                            </motion.button>
                          </div>
                        ) : (
                          <p className="text-xs leading-relaxed text-zinc-400" role="status">
                            Password recovery is disabled until a development mailbox (
                            <span className="text-zinc-300">PASSWORD_RESET_DELIVERY=file</span>) or outbound email is
                            configured.
                          </p>
                        )}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                <AnimatePresence mode="wait" initial={false}>
                  {success ? <AuthStatusMessage tone="success">{success}</AuthStatusMessage> : null}
                  {error ? <AuthStatusMessage tone="error">{error}</AuthStatusMessage> : null}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  disabled={pending}
                  whileHover={pending ? undefined : { scale: 1.015 }}
                  whileTap={pending ? undefined : { scale: 0.985 }}
                  className="nc-btn nc-btn-auth-primary flex w-full items-center justify-center gap-2 py-3.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {pending ? (
                    <>
                      <Loader2 size={18} className="animate-spin" aria-hidden />
                      Please wait…
                    </>
                  ) : (
                    <>
                      {signup ? "Sign Up" : "Sign In"}
                      <ArrowRight size={18} aria-hidden />
                    </>
                  )}
                </motion.button>
              </fieldset>
            </form>
          </motion.div>
        </AnimatePresence>

        <AuthSecureFooter />
      </AuthPanelShell>
    </dialog>
  );
}