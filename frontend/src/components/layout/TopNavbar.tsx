"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Bell, BrainCircuit, Menu, X, Zap } from "lucide-react";
import AuthButtons from "@/components/auth/AuthButtons";
import ConnectionBadge from "@/components/layout/ConnectionBadge";
import type { SystemHealth } from "@/lib/system-health-schema";

type NavKey = "home" | "features" | "ai-engine" | "about";

const navItems: { key: NavKey; label: string }[] = [
  { key: "home", label: "Home" },
  { key: "features", label: "Features" },
  { key: "ai-engine", label: "AI Engine" },
  { key: "about", label: "About" },
];

interface TopNavbarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onNavigate: (key: NavKey) => void;
  apiOnline: boolean | null;
  systemHealth: SystemHealth | null;
  showConnectionBadges: boolean;
  notificationsOpen: boolean;
  onToggleNotifications: () => void;
}

export default function TopNavbar({
  sidebarOpen,
  onToggleSidebar,
  onNavigate,
  apiOnline,
  systemHealth,
  showConnectionBadges,
  notificationsOpen,
  onToggleNotifications,
}: TopNavbarProps) {
  return (
    <header className="sticky top-0 z-[60] w-full min-w-0 px-3 pt-3 sm:px-4 md:px-6 min-[1920px]:px-10">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="nc-glass-strong nc-card relative w-full border-white/10 bg-black/45 px-2 py-2 shadow-[0_8px_40px_rgba(0,0,0,0.4)] sm:px-3 sm:py-2.5"
      >
        <div className="grid min-h-[52px] w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3">
          {/* Left: menu + brand */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <motion.button
              type="button"
              aria-label={sidebarOpen ? "Close menu" : "Open menu"}
              aria-expanded={sidebarOpen}
              whileTap={{ scale: 0.94 }}
              onClick={onToggleSidebar}
              className="nc-btn nc-control flex h-11 w-11 items-center justify-center border-purple-500/20 bg-purple-500/5"
            >
              <span className="flex items-center justify-center">
                {sidebarOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
              </span>
            </motion.button>

            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="nc-btn flex items-center gap-2 rounded-[12px] px-1 py-1 sm:gap-2.5 sm:px-2"
            >
              <span className="nc-control flex h-9 w-9 shrink-0 items-center justify-center border-0 bg-lime-500/10 text-lime-400">
                <Zap size={20} fill="currentColor" className="text-lime-400" />
              </span>
              <span className="hidden text-base font-bold tracking-tight sm:inline sm:text-lg">
                NEURO<span className="text-white">CART</span>
              </span>
            </button>
          </div>

          <nav
            aria-label="Primary"
            className="nc-hide-scrollbar flex min-w-0 items-center justify-center gap-0.5 overflow-x-auto overscroll-x-contain px-1 sm:gap-1"
          >
            {navItems.map(({ key, label }) => (
              <motion.button
                key={key}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate(key)}
                className="nc-btn shrink-0 rounded-[12px] px-1.5 py-2 text-[11px] font-medium text-zinc-300 hover:bg-white/5 hover:text-white sm:px-4 sm:py-2.5 sm:text-sm"
              >
                {label}
              </motion.button>
            ))}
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

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={onToggleNotifications}
                className="nc-control nc-btn nc-glow-hover relative p-2.5 sm:p-3"
              >
                <Bell size={19} />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-purple-400 shadow-[0_0_10px_#a855f7]" />
              </button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.25 }}
                    className="nc-card nc-glass-strong absolute right-0 top-14 z-50 w-64 p-4 shadow-2xl sm:w-80"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="font-semibold">Notifications</h3>
                      <span className="rounded-full bg-purple-500/10 px-2 py-1 text-xs text-purple-400">
                        1 new
                      </span>
                    </div>
                    <div className="nc-card flex items-start gap-3 border-white/5 bg-white/[0.03] p-3">
                      <div className="nc-control border-0 bg-purple-500/10 p-2 text-purple-400">
                        <BrainCircuit size={19} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Welcome to NEUROCART</p>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                          Your catalog, sales data, and local AI workspaces are ready to explore.
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <AuthButtons />
          </div>
        </div>
      </motion.div>
    </header>
  );
}