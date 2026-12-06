
"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  ChartNoAxesCombined,
  Users,
  BrainCircuit,
  ScanSearch,
  TrendingUp,
  Fingerprint,
  Database,
  Cpu,
  Activity,
  Settings,
  Search,
  Zap,
  X,
  ScrollText,
  Gauge,
  Webhook,
  FileBarChart2,
  HardDriveDownload,
  UserMinus,
  FlaskConical,
  ArrowLeftRight,
  Boxes,
  BadgeDollarSign,
  TerminalSquare,
  ShieldAlert,
  MessageSquareText,
  Bot,
  UsersRound,
  Flag,
  ClipboardCheck,
  CalendarClock,
  Radio,
  History,
  FolderOpen,
  Network,
  ActivitySquare,
  Beaker,
  GaugeCircle,
} from "lucide-react";
import type { SystemHealth } from "@/lib/system-health-schema";
import { usePreferencesStore } from "@/lib/stores/preferences";

const navigation = [
  {
    title: "WORKSPACE",
    items: [
      { name: "Overview", icon: LayoutDashboard, color: "#a855f7" },
      { name: "Products", icon: Package, color: "#a1a1aa" },
      { name: "Orders", icon: ShoppingBag, color: "#a3e635" },
      { name: "Analytics", icon: ChartNoAxesCombined, color: "#a1a1aa" },
      { name: "Customers", icon: Users, color: "#a1a1aa" },
    ],
  },
  {
    title: "ARTIFICIAL INTELLIGENCE",
    items: [
      { name: "AI Recommendations", icon: BrainCircuit, color: "#c084fc" },
      { name: "Visual Search", icon: ScanSearch, color: "#38bdf8" },
      { name: "Demand Forecast", icon: TrendingUp, color: "#a3e635" },
      { name: "Customer Insights", icon: Fingerprint, color: "#f59e0b" },
      { name: "Churn Prediction", icon: UserMinus, color: "#f472b6" },
      { name: "Fraud Detection", icon: ShieldAlert, color: "#fb7185" },
      { name: "Sentiment Analysis", icon: MessageSquareText, color: "#38bdf8" },
      { name: "AutoML Studio", icon: Bot, color: "#a3e635" },
      { name: "Training Studio", icon: FlaskConical, color: "#c084fc" },
      { name: "AI Model Studio", icon: BrainCircuit, color: "#a855f7" },
      { name: "AI Dynamic Pricing", icon: BadgeDollarSign, color: "#a3e635" },
      { name: "Smart Inventory Management", icon: Boxes, color: "#38bdf8" },
      { name: "AI Data Studio", icon: Database, color: "#c084fc" },
      { name: "Neural Network Builder", icon: Network, color: "#a855f7" },
      { name: "Model Drift Lab", icon: ActivitySquare, color: "#fb7185" },
      { name: "Recommendation Lab", icon: Beaker, color: "#a3e635" },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      { name: "Datasets", icon: Database, color: "#a1a1aa" },
      { name: "AI Models", icon: Cpu, color: "#a1a1aa" },
      { name: "Database Center", icon: Database, color: "#a855f7" },
      { name: "Data Exchange", icon: ArrowLeftRight, color: "#a3e635" },
      { name: "Search Engine", icon: Search, color: "#38bdf8" },
      { name: "Audit Logs", icon: ScrollText, color: "#a1a1aa" },
      { name: "System Monitoring", icon: Gauge, color: "#a855f7" },
      { name: "Developer Control Center", icon: TerminalSquare, color: "#a3e635" },
      { name: "Team Workspace", icon: UsersRound, color: "#c084fc" },
      { name: "Feature Flags", icon: Flag, color: "#a3e635" },
      { name: "QA Dashboard", icon: ClipboardCheck, color: "#38bdf8" },
      { name: "Task Scheduler", icon: CalendarClock, color: "#a855f7" },
      { name: "Event Bus", icon: Radio, color: "#c084fc" },
      { name: "Schema History", icon: History, color: "#38bdf8" },
      { name: "File Manager", icon: FolderOpen, color: "#a3e635" },
      { name: "Resource Manager", icon: GaugeCircle, color: "#a855f7" },
      { name: "Webhooks", icon: Webhook, color: "#c084fc" },
      { name: "Reports Center", icon: FileBarChart2, color: "#a3e635" },
      { name: "Backups", icon: HardDriveDownload, color: "#38bdf8" },
      { name: "System Health", icon: Activity, color: "#a1a1aa" },
      { name: "Settings", icon: Settings, color: "#a1a1aa" },
    ],
  },
];

interface SidebarProps {
  user: { name: string; email: string } | null;
  apiOnline: boolean | null;
  systemHealth: SystemHealth | null;
  activePage: string;
  onNavigate: (page: string) => void;
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({
  user,
  apiOnline,
  systemHealth,
  activePage,
  onNavigate,
  open,
  onClose,
}: SidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const sidebarMode = usePreferencesStore((state) => state.preferences.sidebarMode) ?? "expanded";
  const compact = sidebarMode === "compact" || sidebarMode === "collapsed";

  const searchResults = navigation
    .flatMap((group) => group.items)
    .filter((item) => item.name.toLowerCase().includes(query.toLowerCase()));

  const serviceRows = [
    { name: "Next.js API", online: apiOnline },
    { name: "PostgreSQL", online: systemHealth ? systemHealth.database === "online" : null },
    { name: "Python AI", online: systemHealth ? systemHealth.aiEngine === "online" : null },
  ];

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSearchOpen(false);
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function navigate(page: string) {
    onNavigate(page);
    onClose();
    setSearchOpen(false);
    setQuery("");
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.button
            type="button"
            aria-label="Close navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed bottom-0 left-[min(280px,92vw)] right-0 z-40 bg-black/70 backdrop-blur-sm"
            style={{ top: "var(--nc-header-offset, 72px)" }}
          />
        )}
      </AnimatePresence>

      <motion.aside
        role="complementary"
        aria-label="Workspace navigation"
        aria-hidden={!open}
        initial={false}
        animate={{ x: open ? 0 : "-100%" }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className={`nc-glass-strong fixed bottom-0 left-0 z-50 flex flex-col border-r border-white/10 ${
          compact ? "w-[min(220px,88vw)]" : "w-[min(280px,92vw)]"
        } ${open ? "pointer-events-auto" : "pointer-events-none"}`}
        style={{ top: "var(--nc-header-offset, 72px)" }}
      >
        <div className="flex min-h-[72px] items-center justify-between gap-3 border-b border-white/10 px-4">
          <motion.p
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-xs font-semibold uppercase tracking-[0.2em] text-purple-400"
          >
            Workspace
          </motion.p>
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={onClose}
            className="nc-btn nc-control border-0 p-2 text-zinc-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-3 py-4">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Quick search"
            className="nc-control flex w-full items-center gap-3 p-3 text-zinc-400 hover:text-white"
          >
            <Search size={18} className="shrink-0" />
            <span className="flex-1 text-left text-xs">Quick search</span>
            <kbd className="rounded-[8px] border border-white/10 px-1.5 py-1 text-[10px]">
              Ctrl K
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 pb-4">
          {navigation.map((group) => (
            <div key={group.title}>
              <p className="mb-3 px-3 text-[10px] font-semibold tracking-widest text-zinc-500">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.name;
                  return (
                    <motion.button
                      key={item.name}
                      title={item.name}
                      aria-current={active ? "page" : undefined}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => navigate(item.name)}
                      className={`nc-btn nc-control relative flex w-full items-center gap-3 border px-3 py-3 text-left text-sm transition-colors ${
                        active
                          ? "border-purple-500/35 bg-purple-500/15 text-purple-300 shadow-[0_0_20px_rgba(168,85,247,0.15)]"
                          : "border-transparent text-zinc-400 hover:border-white/5 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-indicator"
                          className="absolute left-0 h-6 w-[3px] rounded-r-full bg-purple-400 shadow-[0_0_12px_#a855f7]"
                        />
                      )}
                      <Icon
                        size={19}
                        className="shrink-0"
                        style={{ color: active ? "#c084fc" : item.color }}
                      />
                      <span className="flex-1 whitespace-nowrap">{item.name}</span>
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-purple-400 shadow-[0_0_10px_#a855f7]" />
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-2.5">
          <div className="nc-card border-purple-500/20 bg-purple-500/5 p-2.5">
            <div className="flex items-center gap-2">
              <Zap size={16} className="shrink-0 text-purple-400" />
              <span className="text-xs font-semibold">Local AI Engine</span>
            </div>
            <div className="mt-2 space-y-1.5">
              {serviceRows.map(({ name, online }) => (
                <div key={name} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-zinc-400">{name}</span>
                  <span
                    className={`flex items-center gap-1.5 ${online === null ? "text-zinc-500" : online ? "text-lime-300" : "text-amber-300"}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${online === null ? "bg-zinc-500" : online ? "bg-lime-400 shadow-[0_0_6px_#a3e635]" : "bg-amber-400"}`}
                    />
                    {online === null ? "Checking" : online ? "Online" : "Offline"}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] leading-snug text-zinc-500">
              Local models; no paid AI API keys.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-white/10 p-3">
          <div className="nc-control flex h-10 w-10 shrink-0 items-center justify-center border-0 bg-gradient-to-br from-purple-500 to-blue-600 font-bold shadow-md shadow-purple-500/20">
            {user?.name.trim().charAt(0).toUpperCase() || "G"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold" title={user?.name ?? "Guest access"}>
              {user?.name ?? "Guest access"}
            </p>
            <p className="truncate text-xs text-zinc-500" title={user?.email ?? "Demo workspace"}>
              {user?.email ?? "Demo workspace"}
            </p>
          </div>
        </div>
      </motion.aside>

      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-start justify-center bg-black/75 px-4 pt-[15vh] backdrop-blur-md"
            onClick={() => setSearchOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Quick search"
              initial={{ opacity: 0, scale: 0.95, y: -15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(event) => event.stopPropagation()}
              className="nc-gradient-border w-full max-w-lg overflow-hidden shadow-2xl"
            >
              <div className="nc-gradient-border-inner overflow-hidden">
                <div className="flex items-center gap-3 border-b border-white/10 p-4">
                  <Search size={21} className="text-purple-400" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search NEUROCART..."
                    aria-label="Search navigation"
                    className="w-full bg-transparent text-sm text-white outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Close search"
                    onClick={() => setSearchOpen(false)}
                    className="nc-btn rounded-[8px] border border-white/10 px-2 py-1 text-xs text-zinc-500"
                  >
                    ESC
                  </button>
                </div>
                <div className="max-h-[50vh] space-y-1 overflow-y-auto p-3">
                  {searchResults.map((item) => {
                    const Icon = item.icon;
                    return (
                      <motion.button
                        key={item.name}
                        whileHover={{ x: 4 }}
                        onClick={() => navigate(item.name)}
                        className="nc-btn nc-control flex w-full items-center gap-3 p-3 text-left text-sm text-zinc-300 hover:bg-purple-500/10 hover:text-purple-300"
                      >
                        <Icon size={19} style={{ color: item.color }} />
                        {item.name}
                      </motion.button>
                    );
                  })}
                  {searchResults.length === 0 && (
                    <p className="p-6 text-center text-sm text-zinc-500">No results found.</p>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
