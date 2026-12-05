"use client";

import type { ReactNode } from "react";
import { LayoutGroup } from "framer-motion";
import SiteFrame from "@/components/layout/SiteFrame";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <LayoutGroup id="neurocart-primary-nav">
      <SiteFrame>{children}</SiteFrame>
    </LayoutGroup>
  );
}
