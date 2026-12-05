"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

export const primaryNavItems = [
  { href: "/", label: "Home", match: (path: string) => path === "/" || path === "/dashboard" },
  { href: "/features", label: "Features", match: (path: string) => path.startsWith("/features") },
  { href: "/ai-engine", label: "AI Engine", match: (path: string) => path.startsWith("/ai-engine") },
  { href: "/about", label: "About", match: (path: string) => path.startsWith("/about") },
] as const;

const MotionLink = motion.create(Link);

const spring = { type: "spring" as const, stiffness: 420, damping: 30, mass: 0.6 };
const pressSpring = { type: "spring" as const, stiffness: 560, damping: 28, mass: 0.5 };

export default function PrimaryNav({
  layoutId,
  size = "desktop",
}: {
  layoutId: string;
  size?: "desktop" | "mobile";
}) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const compact = size === "mobile";
  const [pressedHref, setPressedHref] = useState<string | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
    };
  }, []);

  function flashPress(href: string) {
    if (reduced) return;
    if (pressTimer.current) clearTimeout(pressTimer.current);
    setPressedHref(href);
    pressTimer.current = setTimeout(() => setPressedHref(null), 240);
  }

  return (
    <>
      {primaryNavItems.map(({ href, label, match }) => {
        const active = match(pathname);
        const pressed = pressedHref === href;
        return (
          <MotionLink
            key={`${layoutId}-${href}`}
            href={href}
            prefetch
            aria-current={active ? "page" : undefined}
            onClick={() => flashPress(href)}
            animate={
              reduced
                ? { scale: 1 }
                : { scale: pressed ? 0.92 : 1 }
            }
            whileHover={
              reduced
                ? undefined
                : {
                    scale: pressed ? 0.92 : 1.06,
                    transition: pressSpring,
                  }
            }
            whileTap={reduced ? undefined : { scale: 0.92 }}
            transition={reduced ? { duration: 0 } : pressSpring}
            className={`nc-btn nc-btn-nav relative isolate shrink-0 font-medium tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/70 ${
              compact ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm"
            } ${active ? "text-white" : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"}`}
            style={{ borderRadius: 14 }}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                className="pointer-events-none absolute inset-0 -z-10 border border-[#8B5CF6]/55 bg-[#8B5CF6]/22"
                style={{ borderRadius: 14 }}
                initial={false}
                animate={{ boxShadow: "0 0 16px rgba(139,92,246,0.32)" }}
                transition={reduced ? { duration: 0 } : { layout: spring }}
                aria-hidden
              />
            ) : null}
            <span className="relative z-10">{label}</span>
          </MotionLink>
        );
      })}
    </>
  );
}
