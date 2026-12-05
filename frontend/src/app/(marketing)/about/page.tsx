import type { Metadata } from "next";
import AboutContent from "@/components/landing/AboutContent";

export const metadata: Metadata = {
  title: "About · NEUROCART",
  description: "About the NEUROCART AI commerce workspace.",
};

export default function AboutPage() {
  return <AboutContent />;
}
