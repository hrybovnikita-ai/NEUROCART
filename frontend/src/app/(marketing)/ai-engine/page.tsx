import type { Metadata } from "next";
import AIEngineContent from "@/components/landing/AIEngineContent";

export const metadata: Metadata = {
  title: "AI Engine · NEUROCART",
  description: "Local NEUROCART AI Engine for recommendations, visual search, and insights.",
};

export default function AIEnginePage() {
  return <AIEngineContent />;
}
