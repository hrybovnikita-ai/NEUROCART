"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";

export function MarketingHero({
  eyebrow,
  title,
  accent,
  description,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  description: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.section
      initial={reduced ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="nc-card relative overflow-hidden rounded-[16px] border-white/10 p-6 sm:p-8 md:p-10"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(139,92,246,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(163,230,53,0.05),transparent_50%)]" />
      <div className="relative z-10 max-w-3xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A3E635]">{eyebrow}</p>
        <h1 className="nc-heading mt-3 text-3xl font-bold text-white sm:text-4xl md:text-5xl">
          {title}{" "}
          {accent ? (
            <span className="bg-gradient-to-r from-[#8B5CF6] via-violet-300 to-[#8B5CF6] bg-clip-text text-transparent">
              {accent}
            </span>
          ) : null}
        </h1>
        <p className="nc-subcopy mt-4 max-w-2xl text-sm md:text-base">{description}</p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <motion.div whileHover={reduced ? undefined : { scale: 1.02 }} whileTap={reduced ? undefined : { scale: 0.98 }}>
            <Link
              href={primaryHref}
              className="nc-btn nc-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold"
              style={{ borderRadius: 25 }}
            >
              {primaryLabel}
              <ArrowUpRight size={16} />
            </Link>
          </motion.div>
          {secondaryHref && secondaryLabel ? (
            <motion.div whileHover={reduced ? undefined : { scale: 1.02 }} whileTap={reduced ? undefined : { scale: 0.98 }}>
              <Link
                href={secondaryHref}
                className="nc-btn nc-control inline-flex items-center justify-center gap-2 border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold"
                style={{ borderRadius: 25 }}
              >
                {secondaryLabel}
              </Link>
            </motion.div>
          ) : null}
        </div>
      </div>
    </motion.section>
  );
}

export function FeatureGrid({
  items,
}: {
  items: Array<{ title: string; description: string; icon: LucideIcon; tone: string }>;
}) {
  const reduced = useReducedMotion();
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <motion.article
            key={item.title}
            initial={reduced ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            whileHover={reduced ? undefined : { y: -3 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ delay: index * 0.05, duration: 0.3 }}
            className="nc-card rounded-[16px] p-5"
          >
            <div
              className="nc-control mb-4 inline-flex p-3"
              style={{ color: item.tone, backgroundColor: `${item.tone}18` }}
            >
              <Icon size={22} />
            </div>
            <h2 className="nc-heading text-lg font-semibold text-white">{item.title}</h2>
            <p className="nc-subcopy mt-2 text-sm">{item.description}</p>
          </motion.article>
        );
      })}
    </div>
  );
}