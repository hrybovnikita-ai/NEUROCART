"use client";

import {
  BrainCircuit,
  Cpu,
  Database,
  ScanSearch,
  Sparkles,
  Workflow,
} from "lucide-react";
import { FeatureGrid, MarketingHero } from "@/components/landing/MarketingPage";

const capabilities = [
  {
    title: "Recommendation Model",
    description: "Ranks products from commerce features with a local PyTorch / Scikit-learn stack.",
    icon: Sparkles,
    tone: "#8B5CF6",
  },
  {
    title: "Visual Similarity",
    description: "Matches catalog images with Torchvision embeddings running on your machine.",
    icon: ScanSearch,
    tone: "#38bdf8",
  },
  {
    title: "Commerce Insights",
    description: "Forecast demand, flag anomalies, and segment customers without cloud LLM keys.",
    icon: BrainCircuit,
    tone: "#A3E635",
  },
  {
    title: "FastAPI Service",
    description: "The Python engine exposes health, recommendations, visual search, and insights routes.",
    icon: Workflow,
    tone: "#8B5CF6",
  },
  {
    title: "CPU-ready Inference",
    description: "Designed to run locally on CPU for development and private deployments.",
    icon: Cpu,
    tone: "#A3E635",
  },
  {
    title: "Data from Postgres",
    description: "Scores and insights stay grounded in your owner-scoped catalog and order history.",
    icon: Database,
    tone: "#8B5CF6",
  },
];

export default function AIEngineContent() {
  return (
    <div className="space-y-8">
      <MarketingHero
        eyebrow="Local AI Engine"
        title="Private models for"
        accent="commerce intelligence."
        description="NEUROCART’s AI Engine runs beside the Next.js app. It powers recommendations, visual search, and analytics insights without sending your catalog to a paid AI API."
        primaryHref="/dashboard"
        primaryLabel="Open workspace"
        secondaryHref="/features"
        secondaryLabel="View all features"
      />
      <FeatureGrid items={capabilities} />
      <section className="nc-card rounded-[19px] p-6 md:p-8">
        <h2 className="text-xl font-semibold">How it connects</h2>
        <ol className="mt-4 grid gap-3 text-sm text-zinc-300 md:grid-cols-3">
          <li className="rounded-[12px] bg-white/5 p-4">1. Next.js APIs call the local engine at AI_ENGINE_URL.</li>
          <li className="rounded-[12px] bg-white/5 p-4">2. Products and sales come from PostgreSQL for the signed-in owner.</li>
          <li className="rounded-[12px] bg-white/5 p-4">3. Results return to the dashboard modules for action.</li>
        </ol>
      </section>
    </div>
  );
}
