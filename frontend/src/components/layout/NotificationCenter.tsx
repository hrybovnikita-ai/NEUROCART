"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell, Bot, Info, ShieldAlert, Sparkles } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  kind: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

const categories = [
  { id: "all", label: "All" },
  { id: "ai", label: "AI" },
  { id: "security", label: "Security" },
  { id: "system", label: "System" },
] as const;

function kindIcon(kind: string) {
  if (kind.includes("ai") || kind.includes("predict") || kind.includes("welcome")) return Bot;
  if (kind.includes("security") || kind.includes("login")) return ShieldAlert;
  if (kind.includes("alert")) return Sparkles;
  return Info;
}

function categoryOf(kind: string) {
  if (kind.includes("ai") || kind.includes("predict") || kind.includes("welcome")) return "ai";
  if (kind.includes("security") || kind.includes("login")) return "security";
  return "system";
}

export default function NotificationCenter({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  const reduced = useReducedMotion();
  const { data: session } = authClient.useSession();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [category, setCategory] = useState<(typeof categories)[number]["id"]>("all");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/notifications?page=1&limit=1", { cache: "no-store" });
        if (!response.ok) return;
        const body = (await response.json()) as { unread: number };
        if (active) setUnread(body.unread);
      } catch {
        /* keep badge */
      }
    })();
    return () => {
      active = false;
    };
  }, [session?.user]);

  useEffect(() => {
    if (!session?.user || !open) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      void (async () => {
        try {
          const response = await fetch("/api/notifications?page=1&limit=24", { cache: "no-store" });
          if (!response.ok) return;
          const body = (await response.json()) as { items: NotificationItem[]; unread: number };
          if (active) {
            setItems(body.items);
            setUnread(body.unread);
          }
        } catch {
          /* keep previous */
        } finally {
          if (active) setLoading(false);
        }
      })();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [session?.user, open]);

  const filtered = useMemo(
    () => (category === "all" ? items : items.filter((item) => categoryOf(item.kind) === category)),
    [category, items],
  );

  async function markAllRead() {
    const response = await fetch("/api/notifications", { method: "POST" });
    if (!response.ok) return;
    setUnread(0);
    setItems((rows) => rows.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
  }

  async function markOne(id: string) {
    const response = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    if (!response.ok) return;
    setItems((rows) =>
      rows.map((item) => (item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item)),
    );
    setUnread((count) => Math.max(0, count - 1));
  }

  return (
    <div className="relative">
      <motion.button
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        whileHover={reduced ? undefined : { scale: 1.06 }}
        whileTap={reduced ? undefined : { scale: 0.92 }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 28 }}
        onClick={onToggle}
        className="nc-control nc-btn nc-btn-icon nc-glow-hover relative p-2.5 sm:p-3"
        style={{ borderRadius: 12 }}
      >
        <Bell size={19} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-purple-500 px-1 text-[10px] font-semibold text-white shadow-[0_0_10px_#a855f7]">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: reduced ? 0 : 0.22 }}
            className="nc-dropdown absolute right-0 top-14 z-50 w-[min(92vw,360px)] overflow-hidden p-3"
            style={{ borderRadius: 15 }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-semibold">Notifications</h3>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-purple-500/10 px-2 py-1 text-xs text-purple-300">{unread} new</span>
                {session?.user && unread > 0 && (
                  <button type="button" onClick={() => void markAllRead()} className="text-[11px] text-[#A3E635]">
                    Mark all read
                  </button>
                )}
              </div>
            </div>

            <div className="mb-3 flex gap-1 overflow-x-auto">
              {categories.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={`shrink-0 rounded-[25px] px-2.5 py-1 text-[11px] ${
                    category === item.id
                      ? "bg-purple-500/25 text-purple-100"
                      : "bg-white/5 text-zinc-400 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {!session?.user ? (
              <p className="text-sm text-zinc-400">Sign in to load account notifications.</p>
            ) : loading ? (
              <div className="space-y-2" aria-hidden>
                {[0, 1, 2].map((row) => (
                  <div key={row} className="h-16 animate-pulse rounded-[12px] bg-white/5" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-400">No notifications in this category.</p>
            ) : (
              <div className="nc-hide-scrollbar max-h-80 space-y-2 overflow-y-auto">
                {filtered.map((item, index) => {
                  const Icon = kindIcon(item.kind);
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      initial={reduced ? false : { opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: reduced ? 0 : index * 0.03 }}
                      onClick={() => void markOne(item.id)}
                      className={`nc-card flex w-full items-start gap-3 border-white/5 p-3 text-left ${
                        item.readAt ? "bg-white/[0.02]" : "bg-purple-500/[0.08]"
                      }`}
                      style={{ borderRadius: 15 }}
                    >
                      <div className="nc-control border-0 bg-purple-500/10 p-2 text-purple-300">
                        <Icon size={16} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{item.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500">{item.body}</p>
                        <p className="mt-1 text-[10px] uppercase tracking-wide text-zinc-600">
                          {categoryOf(item.kind)} · {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
