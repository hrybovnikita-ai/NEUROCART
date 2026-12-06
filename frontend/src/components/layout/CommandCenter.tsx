"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Package,
  Search,
  ShoppingBag,
  Users,
  LayoutDashboard,
  Settings,
  BrainCircuit,
} from "lucide-react";
import { usePreferencesStore } from "@/lib/stores/preferences";
import { workspacePages } from "@/lib/workspace-pages";

type SearchHit = {
  id: string;
  type: "product" | "customer" | "order";
  title: string;
  subtitle: string;
  score: number;
};

const quickNav = [
  { label: "Overview", page: "Overview", icon: LayoutDashboard },
  { label: "Products", page: "Products", icon: Package },
  { label: "Orders", page: "Orders", icon: ShoppingBag },
  { label: "Customers", page: "Customers", icon: Users },
  { label: "AI Recommendations", page: "AI Recommendations", icon: BrainCircuit },
  { label: "Settings", page: "Settings", icon: Settings },
];

export default function CommandCenter({
  onNavigate,
}: {
  onNavigate: (page: string) => void;
}) {
  const reduced = useReducedMotion();
  const open = usePreferencesStore((state) => state.commandOpen);
  const setCommandOpen = usePreferencesStore((state) => state.setCommandOpen);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  const inputRef = useRef<HTMLInputElement | null>(null);
  if (!open && wasOpen) {
    setWasOpen(false);
    setQuery("");
    setHits([]);
    setActiveIndex(0);
    setLoading(false);
  } else if (open && !wasOpen) {
    setWasOpen(true);
  }
  const searchQuery = query.trim();
  if (open && searchQuery.length < 2 && (hits.length > 0 || loading)) {
    setHits([]);
    setLoading(false);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(!usePreferencesStore.getState().commandOpen);
      }
      if (event.key === "Escape") setCommandOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCommandOpen]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      void (async () => {
        try {
          const response = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=12`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) throw new Error("search failed");
          const body = (await response.json()) as { items: SearchHit[] };
          setHits(body.items ?? []);
          setActiveIndex(0);
        } catch {
          if (!controller.signal.aborted) setHits([]);
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      })();
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const navMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = q
      ? workspacePages.filter((page) => page.toLowerCase().includes(q)).slice(0, 8)
      : quickNav.map((item) => item.page);
    return pages;
  }, [query]);

  const rows = useMemo(() => {
    const navRows = navMatches.map((page) => ({
      key: `nav-${page}`,
      kind: "nav" as const,
      title: page,
      subtitle: "Go to workspace",
      page,
    }));
    const hitRows = hits.map((hit) => ({
      key: `${hit.type}-${hit.id}`,
      kind: "hit" as const,
      title: hit.title,
      subtitle: `${hit.type} · ${hit.subtitle}`,
      page:
        hit.type === "product"
          ? "Products"
          : hit.type === "customer"
            ? "Customers"
            : "Orders",
    }));
    return [...navRows, ...hitRows];
  }, [hits, navMatches]);

  function choose(index: number) {
    const row = rows[index];
    if (!row) return;
    onNavigate(row.page);
    setCommandOpen(false);
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[140] flex items-start justify-center bg-black/55 px-3 pt-[12vh] backdrop-blur-sm sm:px-4"
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduced ? undefined : { opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCommandOpen(false);
          }}
        >
          <motion.div
            role="dialog"
            aria-label="Command Center"
            initial={reduced ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
            className="nc-dropdown w-full max-w-2xl overflow-hidden border-purple-500/25 p-0"
            style={{ borderRadius: 15 }}
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
              <Search size={18} className="text-purple-300" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setActiveIndex((index) => Math.min(rows.length - 1, index + 1));
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setActiveIndex((index) => Math.max(0, index - 1));
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    choose(activeIndex);
                  }
                }}
                placeholder="Search products, customers, orders, or jump to a page…"
                className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
              />
              <kbd className="rounded-[8px] border border-white/15 px-1.5 py-0.5 text-[10px] text-zinc-400">Esc</kbd>
            </div>

            <div className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
              {loading && <p className="px-3 py-2 text-xs text-zinc-500">Searching PostgreSQL…</p>}
              {!loading && rows.length === 0 && (
                <p className="px-3 py-6 text-center text-sm text-zinc-500">
                  {query.trim().length < 2 ? "Type to search or pick a quick destination." : "No matches found."}
                </p>
              )}
              {rows.map((row, index) => {
                const Icon = row.kind === "hit"
                  ? row.subtitle.startsWith("product")
                    ? Package
                    : row.subtitle.startsWith("customer")
                      ? Users
                      : ShoppingBag
                  : quickNav.find((item) => item.page === row.page)?.icon ?? ArrowRight;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(index)}
                    className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left ${
                      index === activeIndex ? "bg-purple-500/20 text-white" : "text-zinc-300 hover:bg-white/5"
                    }`}
                  >
                    <Icon size={16} className="shrink-0 text-purple-300" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{row.title}</span>
                      <span className="block truncate text-xs text-zinc-500">{row.subtitle}</span>
                    </span>
                    <ArrowRight size={14} className="shrink-0 opacity-60" />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 px-4 py-2 text-[11px] text-zinc-500">
              <span>↑↓ navigate</span>
              <span>↵ open</span>
              <span>esc close</span>
              <span className="ml-auto">Ctrl/⌘ + K</span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
