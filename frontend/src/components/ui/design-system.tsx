"use client";

import { motion } from "framer-motion";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { springSoft } from "@/lib/motion";

export function NcPanel({
  title,
  subtitle,
  children,
  actions,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <motion.section
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={springSoft}
      className="nc-card space-y-4 p-5 md:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-white md:text-2xl">{title}</h2>
          {subtitle ? <p className="mt-1 max-w-3xl text-sm text-zinc-400">{subtitle}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </motion.section>
  );
}

export function NcButton({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const styles =
    variant === "primary"
      ? "nc-btn-primary"
      : variant === "danger"
        ? "rounded-[25px] border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-200 hover:bg-rose-500/20"
        : "rounded-[25px] border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10";
  return (
    <button type="button" className={`${styles} disabled:opacity-50 ${className}`} {...props}>
      {children}
    </button>
  );
}

export function NcInput({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-[12px] border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none ring-purple-400/40 placeholder:text-zinc-500 focus:ring-2 ${className}`}
      {...props}
    />
  );
}

export function NcBadge({ children, tone = "purple" }: { children: ReactNode; tone?: "purple" | "lime" | "zinc" | "rose" }) {
  const tones = {
    purple: "border-purple-400/30 bg-purple-500/15 text-purple-100",
    lime: "border-lime-400/30 bg-lime-500/15 text-lime-100",
    zinc: "border-white/10 bg-white/5 text-zinc-300",
    rose: "border-rose-400/30 bg-rose-500/15 text-rose-100",
  };
  return (
    <span className={`inline-flex rounded-[25px] border px-3 py-1 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function NcStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[15px] border border-purple-500/20 bg-black/30 px-4 py-3">
      <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-medium text-lime-300">{value}</p>
    </div>
  );
}
