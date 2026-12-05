"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-4"
    >
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
        <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
      </div>
      {children}
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[14px] border border-purple-500/20 bg-black/30 px-4 py-3">
      <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-medium text-lime-300">{value}</p>
    </div>
  );
}

export function AuditLogWorkspace() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<{
    items: Array<{ id: string; action: string; resource: string; createdAt: string }>;
    stats: { total: number; last7DaysByAction: Array<{ action: string; count: number }> };
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch("/api/audit", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) throw new Error("Unable to load audit logs.");
          return response.json();
        })
        .then(setData)
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Panel title="Audit Log System" subtitle="Immutable activity trail for imports, exports, AI, backups, and webhooks.">
      {loading && <p className="text-sm text-zinc-400">Loading audit trail…</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Total events" value={data.stats.total} />
            <Stat label="Recent actions" value={data.stats.last7DaysByAction.length} />
            <Stat label="Latest" value={data.items[0]?.action ?? "—"} />
          </div>
          <div className="overflow-hidden rounded-[14px] border border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-purple-500/10 text-xs uppercase tracking-wide text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Resource</th>
                  <th className="px-3 py-2">When</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className="border-t border-white/5 text-zinc-300">
                    <td className="px-3 py-2 text-lime-300">{item.action}</td>
                    <td className="px-3 py-2">{item.resource}</td>
                    <td className="px-3 py-2 text-zinc-500">{new Date(item.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Panel>
  );
}

export function MonitoringWorkspace() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    setError("");
    fetch("/api/system/monitoring", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Monitoring dashboard unavailable.");
        return response.json();
      })
      .then(setData)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const services = (data?.services ?? {}) as Record<string, string>;
  const cache = (data?.cache ?? {}) as Record<string, number | string>;
  const api = (data?.api ?? {}) as { requestsTotal?: number; errorRate?: number; routes?: Array<{ route: string; avgLatencyMs: number; errors: number }> };

  return (
    <Panel title="System Monitoring" subtitle="Live API latency, cache backend, AI engine, jobs, and backup pulse.">
      <button type="button" onClick={load} className="nc-btn-primary rounded-[13px] px-4 py-2 text-sm">
        Refresh
      </button>
      {loading && <p className="text-sm text-zinc-400">Collecting metrics…</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(services).map(([key, value]) => (
              <Stat key={key} label={key} value={value} />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="API requests" value={api.requestsTotal ?? 0} />
            <Stat label="Error rate" value={api.errorRate ?? 0} />
            <Stat label="Cache hit rate" value={cache.hitRate ?? 0} />
          </div>
          <div className="rounded-[14px] border border-white/10 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Top routes</p>
            <ul className="mt-3 space-y-2 text-sm text-zinc-300">
              {(api.routes ?? []).slice(0, 8).map((route) => (
                <li key={route.route} className="flex justify-between gap-3">
                  <span className="truncate">{route.route}</span>
                  <span className="text-lime-300">{route.avgLatencyMs}ms · {route.errors} err</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Panel>
  );
}

export function SearchWorkspace() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    engine: string;
    items: Array<{ id: string; type: string; title: string; subtitle: string; score: number; mode: string }>;
    capabilities?: Record<string, unknown>;
  } | null>(null);

  async function runSearch(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Search failed.");
      setResult(await response.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel title="PostgreSQL Search Engine" subtitle="Full-text, trigram-ready, and local semantic ranking over products, customers, and orders.">
      <form onSubmit={runSearch} className="flex flex-col gap-3 sm:flex-row">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search catalog, customers, orders…"
          className="flex-1 rounded-[13px] border border-purple-500/25 bg-black/40 px-4 py-3 text-sm outline-none focus:border-lime-400/50"
        />
        <button type="submit" className="nc-btn-primary rounded-[13px] px-5 py-3 text-sm" disabled={loading}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {result && (
        <>
          <p className="text-xs text-zinc-500">Engine: {result.engine}</p>
          <ul className="space-y-2">
            {result.items.map((item) => (
              <li key={`${item.type}-${item.id}`} className="rounded-[14px] border border-white/10 bg-black/25 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-white">{item.title}</p>
                  <span className="text-xs text-lime-300">{item.mode} · {item.score.toFixed(3)}</span>
                </div>
                <p className="mt-1 text-sm text-zinc-400">{item.type} · {item.subtitle}</p>
              </li>
            ))}
            {result.items.length === 0 && <p className="text-sm text-zinc-500">No matches.</p>}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function WebhooksWorkspace() {
  const [items, setItems] = useState<Array<{ id: string; name: string; url: string; events: string[]; isActive: boolean }>>([]);
  const [events, setEvents] = useState<string[]>([]);
  const [name, setName] = useState("Commerce hooks");
  const [url, setUrl] = useState("http://127.0.0.1:9999/hooks");
  const [selected, setSelected] = useState<string[]>(["product.created", "order.created"]);
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");

  async function reload() {
    const response = await fetch("/api/webhooks", { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load webhooks.");
    const body = await response.json();
    setItems(body.items ?? []);
    setEvents(body.supportedEvents ?? []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSecret("");
    try {
      const response = await fetch("/api/webhooks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, url, events: selected }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Create failed");
      setSecret(body.secret ?? "");
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Create failed");
    }
  }

  return (
    <Panel title="Webhook System" subtitle="Signed outbound events for product, order, report, backup, and AI workflows.">
      <form onSubmit={create} className="space-y-3 rounded-[14px] border border-purple-500/20 bg-black/25 p-4">
        <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-[12px] border border-white/10 bg-black/40 px-3 py-2 text-sm" />
        <input value={url} onChange={(e) => setUrl(e.target.value)} className="w-full rounded-[12px] border border-white/10 bg-black/40 px-3 py-2 text-sm" />
        <div className="flex flex-wrap gap-2">
          {events.map((eventName) => {
            const active = selected.includes(eventName);
            return (
              <button
                key={eventName}
                type="button"
                onClick={() =>
                  setSelected((prev) => (active ? prev.filter((item) => item !== eventName) : [...prev, eventName]))
                }
                className={`rounded-[12px] border px-3 py-1 text-xs ${active ? "border-lime-400/40 bg-lime-400/10 text-lime-300" : "border-white/10 text-zinc-400"}`}
              >
                {eventName}
              </button>
            );
          })}
        </div>
        <button type="submit" className="nc-btn-primary rounded-[13px] px-4 py-2 text-sm">Create webhook</button>
      </form>
      {secret && <p className="text-xs text-amber-300">Signing secret shown once: {secret}</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-[14px] border border-white/10 px-4 py-3 text-sm">
            <p className="font-medium text-white">{item.name}</p>
            <p className="truncate text-zinc-400">{item.url}</p>
            <p className="mt-1 text-xs text-lime-300">{item.events.join(", ")}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ReportsWorkspace() {
  const [runs, setRuns] = useState<Array<{ id: string; kind: string; format: string; rowCount: number; createdAt: string; fileName?: string | null }>>([]);
  const [kind, setKind] = useState("sales");
  const [format, setFormat] = useState("pdf");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function reload() {
    const response = await fetch("/api/reports", { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load reports.");
    const body = await response.json();
    setRuns(body.runs ?? []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, format }),
      });
      if (!response.ok) throw new Error("Report generation failed.");
      if (format === "json") {
        await response.json();
        setMessage("JSON report generated.");
      } else {
        const blob = await response.blob();
        const href = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = href;
        anchor.download = response.headers.get("content-disposition")?.split("filename=")[1]?.replaceAll('"', "") || `report.${format}`;
        anchor.click();
        URL.revokeObjectURL(href);
        setMessage(`${format.toUpperCase()} download started.`);
      }
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed");
    }
  }

  return (
    <Panel title="Interactive Reports Center" subtitle="Generate sales, catalog, customer, order, and audit reports as JSON, CSV, Excel, or PDF.">
      <form onSubmit={generate} className="flex flex-wrap gap-3">
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-[12px] border border-white/10 bg-black/40 px-3 py-2 text-sm">
          {["sales", "products", "customers", "orders", "audit"].map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
        <select value={format} onChange={(e) => setFormat(e.target.value)} className="rounded-[12px] border border-white/10 bg-black/40 px-3 py-2 text-sm">
          {["json", "csv", "xlsx", "pdf"].map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
        <button type="submit" className="nc-btn-primary rounded-[13px] px-4 py-2 text-sm">Generate</button>
      </form>
      {message && <p className="text-sm text-lime-300">{message}</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <ul className="space-y-2">
        {runs.map((run) => (
          <li key={run.id} className="rounded-[14px] border border-white/10 px-4 py-3 text-sm text-zinc-300">
            {run.kind} · {run.format} · {run.rowCount} rows · {new Date(run.createdAt).toLocaleString()}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function BackupWorkspace() {
  const [records, setRecords] = useState<Array<{ id: string; kind: string; fileName?: string | null; checksum?: string | null; createdAt: string; status: string }>>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function reload() {
    const response = await fetch("/api/database/backup", { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load backups.");
    const body = await response.json();
    setRecords(body.records ?? []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function createBackup() {
    setError("");
    setMessage("");
    const response = await fetch("/api/database/backup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "create" }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body?.error?.message ?? "Backup failed");
      return;
    }
    setMessage(`Backup ${body.fileName} · checksum ${String(body.checksum).slice(0, 12)}…`);
    await reload();
  }

  async function verifyBackup() {
    setError("");
    setMessage("");
    const response = await fetch("/api/database/backup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "verify" }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body?.error?.message ?? "Verify failed");
      return;
    }
    setMessage(body.ok ? "Latest backup checksum verified." : body.reason ?? "Verification failed.");
  }

  return (
    <Panel title="Database Backup & Recovery" subtitle="Owner-scoped logical JSON backups with checksum verification. Schema catalogs remain available via CLI scripts.">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={createBackup} className="nc-btn-primary rounded-[13px] px-4 py-2 text-sm">Create backup</button>
        <button type="button" onClick={verifyBackup} className="rounded-[13px] border border-lime-400/30 px-4 py-2 text-sm text-lime-300">Verify latest</button>
      </div>
      {message && <p className="text-sm text-lime-300">{message}</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <ul className="space-y-2">
        {records.map((record) => (
          <li key={record.id} className="rounded-[14px] border border-white/10 px-4 py-3 text-sm text-zinc-300">
            {record.kind} · {record.status} · {record.fileName ?? "n/a"} · {new Date(record.createdAt).toLocaleString()}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ChurnWorkspace() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    summary: { scored: number; highRisk: number; mediumRisk: number; lowRisk: number };
    customers: Array<{ id?: string | null; name?: string | null; churnRisk: number; band: string }>;
  } | null>(null);

  async function run() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/ai/churn", { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Churn prediction failed");
      setResult(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel title="AI Customer Churn Prediction" subtitle="Local PyTorch MLP + transparent heuristics over your PostgreSQL customer and order history.">
      <button type="button" onClick={run} disabled={loading} className="nc-btn-primary rounded-[13px] px-4 py-2 text-sm">
        {loading ? "Scoring…" : "Predict churn"}
      </button>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {result && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Scored" value={result.summary.scored} />
            <Stat label="High risk" value={result.summary.highRisk} />
            <Stat label="Medium" value={result.summary.mediumRisk} />
            <Stat label="Low" value={result.summary.lowRisk} />
          </div>
          <ul className="space-y-2">
            {result.customers.slice(0, 12).map((customer, index) => (
              <li key={customer.id ?? index} className="rounded-[14px] border border-white/10 px-4 py-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-white">{customer.name ?? "Customer"}</span>
                  <span className="text-lime-300">{customer.band} · {(customer.churnRisk * 100).toFixed(1)}%</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function TrainingStudioWorkspace() {
  const [modelKey, setModelKey] = useState<"recommendations" | "churn">("recommendations");
  const [experiments, setExperiments] = useState<Array<{ id: string; name: string; modelKey: string; status: string; createdAt: string }>>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function reload() {
    const response = await fetch("/api/ai/training-studio", { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load experiments.");
    const body = await response.json();
    setExperiments(body.experiments ?? []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function train() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ai/training-studio", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ modelKey, epochs: 30, samples: 300 }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Training failed");
      setMessage(`Experiment ${body.experiment?.status ?? "succeeded"} for ${modelKey}.`);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="AI Model Training Studio" subtitle="Train recommendation or churn models locally with FastAPI + PyTorch and persist experiment metadata in PostgreSQL.">
      <div className="flex flex-wrap gap-3">
        <select
          value={modelKey}
          onChange={(e) => setModelKey(e.target.value as "recommendations" | "churn")}
          className="rounded-[12px] border border-white/10 bg-black/40 px-3 py-2 text-sm"
        >
          <option value="recommendations">recommendations</option>
          <option value="churn">churn</option>
        </select>
        <button type="button" onClick={train} disabled={busy} className="nc-btn-primary rounded-[13px] px-4 py-2 text-sm">
          {busy ? "Training…" : "Run experiment"}
        </button>
      </div>
      {message && <p className="text-sm text-lime-300">{message}</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <ul className="space-y-2">
        {experiments.map((experiment) => (
          <li key={experiment.id} className="rounded-[14px] border border-white/10 px-4 py-3 text-sm text-zinc-300">
            {experiment.name} · {experiment.modelKey} · {experiment.status} · {new Date(experiment.createdAt).toLocaleString()}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function DataExchangeWorkspace() {
  const [csv, setCsv] = useState("name,sku,category,price,stock\nNeon Jacket,NJ-1,Apparel,129,12\n");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function importCsv() {
    setError("");
    setMessage("");
    const response = await fetch("/api/database/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ format: "csv", resource: "products", csv }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body?.error?.message ?? "Import failed");
      return;
    }
    setMessage(`Imported ${body.imported} products.`);
  }

  return (
    <Panel title="CSV / Excel / JSON Exchange" subtitle="Import CSV catalogs and export JSON, CSV, TSV, or true XLSX from Database Center and Reports.">
      <textarea
        value={csv}
        onChange={(e) => setCsv(e.target.value)}
        rows={6}
        className="w-full rounded-[14px] border border-white/10 bg-black/40 p-3 font-mono text-xs text-zinc-300"
      />
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={importCsv} className="nc-btn-primary rounded-[13px] px-4 py-2 text-sm">Import CSV</button>
        <a href="/api/database/export?format=xlsx" className="rounded-[13px] border border-lime-400/30 px-4 py-2 text-sm text-lime-300">Export XLSX</a>
        <a href="/api/database/export?format=json" className="rounded-[13px] border border-purple-400/30 px-4 py-2 text-sm text-purple-200">Export JSON</a>
        <a href="/api/database/export?format=csv" className="rounded-[13px] border border-white/15 px-4 py-2 text-sm text-zinc-300">Export CSV</a>
      </div>
      {message && <p className="text-sm text-lime-300">{message}</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
    </Panel>
  );
}
