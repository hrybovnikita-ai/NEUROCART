"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Menu, Search, X, Zap } from "lucide-react";
import ConnectionBadge from "@/components/layout/ConnectionBadge";
import NotificationCenter from "@/components/layout/NotificationCenter";
import PrimaryNav from "@/components/layout/PrimaryNav";
import ProfileMenu from "@/components/layout/ProfileMenu";
import { usePreferencesStore } from "@/lib/stores/preferences";
import type { SystemHealth } from "@/lib/system-health-schema";

interface TopNavbarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  apiOnline: boolean | null;
  systemHealth: SystemHealth | null;
  showConnectionBadges: boolean;
  notificationsOpen: boolean;
  onToggleNotifications: () => void;
  onNavigate?: (page: string) => void;
}

export default function TopNavbar({
  sidebarOpen,
  onToggleSidebar,
  apiOnline,
  systemHealth,
  showConnectionBadges,
  notificationsOpen,
  onToggleNotifications,
  onNavigate,
}: TopNavbarProps) {
  const reduced = useReducedMotion();
  const setCommandOpen = usePreferencesStore((state) => state.setCommandOpen);
  const headerRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const node = headerRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const publish = () => {
      const height = Math.ceil(node.getBoundingClientRect().height);
      document.documentElement.style.setProperty("--nc-header-offset", `${height}px`);
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={headerRef} className="sticky top-0 z-[60] w-full min-w-0 px-2 pt-2 sm:px-4 md:px-6 min-[1920px]:px-10">
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="nc-navbar-shell relative w-full px-1.5 py-2 sm:px-3 sm:py-2.5"
      >
        <div className="flex w-full flex-col gap-2">
          <div className="grid min-h-[52px] w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3 md:grid-cols-[auto_minmax(0,1fr)_auto]">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <motion.button
                type="button"
                aria-label={sidebarOpen ? "Close menu" : "Open menu"}
                aria-expanded={sidebarOpen}
                whileHover={reduced ? undefined : { scale: 1.06 }}
                whileTap={reduced ? undefined : { scale: 0.92 }}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 28 }}
                onClick={onToggleSidebar}
                className="nc-btn nc-btn-icon nc-control flex h-11 w-11 items-center justify-center border-purple-500/20 bg-purple-500/5"
                style={{ borderRadius: 12 }}
              >
                <span className="flex items-center justify-center">
                  {sidebarOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
                </span>
              </motion.button>

              <Link
                href="/"
                aria-label="NEUROCART home"
                className="nc-btn flex items-center gap-2 px-1 py-1 sm:gap-2.5 sm:px-2"
                style={{ borderRadius: 12 }}
              >
                <span
                  className="nc-control nc-btn-icon flex h-9 w-9 shrink-0 items-center justify-center border-0 bg-lime-500/10 text-lime-400"
                  style={{ borderRadius: 12 }}
                >
                  <Zap size={20} fill="currentColor" className="text-lime-400" />
                </span>
                <span className="hidden text-base font-bold tracking-tight sm:inline sm:text-lg">
                  NEURO<span className="text-white">CART</span>
                </span>
              </Link>
            </div>

            <nav
              aria-label="Primary"
              className="nc-hide-scrollbar relative z-10 hidden min-w-0 items-center justify-center gap-1.5 overflow-x-auto overscroll-x-contain px-1 md:flex"
            >
              <PrimaryNav layoutId="primary-nav-active-desktop" size="desktop" />
            </nav>

            <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
              {showConnectionBadges && (
                <div className="hidden items-center gap-2 xl:flex">
                  <ConnectionBadge label="API" status={apiOnline} />
                  <ConnectionBadge
                    label="Postgres"
                    status={systemHealth ? systemHealth.database === "online" : null}
                  />
                  <ConnectionBadge
                    label="AI Engine"
                    status={systemHealth ? systemHealth.aiEngine === "online" : null}
                  />
                </div>
              )}

              <motion.button
                type="button"
                aria-label="Open command center"
                whileHover={reduced ? undefined : { scale: 1.06 }}
                whileTap={reduced ? undefined : { scale: 0.92 }}
                onClick={() => setCommandOpen(true)}
                className="nc-control nc-btn nc-btn-icon hidden items-center gap-2 px-2.5 py-2 text-xs text-zinc-400 sm:inline-flex"
                style={{ borderRadius: 25 }}
              >
                <Search size={15} />
                <span className="hidden lg:inline">Search</span>
                <kbd className="hidden rounded border border-white/15 px-1 text-[10px] xl:inline">Ctrl K</kbd>
              </motion.button>

              <NotificationCenter open={notificationsOpen} onToggle={onToggleNotifications} />
              <ProfileMenu onNavigate={onNavigate} />
            </div>
          </div>

          <nav
            aria-label="Primary"
            className="nc-hide-scrollbar flex w-full items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1 md:hidden"
          >
            <PrimaryNav layoutId="primary-nav-active-mobile" size="mobile" />
          </nav>
        </div>
      </motion.div>
    </header>
  );
}
