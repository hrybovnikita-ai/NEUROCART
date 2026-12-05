"use client";

import Link from "next/link";
import { Building2, Code2, HeartHandshake, Shield } from "lucide-react";
import { FeatureGrid, MarketingHero } from "@/components/landing/MarketingPage";

const pillars = [
  {
    title: "Product focus",
    description: "Built for teams that want live commerce operations and local AI in one workspace.",
    icon: Building2,
    tone: "#8B5CF6",
  },
  {
    title: "Engineering craft",
    description: "Next.js App Router, Prisma, Better Auth, and a Python AI engine you can run yourself.",
    icon: Code2,
    tone: "#A3E635",
  },
  {
    title: "Privacy by default",
    description: "Keep catalogs and order history on your database and local models whenever possible.",
    icon: Shield,
    tone: "#8B5CF6",
  },
  {
    title: "Practical AI",
    description: "Recommendations and visual search that explain readiness instead of promising magic.",
    icon: HeartHandshake,
    tone: "#A3E635",
  },
];

export default function AboutContent() {
  return (
    <div className="space-y-8">
      <MarketingHero
        eyebrow="About NEUROCART"
        title="A modern workspace for"
        accent="intelligent commerce."
        description="NEUROCART is an AI-native commerce dashboard: PostgreSQL-backed operations, dark glass UI, and a local Python engine for recommendations and visual discovery."
        primaryHref="/sign-up"
        primaryLabel="Get started"
        secondaryHref="/features"
        secondaryLabel="Browse features"
      />
      <FeatureGrid items={pillars} />
      <section className="nc-card rounded-[19px] p-6 md:p-8">
        <h2 className="text-xl font-semibold">Built with</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-zinc-400">
          Next.js, TypeScript, Tailwind CSS, Framer Motion, Prisma, Better Auth, PostgreSQL, FastAPI,
          PyTorch, Torchvision, Keras, Pandas, NumPy, and Scikit-learn.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="nc-btn rounded-[19px] border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-4 py-2.5 text-sm">
            Back to Home
          </Link>
          <Link href="/ai-engine" className="nc-btn rounded-[19px] border border-[#A3E635]/35 bg-[#A3E635]/10 px-4 py-2.5 text-sm text-[#A3E635]">
            Meet the AI Engine
          </Link>
        </div>
      </section>
    </div>
  );
}
