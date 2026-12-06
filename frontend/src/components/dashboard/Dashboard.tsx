"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import Sidebar from "@/components/layout/Sidebar";
import TopNavbar from "@/components/layout/TopNavbar";
import HeroSection from "@/components/landing/HeroSection";
import type { DashboardOverview } from "@/lib/dashboard-types";
import ModuleWorkspace from "@/components/dashboard/ModuleWorkspace";
import BusinessOverview from "@/components/dashboard/BusinessOverview";
import CommerceWorkspace from "@/components/dashboard/CommerceWorkspace";
import LandingSections from "@/components/landing/LandingSections";
import Footer from "@/components/landing/Footer";
import CommandCenter from "@/components/layout/CommandCenter";
import ProductTour from "@/components/onboarding/ProductTour";
import PwaRegister from "@/components/pwa/PwaRegister";
import { systemHealthSchema, type SystemHealth } from "@/lib/system-health-schema";
import { usePreferencesStore } from "@/lib/stores/preferences";
import { isWorkspacePage, type WorkspacePage } from "@/lib/workspace-pages";

import {
  BrainCircuit,
  Package,
  ShoppingBag,
  ScanSearch,
  TrendingUp,
  Users,
  Search,
  ArrowUpRight,
  Activity,
  Database,
  LayoutDashboard,
  ChartNoAxesCombined,
  Cpu,
  Settings,
  Fingerprint,
} from "lucide-react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// ==========================================
// STATISTICS
// ==========================================

const statistics = [
  {
    title: "Total Products",
    value: "2,845",
    change: "+12.5%",
    icon: Package,
    color: "#a855f7",
  },
  {
    title: "AI Recommendations",
    value: "18,429",
    change: "+24.8%",
    icon: BrainCircuit,
    color: "#a3e635",
  },
  {
    title: "Active Customers",
    value: "8,392",
    change: "+8.2%",
    icon: Users,
    color: "#38bdf8",
  },
  {
    title: "Model Accuracy",
    value: "96.8%",
    change: "+3.4%",
    icon: Activity,
    color: "#f59e0b",
  },
];

// ==========================================
// CHART DATA
// ==========================================

const chartData = [
  { day: "Mon", actual: 2400, predicted: 2100 },
  { day: "Tue", actual: 3200, predicted: 2800 },
  { day: "Wed", actual: 2800, predicted: 3100 },
  { day: "Thu", actual: 4100, predicted: 3600 },
  { day: "Fri", actual: 3800, predicted: 4200 },
  { day: "Sat", actual: 5200, predicted: 4700 },
  { day: "Sun", actual: 6100, predicted: 5800 },
];

// ==========================================
// AI MODULES
// ==========================================

const modules = [
  {
    title: "AI Recommendations",
    description:
      "Generate personalized product recommendations using machine learning.",
    icon: BrainCircuit,
    technology: "PyTorch · Scikit-learn",
    color: "#a855f7",
  },
  {
    title: "Visual Search",
    description:
      "Discover similar products through intelligent image recognition.",
    icon: ScanSearch,
    technology: "PyTorch · Torchvision",
    color: "#38bdf8",
  },
  {
    title: "Demand Forecast",
    description:
      "Predict future product demand using historical sales data.",
    icon: TrendingUp,
    technology: "Keras · Pandas",
    color: "#a3e635",
  },
  {
    title: "Customer Insights",
    description:
      "Understand customer preferences and purchasing behavior.",
    icon: Fingerprint,
    technology: "Scikit-learn · NumPy",
    color: "#f59e0b",
  },
];

// ==========================================
// PAGE CONFIGURATION
// ==========================================

const pageConfig = {
  Orders: { icon: ShoppingBag, description: "Manage orders and inventory.", color: "#a3e635" },
  Overview: {
    icon: LayoutDashboard,
    description: "Your intelligent commerce dashboard.",
    color: "#a855f7",
  },
  Products: {
    icon: Package,
    description: "Manage your product catalog and inventory.",
    color: "#a855f7",
  },
  Analytics: {
    icon: ChartNoAxesCombined,
    description: "Explore business performance and advanced analytics.",
    color: "#38bdf8",
  },
  Customers: {
    icon: Users,
    description: "Manage customers and purchasing behavior.",
    color: "#a3e635",
  },
  "AI Recommendations": {
    icon: BrainCircuit,
    description: "Generate intelligent personalized recommendations.",
    color: "#a855f7",
  },
  "Visual Search": {
    icon: ScanSearch,
    description: "Find similar products using computer vision.",
    color: "#38bdf8",
  },
  "Demand Forecast": {
    icon: TrendingUp,
    description: "Predict future demand using machine learning.",
    color: "#a3e635",
  },
  "Customer Insights": {
    icon: Fingerprint,
    description: "Discover customer preferences and behavioral patterns.",
    color: "#f59e0b",
  },
  Datasets: {
    icon: Database,
    description: "Manage datasets for machine learning and AI training.",
    color: "#38bdf8",
  },
  "AI Models": {
    icon: Cpu,
    description: "Manage local artificial intelligence models.",
    color: "#a855f7",
  },
  "System Health": {
    icon: Activity,
    description: "Monitor backend services and system performance.",
    color: "#a3e635",
  },
  "Database Center": {
    icon: Database,
    description: "Inspect PostgreSQL health, cache metrics, backups, and data exchange.",
    color: "#a855f7",
  },
  "Data Exchange": {
    icon: Database,
    description: "Import and export CSV, Excel, and JSON catalogs.",
    color: "#a3e635",
  },
  "Search Engine": {
    icon: Search,
    description: "PostgreSQL full-text and semantic search across commerce data.",
    color: "#38bdf8",
  },
  "Audit Logs": {
    icon: Activity,
    description: "Review immutable audit events across the workspace.",
    color: "#a1a1aa",
  },
  "System Monitoring": {
    icon: Activity,
    description: "Monitor APIs, cache, AI engine, jobs, and backups.",
    color: "#a855f7",
  },
  Webhooks: {
    icon: Activity,
    description: "Manage signed outbound webhook endpoints and deliveries.",
    color: "#c084fc",
  },
  "Reports Center": {
    icon: ChartNoAxesCombined,
    description: "Generate interactive PDF, Excel, CSV, and JSON reports.",
    color: "#a3e635",
  },
  Backups: {
    icon: Database,
    description: "Create logical backups and verify recovery checksums.",
    color: "#38bdf8",
  },
  "Churn Prediction": {
    icon: Fingerprint,
    description: "Score customer churn risk with a local PyTorch model.",
    color: "#f472b6",
  },
  "Fraud Detection": {
    icon: Fingerprint,
    description: "Local IsolationForest fraud scoring for workspace orders.",
    color: "#fb7185",
  },
  "Sentiment Analysis": {
    icon: Fingerprint,
    description: "Local lexicon sentiment analysis for feedback and notes.",
    color: "#38bdf8",
  },
  "AutoML Studio": {
    icon: Cpu,
    description: "Automated local model training, evaluation, and comparison.",
    color: "#a3e635",
  },
  "Team Workspace": {
    icon: Users,
    description: "Invite members with roles and workspace isolation.",
    color: "#c084fc",
  },
  "Feature Flags": {
    icon: Settings,
    description: "Toggle advanced modules and gradual rollouts.",
    color: "#a3e635",
  },
  "QA Dashboard": {
    icon: Activity,
    description: "Automated readiness signals across RBAC, flags, and health.",
    color: "#38bdf8",
  },
  "Training Studio": {
    icon: Cpu,
    description: "Run local model training experiments and track metrics.",
    color: "#c084fc",
  },
  "AI Model Studio": {
    icon: Cpu,
    description: "Train, evaluate, chart Accuracy/Loss, and version local models.",
    color: "#a855f7",
  },
  "AI Dynamic Pricing": {
    icon: TrendingUp,
    description: "Analyze demand elasticity and optimize prices for profit.",
    color: "#a3e635",
  },
  "Smart Inventory Management": {
    icon: Package,
    description: "Monitor stock, predict shortages, and send reorder alerts.",
    color: "#38bdf8",
  },
  "AI Data Studio": {
    icon: Database,
    description: "Import CSV/JSON/Excel, clean data, and prepare training sets.",
    color: "#c084fc",
  },
  "Developer Control Center": {
    icon: Activity,
    description: "CPU, RAM, API latency, PostgreSQL, Redis, and AI Engine status.",
    color: "#a3e635",
  },
  Settings: {
    icon: Settings,
    description: "Configure your NEUROCART workspace.",
    color: "#a1a1aa",
  },
};

const technologies = [
  "Next.js",
  "TypeScript",
  "React",
  "Tailwind CSS",
  "Framer Motion",
  "Python",
  "Prisma",
  "Better Auth",
  "PyTorch",
  "Torchvision",
  "Keras",
  "Pandas",
  "NumPy",
  "Scikit-learn",
  "PostgreSQL",
  "Docker",
];

// ==========================================
// HOME COMPONENT
// ==========================================

export default function Dashboard({
  user,
  overview,
  googleOAuthEnabled = false,
}: {
  user: { name: string; email: string } | null;
  overview: DashboardOverview | null;
  googleOAuthEnabled?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pageFromUrl = searchParams.get("page");
  const urlPage: WorkspacePage =
    pageFromUrl && isWorkspacePage(pageFromUrl) ? pageFromUrl : "Overview";
  const [activePage, setActivePage] = useState<WorkspacePage>(urlPage);
  const [prevUrlPage, setPrevUrlPage] = useState(urlPage);
  if (urlPage !== prevUrlPage) {
    setPrevUrlPage(urlPage);
    setActivePage(urlPage);
  }
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [notificationsOpen, setNotificationsOpen] =
    useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);

  const hydratePreferences = usePreferencesStore((state) => state.hydrate);
  const resetPreferences = usePreferencesStore((state) => state.reset);
  const setProfileOpen = usePreferencesStore((state) => state.setProfileOpen);

  useEffect(() => {
    if (!user) {
      resetPreferences();
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/settings", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        hydratePreferences(await response.json());
      } catch {
        // Appearance sync is best-effort; Settings page remains authoritative.
      }
    })();
    return () => controller.abort();
  }, [hydratePreferences, resetPreferences, user]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function checkConnections() {
      try {
        const response = await fetch("/api/system/health", { cache: "no-store" });
        if (!response.ok) throw new Error("Health endpoint unavailable.");
        const health = systemHealthSchema.parse(await response.json());
        if (active) {
          setApiOnline(true);
          setSystemHealth(health);
        }
      } catch {
        if (active) setApiOnline(false);
      } finally {
        if (active) timer = setTimeout(checkConnections, 30_000);
      }
    }

    void checkConnections();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const filteredModules = modules.filter((module) =>
    `${module.title} ${module.description}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const currentPage =
    pageConfig[activePage as keyof typeof pageConfig] ??
    pageConfig.Overview;

  const PageIcon = currentPage.icon;
  const visibleStatistics = overview ? [
    { title: "Total Products", value: overview.totalProducts.toLocaleString(), change: "Live", icon: Package, color: "#a855f7" },
    { title: "Total Orders", value: overview.totalOrders.toLocaleString(), change: "Live", icon: ShoppingBag, color: "#a3e635" },
    { title: "Customers", value: overview.totalCustomers.toLocaleString(), change: "Live", icon: Users, color: "#38bdf8" },
    { title: "Inventory Units", value: overview.inventoryUnits.toLocaleString(), change: "Live", icon: Activity, color: "#f59e0b" },
  ] : statistics;
  const visibleChartData = overview
    ? overview.orderSeries.map(({ day, orders }) => ({ day, actual: orders }))
    : chartData;

  const workspaceHref = useMemo(() => {
    return (page: WorkspacePage) => {
      const params = new URLSearchParams(searchParams.toString());
      if (page === "Overview") params.delete("page");
      else params.set("page", page);
      const query = params.toString();
      const base = pathname === "/" && !user ? "/" : "/dashboard";
      return query ? `${base}?${query}` : base;
    };
  }, [pathname, searchParams, user]);

  function navigate(page: string) {
    if (!user && page !== "Overview") {
      setSidebarOpen(false);
      router.push("/sign-in");
      return;
    }

    const next = isWorkspacePage(page) ? page : "Overview";
    setActivePage(next);
    setSidebarOpen(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
    setSearch("");
    router.replace(workspaceHref(next), { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function requestAuth(mode: "signin" | "signup") {
    router.push(mode === "signup" ? "/sign-up" : "/sign-in");
  }

  return (
    <LayoutGroup id="neurocart-primary-nav">
    <div className="nc-mesh-bg min-h-screen text-white selection:bg-purple-500/30">

      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <motion.div
          animate={{ opacity: [0.4, 0.65, 0.4], scale: [1, 1.05, 1] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-purple-600/12 blur-[160px]"
        />
        <motion.div
          animate={{ opacity: [0.25, 0.45, 0.25] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          className="absolute bottom-0 right-0 h-[420px] w-[420px] rounded-full bg-lime-500/8 blur-[140px]"
        />
      </div>

      {/* ========================================== */}
      {/* SIDEBAR */}
      {/* ========================================== */}

      <Sidebar
        user={user}
        apiOnline={apiOnline}
        systemHealth={systemHealth}
        activePage={activePage}
        onNavigate={navigate}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* ========================================== */}
      {/* MAIN CONTENT */}
      {/* ========================================== */}

      <main className="relative min-w-0 w-full overflow-x-hidden">

        <CommandCenter onNavigate={navigate} />
        {user ? <ProductTour /> : null}
        <PwaRegister />

        <TopNavbar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          apiOnline={apiOnline}
          systemHealth={systemHealth}
          showConnectionBadges={activePage !== "Overview"}
          notificationsOpen={notificationsOpen}
          onToggleNotifications={() =>
            setNotificationsOpen((previous) => !previous)
          }
          onNavigate={navigate}
        />

        {activePage === "Overview" && (
          <div className="px-3 pb-0 pt-1 sm:px-4 md:px-6 min-[1920px]:px-10">
            <HeroSection
              apiOnline={apiOnline}
              systemHealth={systemHealth}
            />
          </div>
        )}

        {/* ========================================== */}
        {/* DASHBOARD CONTENT */}
        {/* ========================================== */}

        <div className="nc-page-shell space-y-5 p-4 pt-4 sm:p-5 sm:pt-5 md:px-8 md:pb-8 min-[1920px]:space-y-6">

          {/* Breadcrumbs */}

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span>Workspace</span>
            <span>/</span>

            <span className="font-medium text-purple-400">
              {activePage}
            </span>
          </div>

          {activePage === "Overview" && overview ? (
            <BusinessOverview initial={overview} health={systemHealth} onNavigate={navigate} />
          ) : null}

          {activePage === "Overview" && !overview ? (
            <>

              {/* ========================================== */}
              {/* STATISTICS */}
              {/* ========================================== */}

              <section>

                <div className="mb-5 flex items-center justify-between gap-3">

                  <h2 className="text-lg font-semibold md:text-xl">
                    Performance Overview
                  </h2>

                  <span className="shrink-0 text-xs text-zinc-500">
                    {overview ? "Live account data" : "Demo data"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">

                  {visibleStatistics.map((stat, index) => {
                    const Icon = stat.icon;

                    return (
                      <motion.div
                        key={stat.title}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        whileHover={{ y: -4 }}
                        className="nc-card p-5 hover:shadow-[0_0_28px_rgba(168,85,247,0.12)]"
                      >

                        <div className="mb-5 flex items-center justify-between">

                          <div
                            style={{
                              color: stat.color,
                              backgroundColor: `${stat.color}15`,
                            }}
                            className="nc-control p-3"
                          >
                            <Icon size={23} />
                          </div>

                          <span className="flex items-center gap-1 text-xs font-medium text-lime-400">
                            <ArrowUpRight size={14} />
                            {stat.change}
                          </span>
                        </div>

                        <p className="text-sm text-zinc-400">
                          {stat.title}
                        </p>

                        <h3 className="mt-2 text-3xl font-bold tracking-tight">
                          {stat.value}
                        </h3>
                      </motion.div>
                    );
                  })}
                </div>
              </section>

              {/* ========================================== */}
              {/* PREDICTIVE ANALYTICS */}
              {/* ========================================== */}

              <motion.section
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="nc-card min-w-0 p-5 md:p-7"
              >

                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

                  <div>
                    <h2 className="text-xl font-semibold">
                      {overview ? "Daily Orders" : "Predictive Analytics"}
                    </h2>

                    <p className="mt-1 text-sm text-zinc-500">
                      {overview
                        ? "Orders placed each day over the last seven days"
                        : "Example actual and predicted product demand"}
                    </p>
                  </div>

                  {/* Chart Legend */}

                  <div className="flex gap-4 text-xs text-zinc-400">

                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-purple-500" />
                      {overview ? "Orders" : "Actual"}
                    </span>

                    {!overview && (
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-lime-400" />
                        Predicted
                      </span>
                    )}
                  </div>
                </div>

                {/* Chart */}

                <div className="h-[260px] min-w-0 w-full md:h-[340px]">

                  <ResponsiveContainer width="100%" height="100%">

                    <AreaChart data={visibleChartData}>

                      <defs>

                        <linearGradient
                          id="purpleGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#a855f7"
                            stopOpacity={0.35}
                          />

                          <stop
                            offset="100%"
                            stopColor="#a855f7"
                            stopOpacity={0}
                          />
                        </linearGradient>

                        <linearGradient
                          id="limeGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#a3e635"
                            stopOpacity={0.2}
                          />

                          <stop
                            offset="100%"
                            stopColor="#a3e635"
                            stopOpacity={0}
                          />
                        </linearGradient>

                      </defs>

                      <CartesianGrid
                        stroke="#ffffff0a"
                        strokeDasharray="4 4"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="day"
                        stroke="#71717a"
                        axisLine={false}
                        tickLine={false}
                        fontSize={12}
                      />

                      <YAxis
                        stroke="#71717a"
                        axisLine={false}
                        tickLine={false}
                        fontSize={12}
                        width={45}
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#171721",
                          border: "1px solid #ffffff15",
                          borderRadius: "15px",
                          color: "#ffffff",
                        }}
                        labelStyle={{
                          color: "#ffffff",
                        }}
                      />

                      <Area
                        type="monotone"
                        dataKey="actual"
                        name={overview ? "Orders" : "Actual"}
                        stroke="#a855f7"
                        strokeWidth={3}
                        fill="url(#purpleGradient)"
                      />

                      {!overview && (
                        <Area
                          type="monotone"
                          dataKey="predicted"
                          name="Predicted"
                          stroke="#a3e635"
                          strokeWidth={2}
                          fill="url(#limeGradient)"
                        />
                      )}

                    </AreaChart>

                  </ResponsiveContainer>
                </div>
              </motion.section>

              {/* ========================================== */}
              {/* ARTIFICIAL INTELLIGENCE MODULES */}
              {/* ========================================== */}

              <section>

                <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">
                      Artificial Intelligence Modules
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      Use your account data with the local recommendation and visual-search models.
                    </p>
                  </div>
                  <div className="relative w-full sm:max-w-xs">
                    <Search
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
                    />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setActivePage("Overview");
                      }}
                      placeholder="Search AI modules..."
                      aria-label="Search AI modules"
                      className="nc-control w-full py-3 pl-11 pr-4 text-sm outline-none placeholder:text-zinc-600"
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">

                  {filteredModules.map((module, index) => {
                    const Icon = module.icon;

                    return (
                      <motion.button
                        key={module.title}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        whileHover={{ y: -5 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => navigate(module.title)}
                        className="nc-card group flex min-w-0 flex-col p-6 text-left hover:shadow-[0_0_24px_rgba(168,85,247,0.15)]"
                      >

                        <div
                          style={{
                            color: module.color,
                            backgroundColor: `${module.color}15`,
                          }}
                          className="nc-control mb-5 w-fit p-3"
                        >
                          <Icon size={26} />
                        </div>

                        <h3 className="mb-2 font-semibold">
                          {module.title}
                        </h3>

                        <p className="mb-5 text-sm leading-relaxed text-zinc-500">
                          {module.description}
                        </p>

                        <div className="mt-auto flex w-full items-center justify-between gap-2 border-t border-white/10 pt-4">

                          <span className="text-xs text-zinc-400">
                            {module.technology}
                          </span>

                          <ArrowUpRight
                            size={17}
                            className="shrink-0 text-zinc-500 transition group-hover:text-purple-400"
                          />
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {filteredModules.length === 0 && (
                  <div className="nc-card bg-white/[0.02] py-12 text-center">

                    <Search
                      size={32}
                      className="mx-auto mb-4 text-zinc-600"
                    />

                    <p className="text-sm text-zinc-500">
                      No matching AI modules found.
                    </p>

                    <button
                      onClick={() => setSearch("")}
                      className="mt-4 text-sm text-purple-400 hover:text-purple-300"
                    >
                      Clear search
                    </button>
                  </div>
                )}
              </section>

              {/* ========================================== */}
              {/* TECHNOLOGY STACK */}
              {/* ========================================== */}

              <section className="nc-card p-6">

                <div className="mb-5 flex items-center gap-3">

                  <Database
                    size={22}
                    className="text-purple-400"
                  />

                  <div>
                    <h2 className="text-lg font-semibold">
                      Technology Stack
                    </h2>

                    <p className="mt-1 text-xs text-zinc-500">
                      Technologies currently in use
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">

                  {technologies.map((technology) => (
                    <motion.span
                      key={technology}
                      whileHover={{ y: -2 }}
                      className="nc-control bg-white/5 px-4 py-2 text-xs text-zinc-300 hover:text-purple-300"
                    >
                      {technology}
                    </motion.span>
                  ))}
                </div>
              </section>

              <LandingSections
                isAuthenticated={Boolean(user)}
                onNavigate={navigate}
                onGetStarted={() => {
                  if (user) navigate("AI Recommendations");
                  else requestAuth("signup");
                }}
              />
            </>
          ) : null}

          {activePage !== "Overview" && (
          [
            "Products",
            "Orders",
            "Customers",
            "Demand Forecast",
            "Customer Insights",
            "Analytics",
            "AI Recommendations",
            "Visual Search",
            "Churn Prediction",
            "Fraud Detection",
            "Sentiment Analysis",
            "AutoML Studio",
            "Training Studio",
            "AI Model Studio",
            "AI Dynamic Pricing",
            "Smart Inventory Management",
            "AI Data Studio",
            "Developer Control Center",
            "Datasets",
            "System Health",
            "System Monitoring",
            "Database Center",
            "Data Exchange",
            "Search Engine",
            "Audit Logs",
            "Team Workspace",
            "Feature Flags",
            "QA Dashboard",
            "Webhooks",
            "Reports Center",
            "Backups",
            "AI Models",
            "Settings",
          ].includes(activePage) ? (
            activePage === "Products" || activePage === "Customers" || activePage === "Orders"
              ? <CommerceWorkspace key={activePage} kind={activePage} />
              : <ModuleWorkspace key={activePage} page={activePage} googleOAuthEnabled={googleOAuthEnabled} />
          ) : (

            /* ========================================== */
            /* MODULE PAGES */
            /* ========================================== */

            <motion.section
              key={activePage}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="nc-card relative flex min-h-[65vh] flex-col items-center justify-center overflow-hidden p-6 text-center md:p-8"
            >

              {/* Background Glow */}

              <div
                style={{
                  backgroundColor: `${currentPage.color}15`,
                }}
                className="pointer-events-none absolute h-[350px] w-[350px] rounded-full blur-[120px]"
              />

              <div className="relative z-10 flex flex-col items-center">

                {/* Module Icon */}

                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  style={{
                    color: currentPage.color,
                    backgroundColor: `${currentPage.color}15`,
                    borderColor: `${currentPage.color}30`,
                  }}
                  className="nc-card mb-6 border p-7"
                >
                  <PageIcon size={48} />
                </motion.div>

                {/* Development Status */}

                <div className="mb-5 flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/5 px-4 py-2 text-xs text-amber-400">

                  <span className="h-2 w-2 rounded-full bg-amber-400" />

                  Under Development
                </div>

                {/* Module Title */}

                <h2 className="text-3xl font-bold md:text-4xl">
                  {activePage}
                </h2>

                <p className="mt-4 max-w-lg text-sm leading-relaxed text-zinc-400 md:text-base">
                  {currentPage.description}
                </p>

                <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-500">
                  This module is currently under development.
                  Backend integration will be added in the next stages.
                </p>

                {/* Back Button */}

                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => navigate("Overview")}
                  className="nc-btn nc-btn-primary mt-8 flex items-center gap-3 px-6 py-3 text-sm font-medium"
                >
                  <LayoutDashboard size={18} />

                  Back to Dashboard
                </motion.button>
              </div>
            </motion.section>
          ))}

          {/* ========================================== */}
          {/* FOOTER */}
          {/* ========================================== */}

          <Footer onNavigate={navigate} />
        </div>
      </main>
    </div>
    </LayoutGroup>
  );
}

