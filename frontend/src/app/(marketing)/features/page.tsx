import type { Metadata } from "next";
import FeaturesContent from "@/components/landing/FeaturesContent";

export const metadata: Metadata = {
  title: "Features · NEUROCART",
  description: "Commerce, analytics, and local AI capabilities in NEUROCART.",
};

export default function FeaturesPage() {
  return <FeaturesContent />;
}
