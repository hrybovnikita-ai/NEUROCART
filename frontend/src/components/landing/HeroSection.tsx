"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BrainCircuit,
  Sparkles,
  Zap,
} from "lucide-react";
import ConnectionBadge from "@/components/layout/ConnectionBadge";
import type { SystemHealth } from "@/lib/system-health-schema";

interface HeroSectionProps {
  apiOnline: boolean | null;
  systemHealth: SystemHealth | null;
  onExploreAI: () => void;
  onDiscoverFeatures: () => void;
}

const ease = [0.22, 1, 0.36, 1] as const;

export default function HeroSection({
  apiOnline,
  systemHealth,
  onExploreAI,
  onDiscoverFeatures,
}: HeroSectionProps) {
  const reduced = useReducedMotion();

  return (
    <motion.section
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35, ease }}
      aria-label="NEUROCART introduction"
      className="nc-hero relative w-full min-w-0 overflow-hidden rounded-[15px] border border-white/10"
    >
      {/* Glass base */}
      <div className="nc-glass-strong absolute inset-0 bg-black/35" aria-hidden />

      {/* Animated gradient wash */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-90"
        animate={
          reduced
            ? undefined
            : {
                background: [
                  "radial-gradient(ellipse 70% 55% at 15% 20%, rgba(168,85,247,0.32), transparent 55%), radial-gradient(ellipse 55% 45% at 88% 75%, rgba(163,230,53,0.18), transparent 50%)",
                  "radial-gradient(ellipse 65% 50% at 22% 35%, rgba(168,85,247,0.38), transparent 52%), radial-gradient(ellipse 60% 48% at 78% 65%, rgba(163,230,53,0.24), transparent 48%)",
                  "radial-gradient(ellipse 70% 55% at 15% 20%, rgba(168,85,247,0.32), transparent 55%), radial-gradient(ellipse 55% 45% at 88% 75%, rgba(163,230,53,0.18), transparent 50%)",
                ],
              }
        }
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.div
        aria-hidden
        animate={
          reduced ? undefined : { opacity: [0.25, 0.45, 0.25], scale: [1, 1.06, 1] }
        }
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute left-0 top-1/4 h-56 w-56 -translate-y-1/2 rounded-full bg-purple-600/30 blur-[80px] sm:h-72 sm:w-72"
      />
      <motion.div
        aria-hidden
        animate={
          reduced ? undefined : { opacity: [0.2, 0.4, 0.2], scale: [1, 1.08, 1] }
        }
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
        className="pointer-events-none absolute bottom-0 right-0 h-56 w-56 rounded-full bg-lime-500/20 blur-[90px] sm:h-80 sm:w-80"
      />

      {/* Lightning accents (clipped) */}
      <Zap
        aria-hidden
        size={100}
        className="pointer-events-none absolute left-[6%] top-[20%] hidden text-lime-400/12 sm:block md:left-[10%]"
        strokeWidth={1}
      />
      <Zap
        aria-hidden
        size={72}
        className="pointer-events-none absolute right-[8%] top-[24%] rotate-12 text-purple-400/14 sm:right-[12%]"
        strokeWidth={1}
      />
      <BrainCircuit
        aria-hidden
        size={220}
        strokeWidth={0.5}
        className="pointer-events-none absolute bottom-0 left-1/2 max-w-[90vw] -translate-x-1/2 translate-y-1/4 text-purple-500/10 sm:opacity-100"
      />

      <div className="relative z-10 grid min-h-[420px] w-full min-w-0 place-items-center px-4 py-12 text-center sm:min-h-[480px] sm:px-6 md:min-h-[560px] md:px-8 lg:min-h-[600px] lg:py-16">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease }}
          className="flex w-full max-w-5xl flex-col items-center justify-center"
        >
          <motion.div
            initial={reduced ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.05, duration: 0.25, ease }}
            className="nc-control mb-6 inline-flex items-center gap-2 border-purple-400/25 bg-purple-500/10 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-purple-300 sm:text-xs"
          >
            <Zap size={14} className="text-lime-400" />
            The next generation of AI commerce
          </motion.div>

          <motion.h1
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.3, ease }}
            className="w-full text-balance text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-4xl md:text-5xl lg:text-[64px] xl:text-[72px] min-[1920px]:text-[80px]"
          >
            Power your business with
            <br />
            <span className="bg-gradient-to-r from-purple-400 via-violet-300 to-purple-400 bg-clip-text text-transparent nc-text-glow-purple">
              Artificial Intelligence.
            </span>
          </motion.h1>

          <motion.p
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.25, ease }}
            className="mt-5 max-w-2xl text-sm leading-relaxed text-zinc-400 md:text-base lg:text-lg"
          >
            Analyze. Predict. Discover. Transform your commerce with intelligent local
            AI models.
          </motion.p>

          <motion.div
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.25, ease }}
            className="mt-8 flex w-full max-w-lg flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center sm:gap-4"
          >
            <motion.button
              type="button"
              whileHover={reduced ? undefined : { scale: 1.03 }}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={onExploreAI}
              className="nc-btn inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-violet-600 px-6 py-3.5 text-sm font-semibold shadow-lg shadow-purple-600/25 hover:brightness-110 sm:min-w-[200px]"
            >
              <BrainCircuit size={19} />
              Explore AI Engine
              <ArrowUpRight size={17} />
            </motion.button>

            <motion.button
              type="button"
              whileHover={reduced ? undefined : { scale: 1.03 }}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={onDiscoverFeatures}
              className="nc-btn nc-control inline-flex items-center justify-center gap-2 border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white sm:min-w-[200px]"
            >
              <Sparkles size={17} className="text-lime-400" />
              Discover Features
            </motion.button>
          </motion.div>

          <motion.div
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.28, duration: 0.25, ease }}
            className="mt-10 flex max-w-full flex-wrap items-center justify-center gap-2 sm:gap-3"
          >
            <ConnectionBadge label="API" status={apiOnline} />
            <ConnectionBadge
              label="Postgres"
              status={systemHealth ? systemHealth.database === "online" : null}
            />
            <ConnectionBadge
              label="AI Engine"
              status={systemHealth ? systemHealth.aiEngine === "online" : null}
            />
          </motion.div>
        </motion.div>
      </div>
    </motion.section>
  );
}