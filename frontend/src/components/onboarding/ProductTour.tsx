"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { NcBadge, NcButton } from "@/components/ui/design-system";
import { springSoft } from "@/lib/motion";

const STEPS = [
  { id: "welcome", title: "Welcome to NEUROCART", body: "Your AI commerce command center starts here." },
  { id: "product", title: "Catalog & Orders", body: "Manage products and orders with interactive tables." },
  { id: "order", title: "Analytics", body: "Track sales, risk, and customer health in one workspace." },
  { id: "ai", title: "Local AI", body: "Fraud, churn, sentiment, and AutoML run on local models." },
  { id: "settings", title: "Team & Settings", body: "Invite teammates, tune flags, and personalize the glass UI." },
] as const;

export default function ProductTour({ enabled = true }: { enabled?: boolean }) {
  const reduced = useReducedMotion();
  const isWebdriver = typeof navigator !== "undefined" && Boolean(navigator.webdriver);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(isWebdriver);

  async function persist(nextStep: string, completed = false, dismiss = false) {
    try {
      await fetch("/api/onboarding", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ step: nextStep, completed, dismiss }),
      });
    } catch {
      // Tour progress is best-effort; never block UI.
    }
  }

  async function dismissTour() {
    await persist(STEPS[step]?.id ?? "welcome", true, true);
    setOpen(false);
  }

  useEffect(() => {
    if (!enabled || isWebdriver) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch("/api/onboarding", { cache: "no-store" })
        .then(async (response) => {
          if (cancelled) return;
          if (!response.ok) {
            setReady(true);
            return;
          }
          const body = await response.json();
          if (!body.completed && !body.dismissedAt) {
            const index = STEPS.findIndex((item) => item.id === body.step);
            setStep(index >= 0 ? index : 0);
            setOpen(true);
          }
          setReady(true);
        })
        .catch(() => {
          if (!cancelled) setReady(true);
        });
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, isWebdriver]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") void dismissTour();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dismiss uses current step snapshot
  }, [open, step]);

  async function next() {
    if (step >= STEPS.length - 1) {
      await dismissTour();
      return;
    }
    const nextStep = STEPS[step + 1];
    setStep(step + 1);
    await persist(nextStep.id);
  }

  if (!ready || !open) return null;
  const current = STEPS[step];

  return (
    <AnimatePresence>
      <motion.div
        key="tour-overlay"
        className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-4 sm:items-center"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(event) => {
          if (event.target === event.currentTarget) void dismissTour();
        }}
      >
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? undefined : { opacity: 0, y: 8 }}
          transition={springSoft}
          className="nc-card w-full max-w-lg space-y-4 p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Product tour"
        >
          <div className="flex items-center justify-between gap-3">
            <NcBadge>Tour {step + 1}/{STEPS.length}</NcBadge>
            <NcButton variant="ghost" onClick={() => void dismissTour()}>
              Skip
            </NcButton>
          </div>
          <div>
            <h3 className="text-xl font-semibold text-white">{current.title}</h3>
            <p className="mt-2 text-sm text-zinc-400">{current.body}</p>
          </div>
          <div className="flex justify-end gap-2">
            <NcButton onClick={() => void next()}>{step >= STEPS.length - 1 ? "Finish" : "Next"}</NcButton>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
