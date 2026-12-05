"use client";

import {
  BrainCircuit,
  ChartNoAxesCombined,
  Package,
  ScanSearch,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { FeatureGrid, MarketingHero } from "@/components/landing/MarketingPage";

const features = [
  {
    title: "Live Commerce Workspace",
    description: "Manage products, customers, and orders against PostgreSQL with owner-scoped APIs.",
    icon: ShoppingBag,
    tone: "#8B5CF6",
  },
  {
    title: "Business Analytics",
    description: "Track revenue, inventory, and demand with 7, 30, and 90-day filters.",
    icon: ChartNoAxesCombined,
    tone: "#A3E635",
  },
  {
    title: "AI Recommendations",
    description: "Score catalog products with the local recommendation model—no paid AI API keys.",
    icon: BrainCircuit,
    tone: "#8B5CF6",
  },
  {
    title: "Visual Search",
    description: "Find similar products using local image embeddings and Torchvision.",
    icon: ScanSearch,
    tone: "#38bdf8",
  },
  {
    title: "Demand Forecasting",
    description: "Project future demand from historical sales with transparent local models.",
    icon: TrendingUp,
    tone: "#A3E635",
  },
  {
    title: "Customer Insights",
    description: "Segment buyers and understand purchasing behavior from your own data.",
    icon: Users,
    tone: "#f59e0b",
  },
  {
    title: "Catalog Control",
    description: "Keep SKUs, stock levels, and pricing accurate across your storefront.",
    icon: Package,
    tone: "#8B5CF6",
  },
  {
    title: "Secure Sessions",
    description: "Better Auth sessions, origin checks, and server-side access controls.",
    icon: ShieldCheck,
    tone: "#A3E635",
  },
  {
    title: "Local Performance",
    description: "Next.js App Router, responsive glass UI, and fast workspace navigation.",
    icon: Zap,
    tone: "#8B5CF6",
  },
];

export default function FeaturesContent() {
  return (
    <div className="space-y-8">
      <MarketingHero
        eyebrow="Platform features"
        title="Everything you need to run"
        accent="AI commerce."
        description="NEUROCART combines live PostgreSQL commerce with local AI modules for recommendations, visual search, forecasting, and customer insights."
        primaryHref="/ai-engine"
        primaryLabel="Explore AI Engine"
        secondaryHref="/sign-up"
        secondaryLabel="Create account"
      />
      <FeatureGrid items={features} />
    </div>
  );
}
