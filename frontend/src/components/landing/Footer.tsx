"use client";

import { motion, useReducedMotion } from "framer-motion";
import { BrainCircuit, ArrowUp, ArrowUpRight } from "lucide-react";

interface FooterProps {
  onNavigate: (page: string) => void;
}

const footerGroups = [
  {
    title: "Platform",
    links: ["Overview", "Products", "Analytics", "Customers"],
  },
  {
    title: "Artificial Intelligence",
    links: ["AI Recommendations", "Visual Search", "Demand Forecast", "Customer Insights"],
  },
  {
    title: "Workspace",
    links: ["Datasets", "AI Models", "System Health", "Settings"],
  },
];

export default function Footer({ onNavigate }: FooterProps) {
  const reduced = useReducedMotion();

  return (
    <footer className="nc-card nc-glass-strong mt-10 overflow-hidden rounded-[16px] border-purple-500/12">
      <div className="grid gap-8 p-6 sm:grid-cols-2 xl:grid-cols-4 md:gap-10 md:p-10 min-[1920px]:gap-12 min-[1920px]:p-12">
        <div>
          <motion.div
            whileHover={reduced ? undefined : { scale: 1.015 }}
            className="flex items-center gap-3"
          >
            <div className="nc-control border-0 bg-gradient-to-br from-purple-500 to-violet-700 p-3 nc-glow-purple">
              <BrainCircuit size={24} />
            </div>
            <div>
              <p className="nc-heading text-lg font-bold">
                NEURO<span className="text-purple-400">CART</span>
              </p>
              <p className="text-[9px] tracking-[0.18em] text-lime-400">AI COMMERCE ENGINE</p>
            </div>
          </motion.div>
          <p className="nc-subcopy mt-4 text-sm">
            A modern commerce workspace combining live analytics and local AI recommendations and
            visual search.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-[25px] border border-lime-500/25 bg-lime-500/5 px-3.5 py-2">
            <span className="h-2 w-2 rounded-full bg-lime-400 shadow-[0_0_8px_#a3e635]" />
            <span className="text-xs text-lime-400">Frontend Online</span>
          </div>
        </div>

        {footerGroups.map((group) => (
          <nav key={group.title} aria-label={`Footer ${group.title}`}>
            <h3 className="mb-4 text-sm font-semibold tracking-tight text-white">{group.title}</h3>
            <div className="flex flex-col items-start gap-4">
              {group.links.map((link) => (
                <button
                  key={link}
                  type="button"
                  onClick={() => onNavigate(link)}
                  className="group flex items-center gap-2 text-left text-sm text-zinc-400 transition hover:text-purple-400"
                >
                  {link}
                  <ArrowUpRight
                    size={13}
                    className="opacity-0 transition-opacity group-hover:opacity-100"
                  />
                  <span className="sr-only"> — footer navigation</span>
                </button>
              ))}
            </div>
          </nav>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-5 border-t border-white/10 px-7 py-6 text-xs text-zinc-500 md:px-12 min-[1920px]:px-16">
        <p>
          © 2026 <span className="font-semibold text-purple-400">NEUROCART</span>. All rights
          reserved.
        </p>
        <p>Built with Next.js · AI Native Development</p>
        <div className="flex items-center gap-4">
          <span className="nc-control border-0 px-3 py-2">v0.1.0</span>
          <motion.button
            type="button"
            aria-label="Back to top"
            whileHover={reduced ? undefined : { y: -2 }}
            whileTap={reduced ? undefined : { scale: 0.95 }}
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "auto"
                  : "smooth",
              })
            }
            className="nc-btn nc-btn-ghost p-3 text-zinc-400 hover:text-purple-400"
          >
            <ArrowUp size={18} />
          </motion.button>
        </div>
      </div>
    </footer>
  );
}