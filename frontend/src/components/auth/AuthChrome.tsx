"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ShieldCheck, Zap } from "lucide-react";

export function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.45 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.56 2.95-2.24 5.45-4.78 7.12l7.73 6.01C43.98 37.18 46.98 31.32 46.98 24.55z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C2.45 16.09 0 19.89 0 24c0 4.11 2.45 7.91 6.27 10.78l7.26-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6.01c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function AuthBrandHeader() {
  return (
    <div className="flex flex-col items-center text-center">
      <p className="sr-only">NEUROCART AI Commerce Workspace</p>
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="nc-auth-logo mb-4 flex h-14 w-14 items-center justify-center"
      >
        <Zap size={28} className="text-lime-400 drop-shadow-[0_0_12px_rgba(163,230,53,0.55)]" aria-hidden />
      </motion.div>
      <p className="text-lg font-bold tracking-tight text-white">
        NEURO<span className="text-lime-400">CART</span>
      </p>
      <p className="mt-1 text-sm text-zinc-500">AI Commerce Workspace</p>
    </div>
  );
}

export function AuthModeTabs({ mode }: { mode: "signin" | "signup" }) {
  const signInActive = mode === "signin";
  return (
    <nav
      className="nc-auth-tabs mt-7 grid grid-cols-2 gap-1 p-1"
      aria-label="Authentication mode"
    >
      <Link
        href="/sign-in"
        prefetch={false}
        aria-current={signInActive ? "page" : undefined}
        className={signInActive ? "nc-auth-tab nc-auth-tab-active" : "nc-auth-tab"}
      >
        Sign In
      </Link>
      <Link
        href="/sign-up"
        prefetch={false}
        aria-current={!signInActive ? "page" : undefined}
        className={!signInActive ? "nc-auth-tab nc-auth-tab-active" : "nc-auth-tab"}
      >
        Sign Up
      </Link>
    </nav>
  );
}

export function AuthEmailDivider() {
  return (
    <div className="relative my-6" role="separator" aria-label="Or continue with email">
      <motion.div layout className="h-px bg-white/10" />
      <span className="absolute left-1/2 top-1/2 max-w-[90%] -translate-x-1/2 -translate-y-1/2 bg-[#0b0b12] px-3 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
        Or continue with email
      </span>
    </div>
  );
}

export function AuthSecureFooter() {
  return (
    <p className="mt-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
      <ShieldCheck size={14} className="text-lime-400/90" aria-hidden />
      Secure authentication
    </p>
  );
}

type AuthTopBarProps = {
  onClose?: () => void;
  showClose?: boolean;
};

export function AuthTopBar({ onClose, showClose = true }: AuthTopBarProps) {
  return (
    <div className="mb-2 flex items-center justify-between gap-3">
      <Link
        href="/"
        prefetch={false}
        className="nc-btn nc-btn-ghost inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white"
      >
        <ArrowLeft size={16} aria-hidden />
        Back to Home
      </Link>
      {showClose && onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication"
          className="nc-btn nc-control flex h-10 w-10 items-center justify-center border-0 text-zinc-400 hover:bg-white/5 hover:text-white"
        >
          <span aria-hidden>×</span>
        </button>
      ) : (
        <span className="h-10 w-10" aria-hidden />
      )}
    </div>
  );
}

export function AuthPanelShell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`nc-auth-panel nc-glass-strong relative w-full min-w-[min(100%,280px)] max-w-[min(100vw-2rem,480px)] overflow-hidden border border-white/10 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.55),0_0_40px_rgba(168,85,247,0.12)] sm:min-w-[min(100%,440px)] sm:p-8 min-[1920px]:max-w-[480px] ${className}`}
    >
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-purple-500/22 blur-[90px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-16 -left-16 h-40 w-40 rounded-full bg-lime-400/12 blur-[80px]"
        aria-hidden
      />
      <div className="relative">{children}</div>
    </motion.div>
  );
}

export function AuthStatusMessage({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  const className =
    tone === "error"
      ? "rounded-[12px] border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-200"
      : "rounded-[12px] border border-lime-500/35 bg-lime-500/10 px-3 py-2.5 text-sm text-lime-200";

  return (
    <motion.p
      role={tone === "error" ? "alert" : "status"}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -2 }}
      transition={{ duration: 0.2 }}
      className={className}
    >
      {children}
    </motion.p>
  );
}