"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Bot,
  Boxes,
  DollarSign,
  Package,
  ShoppingCart,
  Sparkles,
  Users,
} from "lucide-react";
import type { DashboardOverview, DashboardRange } from "@/lib/dashboard-types";
import type { SystemHealth } from "@/lib/dashboard-types";
import { springSnappy } from "@/lib/motion";

const ranges: DashboardRange[] = [7, 30, 90];

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}

export default function BusinessOverview({
  initial,
  health,
  onNavigate,
}: {
  initial: DashboardOverview;
  health: SystemHealth | null;
  onNavigate: (page: string) => void;
}) {
  const reduced = useReducedMotion();
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const empty = data.orderSeries.every((point) => point.revenue === 0 && point.orders === 0);

  async function selectRange(range: DashboardRange) {
    if (range === data.rangeDays || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/dashboard?range=${range}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load this range.");
      setData(await response.json());
    } catch {
      setError("Unable to refresh analytics. The previous range is still shown.");
    } finally {
      setLoading(false);
    }
  }

  const cards = [
    { title: "Total Revenue", value: money(data.totalRevenue, data.currency), icon: DollarSign, color: "#A3E635" },
    { title: "Total Products", value: data.totalProducts.toLocaleString(), icon: Package, color: "#8B5CF6" },
    { title: "Total Orders", value: data.totalOrders.toLocaleString(), icon: ShoppingCart, color: "#A3E635" },
    { title: "Active Customers", value: data.activeCustomers.toLocaleString(), icon: Users, color: "#8B5CF6" },
    { title: "Inventory Units", value: data.inventoryUnits.toLocaleString(), icon: Boxes, color: "#F5C451" },
    { title: "AI Predictions", value: data.aiPredictions.toLocaleString(), icon: Sparkles, color: "#8B5CF6" },
  ];

  return (
    <section aria-label="Business overview" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="nc-heading text-base font-semibold sm:text-lg">
          <span className="text-[#A3E635]">NEUROCART</span>
          <span className="text-zinc-300"> — Business Overview</span>
        </h2>
        <span className="text-xs text-zinc-500">Live account data</span>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {cards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.article
              key={card.title}
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={reduced ? undefined : { y: -2 }}
              transition={reduced ? { duration: 0 } : { ...springSnappy, delay: index * 0.03 }}
              className="nc-card rounded-[16px] p-4"
            >
              {loading ? (
                <div className="space-y-3" aria-hidden>
                  <div className="h-8 w-8 animate-pulse rounded-[12px] bg-white/10" />
                  <div className="h-3 w-20 animate-pulse rounded bg-white/10" />
                  <div className="h-7 w-16 animate-pulse rounded bg-white/10" />
                </div>
              ) : (
                <>
                  <Icon size={18} style={{ color: card.color }} aria-hidden />
                  <p className="mt-3 text-xs font-medium text-zinc-400">{card.title}</p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-white">{card.value}</p>
                </>
              )}
            </motion.article>
          );
        })}
      </div>

      <div className="nc-card rounded-[16px] p-4 md:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Revenue Analytics</h3>
          <div className="nc-control flex rounded-[12px] p-1 text-xs" role="group" aria-label="Analytics range">
            {ranges.map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={data.rangeDays === range}
                onClick={() => void selectRange(range)}
                className={`rounded-[12px] px-2.5 py-1 transition ${data.rangeDays === range ? "bg-[#8B5CF6] text-white shadow-[0_0_16px_rgba(139,92,246,0.35)]" : "text-zinc-400 hover:text-white"}`}
              >
                {range}D
              </button>
            ))}
          </div>
        </div>
        <div className="h-[220px] min-w-0 md:h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.orderSeries}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#ffffff14" strokeDasharray="4 6" vertical={false} />
              <XAxis dataKey="day" stroke="#71717a" axisLine={false} tickLine={false} fontSize={11} interval="preserveStartEnd" />
              <YAxis hide />
              <Tooltip
                contentStyle={{
                  background: "rgba(12,12,20,0.82)",
                  border: "1px solid rgba(255,255,255,0.14)",
                  borderRadius: 12,
                  backdropFilter: "blur(24px) saturate(160%)",
                  WebkitBackdropFilter: "blur(24px) saturate(160%)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)",
                }}
                formatter={(value) => money(Number(value ?? 0), data.currency)}
              />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#8B5CF6" strokeWidth={2.25} fill="url(#revenueFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {empty && <p className="mt-2 text-xs text-zinc-500">Waiting for sales data</p>}
        {error && <p className="mt-2 text-xs text-red-300" role="alert">{error}</p>}
      </div>

      <div className="grid gap-3 lg:grid-cols-2 min-[1920px]:grid-cols-4">
        <div className="nc-card rounded-[16px] p-4">
          <h3 className="text-sm font-semibold tracking-tight text-white">Recent Orders</h3>
          {data.recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">No orders yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.recentOrders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 rounded-[12px] bg-white/5 px-3 py-2">
                  <span className="min-w-0 truncate">{order.orderNumber} · {order.customerName}</span>
                  <span className="shrink-0 text-zinc-300">{money(order.total, order.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="nc-card rounded-[16px] p-4">
          <h3 className="text-sm font-semibold tracking-tight text-white">Top Products</h3>
          {data.topProducts.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">No product sales in this range.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.topProducts.map((product) => (
                <li key={product.name} className="flex items-center justify-between gap-3 rounded-[12px] bg-white/5 px-3 py-2">
                  <span className="min-w-0 truncate">{product.name}</span>
                  <span className="shrink-0 text-[#A3E635]">{product.units} sold</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="nc-card rounded-[16px] p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-white"><Bot size={16} className="text-[#8B5CF6]" /> AI Insights</h3>
          <ul className="mt-3 space-y-2 text-sm text-zinc-300">
            <li>Demand forecasting</li>
            <li>Customer segmentation</li>
            <li>Smart recommendations</li>
            <li className="text-zinc-500">{data.aiPredictions} active products ready to score</li>
          </ul>
        </div>
        <div className="nc-card rounded-[16px] p-4">
          <h3 className="text-sm font-semibold tracking-tight text-white">System Health</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {[
              ["Backend API", health ? "Online" : "Checking"],
              ["PostgreSQL", health?.database === "online" ? "Online" : "Offline"],
              ["AI Engine", health?.aiEngine === "online" ? "Online" : "Offline"],
            ].map(([label, state]) => (
              <li key={label} className="flex items-center justify-between">
                <span className="text-zinc-300">{label}</span>
                <span className={state === "Online" ? "text-[#A3E635]" : "text-zinc-500"}>{state}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="nc-card rounded-[16px] p-4">
        <h3 className="text-sm font-semibold tracking-tight text-white">Quick Actions</h3>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["+ Add Product", "Products"],
            ["+ Create Order", "Orders"],
            ["+ Add Customer", "Customers"],
            ["Run AI Analysis", "AI Recommendations"],
          ].map(([label, page]) => (
            <motion.button
              key={label}
              type="button"
              whileHover={reduced ? undefined : { scale: 1.02 }}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={() => onNavigate(page)}
              className="nc-btn nc-btn-ghost border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-2.5 text-sm text-zinc-100 hover:bg-[#8B5CF6]/25"
            >
              {label}
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  );
}
