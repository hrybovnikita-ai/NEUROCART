import type { ReactNode } from "react";

/** Keep shell layouts mounted; segment templates own page motion. */
export default function Template({ children }: { children: ReactNode }) {
  return children;
}
