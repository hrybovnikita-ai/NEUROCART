"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Bell, BrainCircuit, Menu, X, Zap } from "lucide-react";
import AuthButtons from "@/components/auth/AuthButtons";
import ConnectionBadge from "@/components/layout/ConnectionBadge";
import PrimaryNav from "@/components/layout/PrimaryNav";
import { authClient } from "@/lib/auth-client";
import type { SystemHealth } from "@/lib/system-health-schema";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

interface TopNavbarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  apiOnline: boolean | null;
  systemHealth: SystemHealth | null;
  showConnectionBadges: boolean;
  notificationsOpen: boolean;
  onToggleNotifications: () => void;
}

export default function TopNavbar({
  sidebarOpen,
  onToggleSidebar,
  apiOnline,
  systemHealth,
  showConnectionBadges,
  notificationsOpen,
  onToggleNotifications,
}: TopNavbarProps) {
  const reduced = useReducedMotion();
  const { data: session } = authClient.useSession();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!session?.user || !notificationsOpen) return;
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/notifications?page=1&limit=8", { cache: "no-store" });
        if (!response.ok) return;
        const body = await response.json() as {
          unread: number;
          items: NotificationItem[];
        };
        if (active) {
          setNotifications(body.items);
          setUnread(body.unread);
        }
      } catch {
        /* keep previous panel content */
      }
    })();
    return () => {
      active = false;
    };
  }, [session?.user, notificationsOpen]);

  async function markAllRead() {
    const response = await fetch("/api/notifications", { method: "POST" });
    if (!response.ok) return;
    setUnread(0);
    setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
  }

  return (
    <header className="sticky top-0 z-[60] w-full min-w-0 px-3 pt-2 sm:px-4 md:px-6 min-[1920px]:px-10">
      <motion.div
        initial={reduced ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="nc-navbar-shell relative w-full px-2 py-2 sm:px-3 sm:py-2.5"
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

            <div className="relative">
              <motion.button
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                whileHover={reduced ? undefined : { scale: 1.06 }}
                whileTap={reduced ? undefined : { scale: 0.92 }}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 28 }}
                onClick={onToggleNotifications}
                className="nc-control nc-btn nc-btn-icon nc-glow-hover relative p-2.5 sm:p-3"
                style={{ borderRadius: 12 }}
              >
                <Bell size={19} />
                {unread > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-purple-400 shadow-[0_0_10px_#a855f7]" />
                )}
              </motion.button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduced ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: reduced ? 0 : 0.25 }}
                    className="nc-dropdown absolute right-0 top-14 z-50 w-64 overflow-hidden p-4 sm:w-80"
                  >
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <h3 className="font-semibold">Notifications</h3>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-purple-500/10 px-2 py-1 text-xs text-purple-400">
                          {unread} new
                        </span>
                        {session?.user && unread > 0 && (
                          <button type="button" onClick={() => void markAllRead()} className="text-[11px] text-[#A3E635]">
                            Mark all read
                          </button>
                        )}
                      </div>
                    </div>
                    {!session?.user ? (
                      <p className="text-sm text-zinc-400">Sign in to load account notifications.</p>
                    ) : notifications.length === 0 ? (
                      <p className="text-sm text-zinc-400">No notifications yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {notifications.map((item) => (
                          <div key={item.id} className="nc-card flex items-start gap-3 border-white/5 bg-white/[0.03] p-3">
                            <div className="nc-control border-0 bg-purple-500/10 p-2 text-purple-400">
                              <BrainCircuit size={19} />
                            </div>
                            <div>
                              <p className="text-sm font-medium">{item.title}</p>
                              <p className="mt-1 text-xs leading-relaxed text-zinc-500">{item.body}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <AuthButtons />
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
