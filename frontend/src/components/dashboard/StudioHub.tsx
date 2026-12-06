"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Boxes,
  BrainCircuit,
  Database,
  FlaskConical,
  Gauge,
  Upload,
} from "lucide-react";

function Panel({
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: typeof BrainCircuit;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <div className="flex items-start gap-3">
        <div className="nc-control border-purple-500/30 bg-purple-500/10 p-3 text-purple-300">
          <Icon size={20} />
        </div>
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
          <p className="mt-1 max-w-3xl text-sm text-zinc-400">{subtitle}</p>
        </div>
      </div>
      {children}
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="nc-card border-purple-500/20 bg-black/30 px-4 py-3">
      <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-medium text-lime-300">{value}</p>
    </div>
  );
}

const field =
  "nc-control w-full min-w-0 rounded-[12px] border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white";
const primary =
  "nc-btn nc-btn-primary rounded-[13px] px-4 py-2.5 text-sm font-semibold disabled:opacity-50";
const secondary =
  "nc-btn nc-control rounded-[13px] border border-white/15 px-4 py-2.5 text-sm text-zinc-300 disabled:opacity-50";

async function readError(response: Response, fallback: string) {
  try {
    const body = await response.json();
    return body?.error?.message ?? body?.detail ?? fallback;
  } catch {
    return fallback;
  }
}

type StudioDataset = {
  id: string;
  name: string;
  rowCount: number;
  createdAt: string;
  metadata: {
    columns?: string[];
    profiles?: Array<{
      name: string;
      numeric: boolean;
      missing: number;
      mean: number | null;
      min: number | null;
      max: number | null;
    }>;
    cleaning?: {
      originalRows: number;
      emptyRowsRemoved: number;
      duplicatesRemoved: number;
    };
    rows?: Array<Array<string | number | boolean | null>>;
  } | null;
};

type ModelBundle = {
  versions: Array<{
    id: string;
    name: string;
    status: string;
    createdAt: string;
    hyperparams: { version?: string; epochs?: number; framework?: string } | null;
    metrics: {
      history?: Array<{
        epoch: number;
        loss: number;
        valLoss: number;
        accuracy: number | null;
        valAccuracy: number | null;
      }>;
      validation?: { mae?: number; rmse?: number; r2?: number };
      test?: { mae?: number; rmse?: number; r2?: number };
      accuracyKind?: string;
    } | null;
  }>;
  jobs: Array<{ id: string; status: string; createdAt: string; error: string | null }>;
  datasets: StudioDataset[];
};

type PricingBundle = {
  products: Array<{ id: string; name: string; price: number; stock: number }>;
  forecasts: Array<{
    id: string;
    createdAt: string;
    output: {
      status: string;
      recommendedPrice?: number;
      expectedProfit?: number;
      elasticity?: number;
      reason?: string;
      curve?: Array<{ price: number; demand: number; revenue: number; profit: number }>;
    };
    input: { productId?: string } | null;
  }>;
};

type StockBundle = {
  products: Array<{
    id: string;
    name: string;
    stock: number;
    dailyDemand: number;
    daysRemaining: number | null;
    reorderPoint: number;
    suggestedOrder: number;
    lowStock: boolean;
    confidence: string;
  }>;
  leadDays: number;
  method: string;
};

type ControlBundle = {
  sampledAt: string;
  cpuPercent: number;
  loadAverage: { one: number; five: number; fifteen: number };
  processMemoryMB: number;
  hostMemoryUsedMB: number;
  hostMemoryTotalMB: number;
  uptimeSeconds: number;
  database: { status: string; latencyMs: number | null };
  redis: string;
  postgresql: string;
  aiEngine: string;
  aiMonitoring: {
    requestsTotal?: number;
    errorsTotal?: number;
    avgLatencyMs?: number;
    routes?: Record<string, { count: number; errors: number; avgLatencyMs: number }>;
  } | null;
  api: {
    recent: Array<{ path: string; method: string; status: number; durationMs: number; at: number }>;
    requests: number;
    avgLatencyMs: number;
    errors: number;
  };
  jobs: Array<{ id: string; kind: string; status: string; createdAt: string; error?: string | null }>;
  logs: Array<{ id: string; level: string; message: string; at: string }>;
};

export function DataStudioWorkspace() {
  const [datasets, setDatasets] = useState<StudioDataset[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("Commerce dataset");
  const [format, setFormat] = useState<"csv" | "json" | "xlsx">("csv");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function reload() {
    const response = await fetch("/api/studio/data", { cache: "no-store" });
    if (!response.ok) throw new Error(await readError(response, "Unable to load datasets."));
    const body = (await response.json()) as StudioDataset[];
    setDatasets(body);
    if (!selectedId && body[0]) setSelectedId(body[0].id);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
    // Mount-only hydrate; reload closes over latest setters intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = datasets.find((item) => item.id === selectedId) ?? datasets[0] ?? null;
  const chartData = useMemo(() => {
    const profiles = selected?.metadata?.profiles?.filter((item) => item.numeric) ?? [];
    return profiles.slice(0, 8).map((item) => ({
      name: item.name,
      mean: item.mean ?? 0,
      min: item.min ?? 0,
      max: item.max ?? 0,
      missing: item.missing,
    }));
  }, [selected]);

  async function onUpload(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
      const content = btoa(binary);
      const inferred =
        file.name.toLowerCase().endsWith(".json")
          ? "json"
          : file.name.toLowerCase().endsWith(".xlsx") || file.name.toLowerCase().endsWith(".xls")
            ? "xlsx"
            : "csv";
      const response = await fetch("/api/studio/data", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || file.name,
          format: format || inferred,
          content,
          deduplicate: true,
        }),
      });
      if (!response.ok) throw new Error(await readError(response, "Import failed."));
      const created = (await response.json()) as StudioDataset;
      setMessage(`Imported ${created.rowCount} cleaned rows into ${created.name}.`);
      setSelectedId(created.id);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="AI Data Studio"
      subtitle="Import CSV, JSON, or Excel, clean empty and duplicate rows locally, profile columns, and prepare datasets for model training."
      icon={Database}
    >
      <div className="nc-card grid gap-4 border-purple-500/20 bg-purple-500/[0.04] p-4 md:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          <label className="grid gap-2 text-sm text-zinc-300">
            Dataset name
            <input className={field} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm text-zinc-300">
            Format
            <select className={field} value={format} onChange={(event) => setFormat(event.target.value as typeof format)}>
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
              <option value="xlsx">Excel (XLSX)</option>
            </select>
          </label>
          <label className={`${secondary} inline-flex cursor-pointer items-center gap-2`}>
            <Upload size={16} />
            {busy ? "Importing…" : "Choose file"}
            <input
              type="file"
              accept=".csv,.json,.xlsx,.xls,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              disabled={busy}
              onChange={(event) => void onUpload(event.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <div className="space-y-2 text-sm text-zinc-400">
          <p>Local AI Engine cleans rows, detects numeric columns, and stores prepared metadata in PostgreSQL.</p>
          <p>No paid API keys. Max ~600 KB per import with formula-safe Excel parsing.</p>
          {message && <p className="text-lime-300">{message}</p>}
          {error && <p className="text-rose-300">{error}</p>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="nc-card overflow-hidden border-white/10">
          <div className="border-b border-white/10 px-4 py-3 text-xs uppercase tracking-[0.16em] text-zinc-500">
            Prepared datasets
          </div>
          <ul className="max-h-[360px] space-y-1 overflow-y-auto p-2">
            {datasets.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`nc-btn w-full rounded-[12px] px-3 py-3 text-left text-sm ${
                    selected?.id === item.id
                      ? "border border-purple-500/35 bg-purple-500/15 text-purple-200"
                      : "border border-transparent text-zinc-300 hover:bg-white/5"
                  }`}
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="mt-1 block text-xs text-zinc-500">
                    {item.rowCount} rows · {new Date(item.createdAt).toLocaleString()}
                  </span>
                </button>
              </li>
            ))}
            {datasets.length === 0 && <li className="p-4 text-sm text-zinc-500">No imports yet.</li>}
          </ul>
        </div>

        <div className="space-y-4">
          {selected?.metadata?.cleaning && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Original rows" value={selected.metadata.cleaning.originalRows} />
              <Stat label="Empty removed" value={selected.metadata.cleaning.emptyRowsRemoved} />
              <Stat label="Duplicates removed" value={selected.metadata.cleaning.duplicatesRemoved} />
            </div>
          )}
          <div className="nc-card nc-chart-frame border-white/10 p-3">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} width={36} />
                  <Tooltip contentStyle={{ background: "#101019", border: "1px solid rgba(168,85,247,0.35)", borderRadius: 12 }} />
                  <Area type="monotone" dataKey="mean" stroke="#a855f7" fill="rgba(168,85,247,0.25)" />
                  <Area type="monotone" dataKey="max" stroke="#a3e635" fill="rgba(163,230,53,0.12)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-full items-center justify-center text-sm text-zinc-500">Numeric column profiles appear after import.</p>
            )}
          </div>
          {selected?.metadata?.profiles && (
            <div className="nc-table-scroll border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-purple-500/10 text-xs uppercase tracking-wide text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">Column</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Missing</th>
                    <th className="px-3 py-2">Mean</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.metadata.profiles.map((profile) => (
                    <tr key={profile.name} className="border-t border-white/5 text-zinc-300">
                      <td className="px-3 py-2 text-lime-300">{profile.name}</td>
                      <td className="px-3 py-2">{profile.numeric ? "numeric" : "text"}</td>
                      <td className="px-3 py-2">{profile.missing}</td>
                      <td className="px-3 py-2">{profile.mean?.toFixed?.(3) ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}

export function ModelStudioWorkspace() {
  const [bundle, setBundle] = useState<ModelBundle | null>(null);
  const [datasetId, setDatasetId] = useState("");
  const [features, setFeatures] = useState<string[]>(["", "", "", ""]);
  const [target, setTarget] = useState("");
  const [framework, setFramework] = useState<"pytorch" | "keras" | "sklearn">("pytorch");
  const [epochs, setEpochs] = useState(20);
  const [selectedVersion, setSelectedVersion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function reload() {
    const response = await fetch("/api/studio/models", { cache: "no-store" });
    if (!response.ok) throw new Error(await readError(response, "Unable to load model studio."));
    const body = (await response.json()) as ModelBundle;
    setBundle(body);
    if (!datasetId && body.datasets[0]) setDatasetId(body.datasets[0].id);
    if (!selectedVersion) {
      const version = body.versions[0]?.hyperparams?.version;
      if (typeof version === "string") setSelectedVersion(version);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
    // Mount-only hydrate; reload closes over latest setters intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dataset = bundle?.datasets.find((item) => item.id === datasetId) ?? null;
  const columns = dataset?.metadata?.columns ?? [];
  const active = bundle?.versions.find((item) => item.hyperparams?.version === selectedVersion) ?? bundle?.versions[0] ?? null;
  const history = active?.metrics?.history ?? [];

  async function train() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/studio/models", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "train", datasetId, features, target, framework, epochs }),
      });
      if (!response.ok) throw new Error(await readError(response, "Training failed."));
      const body = await response.json();
      setMessage(`Queued training job ${body.id}. History charts refresh when the job finishes.`);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Training failed.");
    } finally {
      setBusy(false);
    }
  }

  async function evaluate(version: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/studio/models", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "evaluate", version }),
      });
      if (!response.ok) throw new Error(await readError(response, "Evaluation failed."));
      const body = await response.json();
      setSelectedVersion(version);
      setMessage(`Evaluated ${version.slice(0, 8)}… · framework ${body.framework ?? "local"}`);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Evaluation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="AI Model Studio"
      subtitle="Train local PyTorch, Keras, or scikit-learn models on prepared datasets, track Accuracy/Loss curves, and version artifacts without paid APIs."
      icon={FlaskConical}
    >
      <div className="nc-card grid gap-4 border-purple-500/20 bg-purple-500/[0.04] p-4 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="grid gap-2 text-sm text-zinc-300">
            Dataset
            <select className={field} value={datasetId} onChange={(event) => setDatasetId(event.target.value)}>
              <option value="">Select prepared dataset</option>
              {(bundle?.datasets ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.rowCount})
                </option>
              ))}
            </select>
          </label>
          {[0, 1, 2, 3].map((index) => (
            <label key={index} className="grid gap-2 text-sm text-zinc-300">
              Feature {index + 1}
              <select
                className={field}
                value={features[index]}
                onChange={(event) =>
                  setFeatures((current) => current.map((value, i) => (i === index ? event.target.value : value)))
                }
              >
                <option value="">Select column</option>
                {columns.map((column) => (
                  <option key={column} value={column}>
                    {column}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="space-y-3">
          <label className="grid gap-2 text-sm text-zinc-300">
            Target
            <select className={field} value={target} onChange={(event) => setTarget(event.target.value)}>
              <option value="">Select target</option>
              {columns.map((column) => (
                <option key={column} value={column}>
                  {column}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm text-zinc-300">
            Framework
            <select className={field} value={framework} onChange={(event) => setFramework(event.target.value as typeof framework)}>
              <option value="pytorch">PyTorch</option>
              <option value="keras">Keras</option>
              <option value="sklearn">scikit-learn</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm text-zinc-300">
            Epochs
            <input
              className={field}
              type="number"
              min={1}
              max={200}
              value={epochs}
              onChange={(event) => setEpochs(Number(event.target.value))}
            />
          </label>
          <button type="button" className={primary} disabled={busy} onClick={() => void train()}>
            {busy ? "Working…" : "Train model version"}
          </button>
          {message && <p className="text-sm text-lime-300">{message}</p>}
          {error && <p className="text-sm text-rose-300">{error}</p>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="nc-card nc-chart-frame border-white/10 p-3">
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Loss by epoch</p>
          {history.length > 0 ? (
            <ResponsiveContainer width="100%" height="85%">
              <LineChart data={history}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="epoch" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} width={36} />
                <Tooltip contentStyle={{ background: "#101019", border: "1px solid rgba(168,85,247,0.35)", borderRadius: 12 }} />
                <Line type="monotone" dataKey="loss" stroke="#a855f7" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="valLoss" stroke="#a3e635" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-[85%] items-center justify-center text-sm text-zinc-500">Train a model to plot loss curves.</p>
          )}
        </div>
        <div className="nc-card nc-chart-frame border-white/10 p-3">
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-zinc-500">Accuracy by epoch</p>
          {history.some((row) => row.accuracy != null || row.valAccuracy != null) ? (
            <ResponsiveContainer width="100%" height="85%">
              <LineChart data={history}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="epoch" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                <YAxis domain={[0, 1]} tick={{ fill: "#a1a1aa", fontSize: 11 }} width={36} />
                <Tooltip contentStyle={{ background: "#101019", border: "1px solid rgba(168,85,247,0.35)", borderRadius: 12 }} />
                <Line type="monotone" dataKey="accuracy" stroke="#c084fc" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="valAccuracy" stroke="#84cc16" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-[85%] items-center justify-center text-sm text-zinc-500">
              Binary targets unlock accuracy curves; regression shows MAE/RMSE metrics instead.
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Validation MAE" value={active?.metrics?.validation?.mae?.toFixed?.(4) ?? "—"} />
        <Stat label="Test RMSE" value={active?.metrics?.test?.rmse?.toFixed?.(4) ?? "—"} />
        <Stat label="Test R²" value={active?.metrics?.test?.r2?.toFixed?.(4) ?? "—"} />
      </div>

      <div className="nc-table-scroll border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-purple-500/10 text-xs uppercase tracking-wide text-zinc-400">
            <tr>
              <th className="px-3 py-2">Version</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Created</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(bundle?.versions ?? []).map((version) => {
              const hash = typeof version.hyperparams?.version === "string" ? version.hyperparams.version : "";
              return (
                <tr key={version.id} className="border-t border-white/5 text-zinc-300">
                  <td className="px-3 py-2 font-mono text-xs text-lime-300">{hash ? `${hash.slice(0, 12)}…` : version.name}</td>
                  <td className="px-3 py-2">{version.status}</td>
                  <td className="px-3 py-2 text-zinc-500">{new Date(version.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={secondary}
                        disabled={!hash || busy}
                        onClick={() => {
                          setSelectedVersion(hash);
                        }}
                      >
                        Chart
                      </button>
                      <button type="button" className={secondary} disabled={!hash || busy} onClick={() => void evaluate(hash)}>
                        Evaluate
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {(bundle?.versions.length ?? 0) === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-zinc-500">
                  No model versions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function DynamicPricingWorkspace() {
  const [bundle, setBundle] = useState<PricingBundle | null>(null);
  const [productId, setProductId] = useState("");
  const [unitCost, setUnitCost] = useState(10);
  const [horizonDays, setHorizonDays] = useState(30);
  const [result, setResult] = useState<{
    id?: string;
    status: string;
    reason?: string;
    recommendedPrice?: number;
    expectedProfit?: number;
    elasticity?: number;
    curve?: Array<{ price: number; demand: number; revenue: number; profit: number }>;
    productName?: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function reload() {
    const response = await fetch("/api/studio/pricing", { cache: "no-store" });
    if (!response.ok) throw new Error(await readError(response, "Unable to load pricing."));
    const body = (await response.json()) as PricingBundle;
    setBundle(body);
    if (!productId && body.products[0]) setProductId(body.products[0].id);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
    // Mount-only hydrate; reload closes over latest setters intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function forecast() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/studio/pricing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "forecast", productId, unitCost, horizonDays }),
      });
      if (!response.ok) throw new Error(await readError(response, "Forecast failed."));
      const body = await response.json();
      setResult(body);
      setMessage(body.status === "ready" ? `Recommended ${body.recommendedPrice}` : body.reason);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Forecast failed.");
    } finally {
      setBusy(false);
    }
  }

  async function applyPrice(forecastId: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/studio/pricing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "apply", forecastId }),
      });
      if (!response.ok) throw new Error(await readError(response, "Unable to apply price."));
      const body = await response.json();
      setMessage(`Applied price ${body.price}.`);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to apply price.");
    } finally {
      setBusy(false);
    }
  }

  const curve = result?.curve ?? [];

  return (
    <Panel
      title="AI Dynamic Pricing"
      subtitle="Estimate demand elasticity from delivered order history, optimize price for profit, and apply recommendations with optimistic concurrency."
      icon={BrainCircuit}
    >
      <div className="nc-card grid gap-4 border-purple-500/20 bg-purple-500/[0.04] p-4 md:grid-cols-4">
        <label className="grid gap-2 text-sm text-zinc-300 md:col-span-2">
          Product
          <select className={field} value={productId} onChange={(event) => setProductId(event.target.value)}>
            <option value="">Select product</option>
            {(bundle?.products ?? []).map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} · ${product.price}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm text-zinc-300">
          Unit cost
          <input className={field} type="number" min={0} step="0.01" value={unitCost} onChange={(event) => setUnitCost(Number(event.target.value))} />
        </label>
        <label className="grid gap-2 text-sm text-zinc-300">
          Horizon days
          <input className={field} type="number" min={1} max={90} value={horizonDays} onChange={(event) => setHorizonDays(Number(event.target.value))} />
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={primary} disabled={busy || !productId} onClick={() => void forecast()}>
          {busy ? "Analyzing…" : "Optimize price"}
        </button>
        {result?.id && result.status === "ready" && (
          <button type="button" className={secondary} disabled={busy} onClick={() => void applyPrice(result.id!)}>
            Apply recommended price
          </button>
        )}
      </div>
      {message && <p className="text-sm text-lime-300">{message}</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Recommended" value={result?.recommendedPrice ?? "—"} />
        <Stat label="Expected profit" value={result?.expectedProfit?.toFixed?.(2) ?? "—"} />
        <Stat label="Elasticity" value={result?.elasticity?.toFixed?.(3) ?? "—"} />
      </div>

      <div className="nc-card nc-chart-frame border-white/10 p-3">
        {curve.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={curve}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="price" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
              <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} width={40} />
              <Tooltip contentStyle={{ background: "#101019", border: "1px solid rgba(168,85,247,0.35)", borderRadius: 12 }} />
              <Area type="monotone" dataKey="profit" stroke="#a3e635" fill="rgba(163,230,53,0.18)" />
              <Area type="monotone" dataKey="demand" stroke="#a855f7" fill="rgba(168,85,247,0.12)" />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className="flex h-full items-center justify-center px-3 text-center text-sm text-zinc-500">
            Run optimization after you have at least 14 delivered sales days with price variation.
          </p>
        )}
      </div>
    </Panel>
  );
}

export function SmartInventoryWorkspace() {
  const [bundle, setBundle] = useState<StockBundle | null>(null);
  const [leadDays, setLeadDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function reload(notify = false) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/studio/inventory", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ leadDays, notify }),
      });
      if (!response.ok) throw new Error(await readError(response, "Inventory forecast failed."));
      const body = (await response.json()) as StockBundle;
      setBundle(body);
      if (notify) {
        const count = body.products.filter((item) => item.lowStock).length;
        setMessage(`Created shortage notifications for ${count} SKU${count === 1 ? "" : "s"}.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Inventory forecast failed.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void reload(false);
    }, 0);
    return () => window.clearTimeout(timer);
    // Mount-only hydrate; reload closes over latest setters intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const low = bundle?.products.filter((item) => item.lowStock) ?? [];
  const chartData = (bundle?.products ?? []).slice(0, 12).map((item) => ({
    name: item.name.slice(0, 12),
    stock: item.stock,
    reorderPoint: item.reorderPoint,
    suggestedOrder: item.suggestedOrder,
  }));

  return (
    <Panel
      title="Smart Inventory Management"
      subtitle="Monitor stock against observed daily demand, predict shortage risk with safety stock, and raise in-app notifications."
      icon={Boxes}
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-2 text-sm text-zinc-300">
          Lead days
          <input className={field} type="number" min={1} max={90} value={leadDays} onChange={(event) => setLeadDays(Number(event.target.value))} />
        </label>
        <button type="button" className={primary} disabled={busy} onClick={() => void reload(false)}>
          {busy ? "Forecasting…" : "Refresh forecast"}
        </button>
        <button type="button" className={secondary} disabled={busy} onClick={() => void reload(true)}>
          Notify shortages
        </button>
      </div>
      {message && <p className="text-sm text-lime-300">{message}</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Tracked SKUs" value={bundle?.products.length ?? 0} />
        <Stat label="Low stock" value={low.length} />
        <Stat label="Lead days" value={bundle?.leadDays ?? leadDays} />
      </div>

      <div className="nc-card nc-chart-frame border-white/10 p-3">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="name" tick={{ fill: "#a1a1aa", fontSize: 10 }} />
              <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} width={36} />
              <Tooltip contentStyle={{ background: "#101019", border: "1px solid rgba(168,85,247,0.35)", borderRadius: 12 }} />
              <Area type="monotone" dataKey="stock" stroke="#a855f7" fill="rgba(168,85,247,0.2)" />
              <Area type="monotone" dataKey="reorderPoint" stroke="#a3e635" fill="rgba(163,230,53,0.1)" />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className="flex h-full items-center justify-center text-sm text-zinc-500">Add products to see stock vs reorder points.</p>
        )}
      </div>

      <div className="nc-table-scroll border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-purple-500/10 text-xs uppercase tracking-wide text-zinc-400">
            <tr>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Stock</th>
              <th className="px-3 py-2">Days left</th>
              <th className="px-3 py-2">Reorder</th>
              <th className="px-3 py-2">Suggest</th>
              <th className="px-3 py-2">Risk</th>
            </tr>
          </thead>
          <tbody>
            {(bundle?.products ?? []).map((item) => (
              <tr key={item.id} className="border-t border-white/5 text-zinc-300">
                <td className="px-3 py-2">{item.name}</td>
                <td className="px-3 py-2">{item.stock}</td>
                <td className="px-3 py-2">{item.daysRemaining ?? "—"}</td>
                <td className="px-3 py-2">{item.reorderPoint}</td>
                <td className="px-3 py-2 text-lime-300">{item.suggestedOrder}</td>
                <td className={`px-3 py-2 ${item.lowStock ? "text-amber-300" : "text-zinc-400"}`}>
                  {item.lowStock ? "shortage" : "stable"} · {item.confidence}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {bundle?.method && <p className="text-xs text-zinc-500">{bundle.method}</p>}
    </Panel>
  );
}

export function DeveloperControlWorkspace() {
  const [data, setData] = useState<ControlBundle | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function reload() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/studio/control", { cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response, "Control center unavailable."));
      setData(await response.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Control center unavailable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void reload();
    }, 0);
    const interval = window.setInterval(() => {
      void reload();
    }, 15_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, []);

  const latencySeries = (data?.api.recent ?? [])
    .slice()
    .reverse()
    .map((row, index) => ({ index: index + 1, durationMs: row.durationMs, status: row.status }));

  return (
    <Panel
      title="Developer Control Center"
      subtitle="Watch CPU, RAM, API latency, PostgreSQL, Redis, AI Engine status, jobs, and recent server activity for this account."
      icon={Gauge}
    >
      <div className="flex flex-wrap gap-3">
        <button type="button" className={primary} onClick={() => void reload()}>
          Refresh now
        </button>
        <span className="self-center text-xs text-zinc-500">
          Auto-refresh every 15s · sampled {data ? new Date(data.sampledAt).toLocaleTimeString() : "—"}
        </span>
      </div>
      {loading && !data && <p className="text-sm text-zinc-400">Collecting host metrics…</p>}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="CPU" value={`${data.cpuPercent.toFixed(1)}%`} />
            <Stat
              label="Process RAM"
              value={`${data.processMemoryMB.toFixed(0)} MB`}
            />
            <Stat
              label="Host RAM"
              value={`${data.hostMemoryUsedMB.toFixed(0)} / ${data.hostMemoryTotalMB.toFixed(0)} MB`}
            />
            <Stat label="API avg latency" value={`${data.api.avgLatencyMs.toFixed(1)} ms`} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="PostgreSQL" value={data.postgresql} />
            <Stat label="Redis" value={data.redis} />
            <Stat label="AI Engine" value={data.aiEngine} />
            <Stat label="DB latency" value={data.database.latencyMs == null ? "—" : `${data.database.latencyMs.toFixed(1)} ms`} />
          </div>

          <div className="nc-card nc-chart-frame border-white/10 p-3">
            <p className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-zinc-500">
              <Activity size={14} /> Account API latency
            </p>
            {latencySeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="85%">
                <LineChart data={latencySeries}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="index" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} width={36} />
                  <Tooltip contentStyle={{ background: "#101019", border: "1px solid rgba(168,85,247,0.35)", borderRadius: 12 }} />
                  <Line type="monotone" dataKey="durationMs" stroke="#a855f7" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-[85%] items-center justify-center px-3 text-center text-sm text-zinc-500">
                Make authenticated API calls to populate latency history.
              </p>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-hidden rounded-[14px] border border-white/10">
              <div className="border-b border-white/10 bg-purple-500/10 px-3 py-2 text-xs uppercase tracking-wide text-zinc-400">
                Background jobs
              </div>
              <ul className="max-h-64 space-y-1 overflow-y-auto p-2 text-sm">
                {data.jobs.map((job) => (
                  <li key={job.id} className="rounded-[12px] border border-white/5 px-3 py-2 text-zinc-300">
                    <span className="text-lime-300">{job.kind}</span> · {job.status}
                    <span className="mt-1 block text-xs text-zinc-500">{new Date(job.createdAt).toLocaleString()}</span>
                  </li>
                ))}
                {data.jobs.length === 0 && <li className="p-4 text-zinc-500">No jobs yet.</li>}
              </ul>
            </div>
            <div className="overflow-hidden rounded-[14px] border border-white/10">
              <div className="border-b border-white/10 bg-purple-500/10 px-3 py-2 text-xs uppercase tracking-wide text-zinc-400">
                Server activity log
              </div>
              <ul className="max-h-64 space-y-1 overflow-y-auto p-2 text-sm">
                {data.logs.map((entry) => (
                  <li key={entry.id} className="rounded-[12px] border border-white/5 px-3 py-2 text-zinc-300">
                    <span className={entry.level === "error" ? "text-rose-300" : "text-purple-300"}>{entry.level}</span>
                    {" · "}
                    {entry.message}
                    <span className="mt-1 block text-xs text-zinc-500">{new Date(entry.at).toLocaleString()}</span>
                  </li>
                ))}
                {data.logs.length === 0 && <li className="p-4 text-zinc-500">No audit events yet.</li>}
              </ul>
            </div>
          </div>
        </>
      )}
    </Panel>
  );
}
