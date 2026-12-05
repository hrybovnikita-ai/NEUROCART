"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { AlertCircle, LoaderCircle, Search, Upload } from "lucide-react";
import GoogleAccountLink from "@/components/auth/GoogleAccountLink";
import {
  AuditLogWorkspace,
  BackupWorkspace,
  ChurnWorkspace,
  DataExchangeWorkspace,
  MonitoringWorkspace,
  ReportsWorkspace,
  SearchWorkspace,
  TrainingStudioWorkspace,
  WebhooksWorkspace,
} from "@/components/dashboard/PlatformHub";
import { systemHealthSchema, type SystemHealth } from "@/lib/system-health-schema";

const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string(),
  category: z.string(),
  price: z.union([z.string(), z.number()]),
  stock: z.number().int(),
});
const customerSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  company: z.string().nullable(),
});
const datasetSchema = z.object({
  id: z.string(),
  name: z.string(),
  source: z.string().nullable(),
  status: z.string(),
  rowCount: z.number().int(),
});
const analyticsSchema = z.object({
  totals: z.object({
    orders: z.number().int(),
    activeProducts: z.number().int(),
    customers: z.number().int(),
  }),
  salesByCurrency: z.array(z.object({
    currency: z.string(),
    sales: z.string(),
    orders: z.number().int(),
    averageOrderValue: z.string(),
  })),
});
const recommendationSchema = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string(),
  category: z.string(),
  price: z.union([z.string(), z.number()]),
  stock: z.number().int(),
  unitsSold: z.number().int(),
  score: z.number(),
  confidence: z.number().optional(),
  reason: z.string(),
});
const insightsSchema = z.object({
  label: z.string(),
  history: z.array(z.object({ date: z.string(), orders: z.number(), sales: z.string() })),
  forecast: z.object({
    status: z.string(),
    note: z.string(),
    forecast: z.array(z.number()).optional(),
    confidence: z.object({ score: z.number().optional(), level: z.string().optional() }).optional(),
  }).passthrough(),
  segments: z.object({
    status: z.string(),
    note: z.string(),
    counts: z.array(z.number()).optional(),
    confidence: z.object({ score: z.number().optional(), metric: z.string().optional() }).optional(),
  }).passthrough(),
  anomalies: z.object({ status: z.string(), note: z.string(), indexes: z.array(z.number()).optional() }).passthrough(),
});
const visualSearchResponseSchema = z.object({
  model: z.string(),
  totalResults: z.number().int(),
  results: z.array(z.object({
    product: z.string(),
    image: z.string(),
    similarity: z.number(),
  })),
});
const paginationInfoSchema = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
});
const collectionSchema = <T extends z.ZodType>(itemSchema: T) => z.object({
  data: z.array(itemSchema),
  pagination: paginationInfoSchema,
});

type Product = z.infer<typeof productSchema>;
type Customer = z.infer<typeof customerSchema>;
type Dataset = z.infer<typeof datasetSchema>;
type Paginated<T> = { data: T[]; pagination: z.infer<typeof paginationInfoSchema> };
type ProductCollection = Paginated<Product>;
type CustomerCollection = Paginated<Customer>;
type DatasetCollection = Paginated<Dataset>;
type Analytics = z.infer<typeof analyticsSchema>;
type Recommendation = z.infer<typeof recommendationSchema>;
type VisualSearchResponse = z.infer<typeof visualSearchResponseSchema>;
type Health = SystemHealth;
type ModuleResource =
  | { page: "Products"; data: ProductCollection }
  | { page: "Customers"; data: CustomerCollection }
  | { page: "Datasets"; data: DatasetCollection }
  | { page: "Analytics"; data: Analytics }
  | { page: "AI Recommendations"; data: { recommendations: Recommendation[]; customers: Customer[] } }
  | { page: "Demand Forecast" | "Customer Insights"; data: z.infer<typeof insightsSchema> }
  | { page: "System Health"; data: Health }
  | { page: "AI Models"; data: PredictionCollection }
  | { page: "Settings"; data: { profile: Profile; settings: Settings; inventory: Inventory } };

const pageEndpoints: Record<string, string> = {
  Products: "/api/products?page=1&limit=100",
  Customers: "/api/customers?page=1&limit=100",
  Datasets: "/api/datasets?page=1&limit=100",
  Analytics: "/api/analytics/sales",
  "AI Recommendations": "/api/recommendations?limit=10",
  "Demand Forecast": "/api/ai/commerce-insights",
  "Customer Insights": "/api/ai/commerce-insights",
  "System Health": "/api/system/health",
  "AI Models": "/api/ai/predictions?page=1&limit=20",
  Settings: "/api/settings",
};

const profileSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullable(),
  emailVerified: z.boolean(),
  createdAt: z.string(),
  bio: z.string().nullable(),
  company: z.string().nullable(),
  timezone: z.string(),
  locale: z.string(),
});
const settingsSchema = z.object({
  emailNotifications: z.boolean(),
  lowStockThreshold: z.number(),
  preferredCurrency: z.string(),
  dashboardRangeDays: z.number(),
});
const inventorySchema = z.object({
  threshold: z.number(),
  summary: z.object({
    products: z.number(),
    units: z.number(),
    lowStock: z.number(),
    inactive: z.number(),
  }),
  items: z.array(z.object({
    id: z.string(),
    name: z.string(),
    sku: z.string(),
    category: z.string(),
    stock: z.number(),
    isActive: z.boolean(),
    price: z.string(),
    lowStock: z.boolean(),
    updatedAt: z.string(),
  })),
});
const predictionCollectionSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  items: z.array(z.object({
    id: z.string(),
    kind: z.string(),
    model: z.string().nullable(),
    input: z.unknown().nullable(),
    output: z.unknown(),
    createdAt: z.string(),
  })),
});
type Profile = z.infer<typeof profileSchema>;
type Settings = z.infer<typeof settingsSchema>;
type Inventory = z.infer<typeof inventorySchema>;
type PredictionCollection = z.infer<typeof predictionCollectionSchema>;
const fieldClass = "nc-control min-w-0 px-3 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none";
const btnPrimary = "nc-btn nc-btn-primary px-4 py-3 text-sm font-semibold disabled:opacity-50";

async function loadJSON<T>(url: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  const body: unknown = await response.json();
  if (!response.ok) throw new Error(apiErrorMessage(body, "Unable to load this workspace."));
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Error("The backend returned data in an unexpected format.");
  return parsed.data;
}

async function loadModuleResource(
  page: string,
  signal: AbortSignal,
  customerId: string,
): Promise<ModuleResource> {
  const endpoint = pageEndpoints[page];
  if (!endpoint) throw new Error("This workspace is not available.");
  if (page === "Products") return { page, data: await loadJSON(endpoint, collectionSchema(productSchema), signal) };
  if (page === "Customers") return { page, data: await loadJSON(endpoint, collectionSchema(customerSchema), signal) };
  if (page === "Datasets") return { page, data: await loadJSON(endpoint, collectionSchema(datasetSchema), signal) };
  if (page === "Analytics") return { page, data: await loadJSON(endpoint, analyticsSchema, signal) };
  if (page === "AI Recommendations") {
    const query = new URLSearchParams({ limit: "10" });
    if (customerId) query.set("customerId", customerId);
    const [recommendations, customers] = await Promise.all([
      loadJSON(`/api/recommendations?${query}`, z.array(recommendationSchema), signal),
      loadJSON("/api/customers?page=1&limit=100", collectionSchema(customerSchema), signal),
    ]);
    return { page, data: { recommendations, customers: customers.data } };
  }
  if (page === "Demand Forecast" || page === "Customer Insights") {
    return { page, data: await loadJSON(endpoint, insightsSchema, signal) };
  }
  if (page === "System Health") return { page, data: await loadJSON(endpoint, systemHealthSchema, signal) };
  if (page === "AI Models") return { page, data: await loadJSON(endpoint, predictionCollectionSchema, signal) };
  if (page === "Settings") {
    const [profile, settings, inventory] = await Promise.all([
      loadJSON("/api/profile", profileSchema, signal),
      loadJSON("/api/settings", settingsSchema, signal),
      loadJSON("/api/inventory", inventorySchema, signal),
    ]);
    return { page, data: { profile, settings, inventory } };
  }
  throw new Error("This workspace is not available.");
}

function apiErrorMessage(body: unknown, fallback: string): string {
  const parsed = z.object({ error: z.object({ message: z.string() }) }).safeParse(body);
  if (parsed.success) return parsed.data.error.message;
  const detail = z.object({ detail: z.string() }).safeParse(body);
  return detail.success ? detail.data.detail : fallback;
}

function formatPrice(price: string | number): string {
  const value = Number(price);
  return Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(value)
    : String(price);
}

export default function ModuleWorkspace({
  page,
  googleOAuthEnabled = false,
}: {
  page: string;
  googleOAuthEnabled?: boolean;
}) {
  const [resource, setResource] = useState<ModuleResource | null>(null);
  const [loading, setLoading] = useState(Boolean(pageEndpoints[page]));
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState({ name: "", sku: "", price: "", stock: "" });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [visualResults, setVisualResults] = useState<VisualSearchResponse | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");

  const endpoint = pageEndpoints[page];
  function reload() {
    setLoading(true);
    setError("");
    setResource(null);
    setReloadKey((previous) => previous + 1);
  }

  useEffect(() => {
    if (!endpoint) return;
    const controller = new AbortController();
    loadModuleResource(page, controller.signal, selectedCustomerId)
      .then(setResource)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Unable to load this workspace.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, page, reloadKey, selectedCustomerId]);

  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          sku: draft.sku,
          category: "Uncategorized",
          price: Number(draft.price),
          stock: Number(draft.stock),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(apiErrorMessage(body, "Product could not be saved."));
      setDraft({ name: "", sku: "", price: "", stock: "" });
      reload();
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : "Product could not be saved.");
    } finally {
      setCreating(false);
    }
  }

  async function searchImage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!image) {
      setSearchError("Choose a JPEG, PNG, or WebP image first.");
      return;
    }
    if (image.size > 8 * 1024 * 1024) {
      setSearchError("The image must be 8 MB or smaller.");
      return;
    }

    setSearching(true);
    setSearchError("");
    setVisualResults(null);
    const payload = new FormData();
    payload.append("image", image);
    try {
      const response = await fetch("/api/ai/visual-search", {
        method: "POST",
        body: payload,
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(apiErrorMessage(body, "Visual search could not be completed."));
      const parsed = visualSearchResponseSchema.safeParse(body);
      if (!parsed.success) throw new Error("The AI Engine returned an unexpected visual-search result.");
      setVisualResults(parsed.data);
    } catch (cause) {
      setSearchError(cause instanceof Error ? cause.message : "Visual search could not be completed.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <section className="nc-card w-full max-w-5xl rounded-[16px] p-5 text-left md:p-7 min-[1920px]:max-w-6xl">
      {page === "Products" && (
        <ProductsWorkspace
          products={resource?.page === "Products" ? resource.data : null}
          loading={loading}
          error={error}
          draft={draft}
          setDraft={setDraft}
          creating={creating}
          createError={createError}
          onCreate={createProduct}
          onRetry={reload}
        />
      )}
      {page === "Customers" && (
        <CustomersWorkspace
          customers={resource?.page === "Customers" ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
      {page === "Datasets" && (
        <DatasetsWorkspace
          datasets={resource?.page === "Datasets" ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
      {page === "Analytics" && (
        <AnalyticsWorkspace
          analytics={resource?.page === "Analytics" ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
      {page === "AI Recommendations" && (
        <RecommendationsWorkspace
          recommendations={resource?.page === "AI Recommendations" ? resource.data.recommendations : null}
          customers={resource?.page === "AI Recommendations" ? resource.data.customers : []}
          selectedCustomerId={selectedCustomerId}
          onCustomerChange={(customerId) => {
            setSelectedCustomerId(customerId);
            setLoading(true);
            setError("");
            setResource(null);
          }}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
      {(page === "Demand Forecast" || page === "Customer Insights") && (
        <InsightsWorkspace
          page={page}
          insights={resource && (resource.page === "Demand Forecast" || resource.page === "Customer Insights") ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
      {page === "Visual Search" && (
        <VisualSearchWorkspace
          image={image}
          onImageChange={setImage}
          searching={searching}
          error={searchError}
          results={visualResults}
          onSearch={searchImage}
        />
      )}
      {page === "System Health" && (
        <SystemWorkspace
          health={resource?.page === "System Health" ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
      {page === "AI Models" && (
        <PredictionsWorkspace
          predictions={resource?.page === "AI Models" ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
      {page === "Settings" && (
        <SettingsWorkspace
          bundle={resource?.page === "Settings" ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
          googleOAuthEnabled={googleOAuthEnabled}
        />
      )}
      {page === "Database Center" && <DatabaseCenterWorkspace />}
      {page === "Audit Logs" && <AuditLogWorkspace />}
      {page === "System Monitoring" && <MonitoringWorkspace />}
      {page === "Search Engine" && <SearchWorkspace />}
      {page === "Webhooks" && <WebhooksWorkspace />}
      {page === "Reports Center" && <ReportsWorkspace />}
      {page === "Backups" && <BackupWorkspace />}
      {page === "Churn Prediction" && <ChurnWorkspace />}
      {page === "Training Studio" && <TrainingStudioWorkspace />}
      {page === "Data Exchange" && <DataExchangeWorkspace />}
    </section>
  );
}

function DatabaseCenterWorkspace() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [data, setData] = useState<{
    connection: { target: string; host: string; poolSize: number; redis: string };
    database: { name: string; size: string; tableCount: number; indexCount: number };
    tables: Array<{ name: string; estimatedRows: number; size: string }>;
    migrations: Array<{ name: string; finishedAt: string | null }>;
    backups: Array<{ id: string; target: string; status: string; fileName: string | null; createdAt: string }>;
    cache: { size: number; maxEntries: number; hitRate?: number; backend?: string; redis?: string };
    queryPerformance: { source: string; note: string; items: Array<{ query: string; calls: number; mean_ms: number }> };
    platforms: {
      postgresql: string;
      redisValkey: string;
      pgvector: string;
      sqlite: { available: boolean; note: string };
      duckdb: { installed: boolean; note: string };
    };
  } | null>(null);
  const [importStatus, setImportStatus] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    setForbidden(false);
    try {
      const response = await fetch("/api/database/overview", { cache: "no-store" });
      if (response.status === 403) {
        setForbidden(true);
        setData(null);
        return;
      }
      if (!response.ok) throw new Error("Unable to load database overview.");
      setData(await response.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load database overview.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function exportProducts(format: "json" | "csv" | "excel") {
    const response = await fetch(`/api/database/export?format=${format}&resource=products`, { cache: "no-store" });
    if (!response.ok) {
      setImportStatus("Export failed.");
      return;
    }
    if (format === "json") {
      const body = await response.json();
      setImportStatus(`Exported ${body.count} products as JSON.`);
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = format === "csv" ? "products.csv" : "products.xls";
    anchor.click();
    URL.revokeObjectURL(url);
    setImportStatus(`Downloaded products.${format === "csv" ? "csv" : "xls"}.`);
  }

  async function rebuildEmbeddings() {
    const response = await fetch("/api/database/embeddings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "rebuild" }),
    });
    if (!response.ok) {
      setImportStatus("Embedding rebuild failed.");
      return;
    }
    const body = await response.json();
    setImportStatus(`Rebuilt ${body.count} local product embeddings.`);
  }

  return (
    <div>
      <WorkspaceHeading
        title="Database Center"
        description="PostgreSQL connection status, table statistics, cache metrics, backups, and secure data exchange."
      />
      <ResourceState loading={loading} error={error} onRetry={() => void load()} />
      {forbidden && (
        <div role="alert" className="nc-card border-purple-500/25 bg-black/25 p-5 text-sm text-zinc-300">
          Database Center is restricted to administrators. Set <span className="text-lime-300">ADMIN_EMAILS</span> or
          a user <span className="text-lime-300">role=ADMIN</span> to view host metrics and backup history.
        </div>
      )}
      {!loading && !error && data && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Target", data.connection.target],
              ["Host", data.connection.host],
              ["Database size", data.database.size],
              ["Pool size", data.connection.poolSize],
            ].map(([label, value]) => (
              <div key={label} className="nc-card rounded-[19px] bg-black/20 p-4">
                <p className="text-xs text-zinc-500">{label}</p>
                <p className="mt-2 text-lg font-semibold text-lime-300">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="nc-card rounded-[19px] border-purple-500/20 bg-black/20 p-5">
              <h3 className="text-base font-semibold">Platforms</h3>
              <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                <li>PostgreSQL: primary ({data.database.tableCount} tables, {data.database.indexCount} indexes)</li>
                <li>Redis/Valkey: {data.platforms.redisValkey}</li>
                <li>Cache backend: {data.cache.backend ?? "memory"} · hit rate {((data.cache.hitRate ?? 0) * 100).toFixed(1)}%</li>
                <li>SQLite lab: {data.platforms.sqlite.available ? "ready" : "unavailable"}</li>
                <li>DuckDB: {data.platforms.duckdb.installed ? "installed" : "optional / not installed"}</li>
              </ul>
              <p className="mt-3 text-xs text-zinc-500">{data.platforms.pgvector}</p>
            </section>

            <section className="nc-card rounded-[19px] border-lime-400/20 bg-black/20 p-5">
              <h3 className="text-base font-semibold">Data exchange</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={btnPrimary} onClick={() => void exportProducts("json")}>Export JSON</button>
                <button type="button" className={btnPrimary} onClick={() => void exportProducts("csv")}>Export CSV</button>
                <button type="button" className={btnPrimary} onClick={() => void exportProducts("excel")}>Export Excel TSV</button>
                <button type="button" className={btnPrimary} onClick={() => void rebuildEmbeddings()}>Rebuild embeddings</button>
              </div>
              {importStatus ? <p role="status" className="mt-3 text-sm text-lime-300">{importStatus}</p> : null}
            </section>
          </div>

          <section className="nc-card overflow-x-auto rounded-[19px] bg-black/20 p-5">
            <h3 className="mb-3 text-base font-semibold">Table statistics</h3>
            <table className="min-w-full text-left text-sm">
              <thead className="text-zinc-500">
                <tr>
                  <th className="p-2">Table</th>
                  <th className="p-2">Est. rows</th>
                  <th className="p-2">Size</th>
                </tr>
              </thead>
              <tbody>
                {data.tables.map((table) => (
                  <tr key={table.name} className="border-t border-white/5">
                    <td className="p-2 text-white">{table.name}</td>
                    <td className="p-2 text-zinc-300">{table.estimatedRows.toLocaleString()}</td>
                    <td className="p-2 text-lime-300">{table.size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="nc-card rounded-[19px] bg-black/20 p-5">
              <h3 className="text-base font-semibold">Migrations</h3>
              <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                {data.migrations.map((migration) => (
                  <li key={migration.name} className="flex justify-between gap-3">
                    <span className="truncate">{migration.name}</span>
                    <span className="shrink-0 text-xs text-zinc-500">{migration.finishedAt ? new Date(migration.finishedAt).toLocaleString() : "pending"}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="nc-card rounded-[19px] bg-black/20 p-5">
              <h3 className="text-base font-semibold">Backup history</h3>
              <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                {data.backups.length === 0 ? <li className="text-zinc-500">No backups recorded yet. Run npm run db:backup:local.</li> : null}
                {data.backups.map((backup) => (
                  <li key={backup.id} className="flex justify-between gap-3">
                    <span>{backup.target} · {backup.status}</span>
                    <span className="text-xs text-zinc-500">{new Date(backup.createdAt).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="nc-card rounded-[19px] bg-black/20 p-5">
            <h3 className="text-base font-semibold">Query performance</h3>
            <p className="mt-2 text-sm text-zinc-400">{data.queryPerformance.note}</p>
            {data.queryPerformance.items.length > 0 ? (
              <ul className="mt-3 space-y-2 text-xs text-zinc-300">
                {data.queryPerformance.items.map((item) => (
                  <li key={`${item.query}-${item.calls}`} className="rounded-[12px] border border-white/5 bg-black/20 p-3">
                    <p className="font-mono text-purple-200">{item.query}</p>
                    <p className="mt-1 text-zinc-500">{item.calls} calls · mean {item.mean_ms} ms</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}

function InsightsWorkspace({ page, insights, loading, error, onRetry }: {
  page: string;
  insights: z.infer<typeof insightsSchema> | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  return (
    <div>
      <WorkspaceHeading
        title={page}
        description="Local NumPy and scikit-learn models scored on your order history, with confidence only where justified."
      />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && insights && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">{insights.label}</p>
          {insights.history.length === 0 && <p className="text-sm text-zinc-400">No orders in the last 30 days.</p>}
          {page === "Demand Forecast" && (
            <article className="nc-card bg-black/20 p-4">
              <p className="text-xs uppercase text-zinc-500">{insights.forecast.status}</p>
              <p className="mt-2 text-sm text-zinc-300">{insights.forecast.note}</p>
              {insights.forecast.forecast && insights.forecast.forecast.length > 0 && (
                <p className="mt-3 text-lime-300">Next points: {insights.forecast.forecast.join(", ")}</p>
              )}
              {typeof insights.forecast.confidence?.score === "number" && (
                <p className="mt-2 text-sm text-purple-300">Forecast confidence: {insights.forecast.confidence.score.toFixed(1)}%</p>
              )}
            </article>
          )}
          {page === "Customer Insights" && (
            <>
              <article className="nc-card bg-black/20 p-4">
                <p className="text-xs uppercase text-zinc-500">{insights.segments.status}</p>
                <p className="mt-2 text-sm text-zinc-300">{insights.segments.note}</p>
                {insights.segments.counts && <p className="mt-3 text-purple-300">Segment sizes: {insights.segments.counts.join(", ")}</p>}
                {typeof insights.segments.confidence?.score === "number" && (
                  <p className="mt-2 text-sm text-lime-300">Segmentation confidence (silhouette): {insights.segments.confidence.score.toFixed(1)}%</p>
                )}
              </article>
              <article className="nc-card bg-black/20 p-4">
                <p className="text-xs uppercase text-zinc-500">{insights.anomalies.status}</p>
                <p className="mt-2 text-sm text-zinc-300">{insights.anomalies.note}</p>
                <p className="mt-3 text-amber-200">Flagged indexes: {(insights.anomalies.indexes ?? []).join(", ") || "none"}</p>
              </article>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ResourceState({ loading, error, onRetry }: { loading: boolean; error: string; onRetry: () => void }) {
  if (loading) return (
    <div role="status" className="space-y-3" aria-label="Loading live account data">
      <div className="h-4 w-40 animate-pulse rounded-[12px] bg-white/10" />
      <div className="h-20 animate-pulse rounded-[19px] bg-white/5" />
    </div>
  );
  if (error) return <div role="alert" className="space-y-3 text-sm text-red-300"><p className="flex items-center gap-2"><AlertCircle size={17} />{error}</p><button onClick={onRetry} className="nc-btn nc-control border-red-400/20 px-3 py-2 hover:bg-red-400/10">Retry</button></div>;
  return null;
}

function ProductsWorkspace({
  products,
  loading,
  error,
  draft,
  setDraft,
  creating,
  createError,
  onCreate,
  onRetry,
}: {
  products: { data: Product[] } | null;
  loading: boolean;
  error: string;
  draft: { name: string; sku: string; price: string; stock: string };
  setDraft: (value: { name: string; sku: string; price: string; stock: string }) => void;
  creating: boolean;
  createError: string;
  onCreate: (event: React.FormEvent<HTMLFormElement>) => void;
  onRetry: () => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="Your Products" description="Catalog records loaded from your PostgreSQL account." />
      <form onSubmit={onCreate} className="nc-card mb-7 grid gap-3 bg-black/20 p-4 sm:grid-cols-2 xl:grid-cols-5">
        <input aria-label="Product name" required maxLength={160} placeholder="Product name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className={fieldClass} />
        <input aria-label="Product SKU" required maxLength={64} placeholder="SKU" value={draft.sku} onChange={(event) => setDraft({ ...draft, sku: event.target.value })} className={fieldClass} />
        <input aria-label="Product price" type="number" min="0" step="0.01" required placeholder="Price" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} className={fieldClass} />
        <input aria-label="Product stock" type="number" min="0" step="1" required placeholder="Stock" value={draft.stock} onChange={(event) => setDraft({ ...draft, stock: event.target.value })} className={fieldClass} />
        <button disabled={creating} className={btnPrimary}>{creating ? "Saving…" : "Add product"}</button>
        {createError && <p role="alert" className="text-sm text-red-300 sm:col-span-2 xl:col-span-5">{createError}</p>}
      </form>
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && products?.data.length === 0 && <p className="text-sm text-zinc-400">No products yet. Add one above to populate your catalog.</p>}
      {!loading && !error && products && products.data.length > 0 && (
        <div className="nc-card overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-white/[0.04] text-xs uppercase text-zinc-500"><tr><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Stock</th></tr></thead>
            <tbody>{products.data.map((product) => <tr key={product.id} className="border-t border-white/5"><td className="p-3 font-medium text-white">{product.name}</td><td className="p-3 text-zinc-400">{product.sku}</td><td className="p-3 text-zinc-400">{product.category}</td><td className="p-3 text-lime-300">{formatPrice(product.price)}</td><td className="p-3 text-zinc-300">{product.stock}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CustomersWorkspace({ customers, loading, error, onRetry }: {
  customers: { data: Customer[] } | null; loading: boolean; error: string; onRetry: () => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="Your Customers" description="Customer records scoped to your account." />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && customers?.data.length === 0 && <p className="text-sm text-zinc-400">No customers in this account yet.</p>}
      <div className="grid gap-3 sm:grid-cols-2">{!loading && !error && customers?.data.map((customer) => <article key={customer.id} className="nc-card bg-black/20 p-4"><h3 className="font-semibold">{customer.name}</h3><p className="mt-1 text-sm text-zinc-400">{customer.email ?? "No email address"}</p>{customer.company && <p className="mt-2 text-xs text-purple-300">{customer.company}</p>}</article>)}</div>
    </div>
  );
}

function DatasetsWorkspace({ datasets, loading, error, onRetry }: {
  datasets: { data: Dataset[] } | null; loading: boolean; error: string; onRetry: () => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="Your Datasets" description="Dataset metadata stored in your PostgreSQL workspace." />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && datasets?.data.length === 0 && <p className="text-sm text-zinc-400">No datasets have been added to this account.</p>}
      <div className="grid gap-3 sm:grid-cols-2">{!loading && !error && datasets?.data.map((dataset) => <article key={dataset.id} className="nc-card bg-black/20 p-4"><div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{dataset.name}</h3><span className="rounded-full bg-lime-400/10 px-2 py-1 text-xs text-lime-300">{dataset.status}</span></div><p className="mt-2 text-xs text-zinc-400">{dataset.source ?? "Local dataset"} · {dataset.rowCount.toLocaleString()} rows</p></article>)}</div>
    </div>
  );
}

function AnalyticsWorkspace({ analytics, loading, error, onRetry }: {
  analytics: Analytics | null; loading: boolean; error: string; onRetry: () => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="Sales Analytics" description="Real order totals from the last 30 days. Currencies are reported separately." />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && analytics && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">{[
            ["Orders", analytics.totals.orders],
            ["Active products", analytics.totals.activeProducts],
            ["Customers", analytics.totals.customers],
          ].map(([label, value]) => <div key={label} className="nc-card bg-black/20 p-4"><p className="text-xs text-zinc-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div>
          {analytics.salesByCurrency.length === 0 ? <p className="text-sm text-zinc-400">No completed sales in this date range.</p> : <div className="space-y-3">{analytics.salesByCurrency.map((sale) => <article key={sale.currency} className="nc-card flex flex-wrap items-center justify-between gap-4 bg-black/20 p-4"><div><p className="text-xs text-zinc-500">Sales · {sale.currency}</p><p className="mt-1 text-xl font-semibold text-lime-300">{sale.sales} {sale.currency}</p></div><p className="text-sm text-zinc-400">{sale.orders} orders · average {sale.averageOrderValue} {sale.currency}</p></article>)}</div>}
        </>
      )}
    </div>
  );
}

function RecommendationsWorkspace({ recommendations, customers, selectedCustomerId, onCustomerChange, loading, error, onRetry }: {
  recommendations: Recommendation[] | null; loading: boolean; error: string; onRetry: () => void;
  customers: Customer[];
  selectedCustomerId: string;
  onCustomerChange: (customerId: string) => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="AI Recommendations" description="The local PyTorch model ranks in-stock products from your own catalog and order history." />
      <label className="mb-5 block max-w-md text-sm text-zinc-300">
        Personalize for a customer
        <select value={selectedCustomerId} onChange={(event) => onCustomerChange(event.target.value)} className={`mt-2 w-full ${fieldClass}`}>
          <option value="" className="bg-[#101019]">All customers</option>
          {customers.map((customer) => <option key={customer.id} value={customer.id} className="bg-[#101019]">{customer.name}</option>)}
        </select>
      </label>
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && recommendations?.length === 0 && <p className="text-sm text-zinc-400">Add active, in-stock products to generate recommendations.</p>}
      <div className="grid gap-3 sm:grid-cols-2">{!loading && !error && recommendations?.map((item) => <article key={item.id} className="nc-card border-purple-500/25 bg-purple-500/[0.06] p-4 shadow-[0_0_20px_rgba(168,85,247,0.08)]"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{item.name}</h3><p className="mt-1 text-xs text-zinc-500">{item.category} · {item.sku}</p></div><div className="flex flex-col items-end gap-1"><span className="nc-control border-0 bg-lime-400/10 px-2 py-1 text-sm font-semibold text-lime-300">{item.score.toFixed(1)}% score</span>{typeof item.confidence === "number" && <span className="text-xs text-purple-300">{item.confidence.toFixed(1)}% confidence</span>}</div></div><div className="mt-4 flex items-center justify-between text-sm"><span className="text-zinc-400">{item.reason}</span><span>{formatPrice(item.price)}</span></div></article>)}</div>
    </div>
  );
}

function VisualSearchWorkspace({ image, onImageChange, searching, error, results, onSearch }: {
  image: File | null;
  onImageChange: (image: File | null) => void;
  searching: boolean;
  error: string;
  results: VisualSearchResponse | null;
  onSearch: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="Visual Search" description="Upload a product image to find visually similar items in the local AI Engine image catalog." />
      <form onSubmit={onSearch} className="nc-card bg-black/20 p-5">
        <label htmlFor="visual-search-image" className="mb-3 block text-sm font-medium">Product image</label>
        <input id="visual-search-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => onImageChange(event.target.files?.[0] ?? null)} className="block w-full text-sm text-zinc-400 file:mr-4 file:rounded-[12px] file:border-0 file:bg-purple-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-purple-500" />
        {image && <p className="mt-3 text-xs text-zinc-500">{image.name} · {(image.size / 1024).toFixed(0)} KB</p>}
        <button disabled={searching} className={`mt-5 inline-flex items-center gap-2 ${btnPrimary}`}>{searching ? <LoaderCircle className="animate-spin" size={17} /> : <Search size={17} />}{searching ? "Searching local catalog…" : "Find similar products"}</button>
      </form>
      {error && <p role="alert" className="mt-4 flex items-center gap-2 text-sm text-red-300"><AlertCircle size={17} />{error}</p>}
      {results && <div className="mt-6"><p role="status" className="mb-3 text-sm text-zinc-400">{results.model} · {results.totalResults} similar image{results.totalResults === 1 ? "" : "s"}</p>{results.results.length ? <div className="grid gap-3 sm:grid-cols-2">{results.results.map((result) => <article key={result.image} className="nc-card flex items-center justify-between gap-4 bg-black/20 p-4"><div className="flex min-w-0 items-center gap-3"><Upload size={18} className="shrink-0 text-cyan-300" /><div className="min-w-0"><h3 className="truncate font-medium">{result.product}</h3><p className="truncate text-xs text-zinc-500">{result.image}</p></div></div><span className="shrink-0 text-sm font-semibold text-lime-300">{result.similarity.toFixed(1)}%</span></article>)}</div> : <p className="text-sm text-zinc-400">No visually similar catalog images were found.</p>}</div>}
    </div>
  );
}

function PredictionsWorkspace({ predictions, loading, error, onRetry }: {
  predictions: PredictionCollection | null; loading: boolean; error: string; onRetry: () => void;
}) {
  const [monitoring, setMonitoring] = useState<{
    metrics: { requestsTotal: number; errorsTotal: number; avgLatencyMs: number; errorRate: number };
    history: { items: Array<{ route: string; duration_ms: number; ok: boolean }> };
  } | null>(null);

  const [modelCards, setModelCards] = useState<Array<{ key: string; name: string; framework: string; status: string }>>([]);
  const [training, setTraining] = useState(false);

  useEffect(() => {
    void fetch("/api/ai/monitoring?limit=12", { cache: "no-store" })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (body?.metrics && Array.isArray(body?.history?.items)) setMonitoring(body);
      })
      .catch(() => undefined);
    void fetch("/api/ai/models", { cache: "no-store" })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (Array.isArray(body?.items)) setModelCards(body.items);
      })
      .catch(() => undefined);
  }, []);

  async function queueTraining() {
    setTraining(true);
    try {
      await fetch("/api/system/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "ai.train.recommendations" }),
      });
    } finally {
      setTraining(false);
    }
  }

  return (
    <div>
      <WorkspaceHeading title="AI Prediction History" description="Recommendations, insights, inventory intelligence, and visual search runs persisted in PostgreSQL with engine monitoring." />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {monitoring && (
        <div className="nc-card mb-5 grid gap-3 bg-black/20 p-4 sm:grid-cols-4">
          <div><p className="text-xs text-zinc-500">Engine requests</p><p className="mt-1 text-lg font-semibold">{monitoring.metrics.requestsTotal}</p></div>
          <div><p className="text-xs text-zinc-500">Avg latency</p><p className="mt-1 text-lg font-semibold">{monitoring.metrics.avgLatencyMs.toFixed(1)} ms</p></div>
          <div><p className="text-xs text-zinc-500">Error rate</p><p className="mt-1 text-lg font-semibold">{(monitoring.metrics.errorRate * 100).toFixed(1)}%</p></div>
          <div><p className="text-xs text-zinc-500">Recent routes</p><p className="mt-1 truncate text-sm text-zinc-300">{monitoring.history.items.slice(0, 3).map((item) => item.route).join(", ") || "none"}</p></div>
        </div>
      )}
      {modelCards.length > 0 && (
        <div className="mb-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-sm font-semibold">Registered local models</h4>
            <button type="button" disabled={training} onClick={() => void queueTraining()} className={btnPrimary}>
              {training ? "Queueing…" : "Train recommendations"}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {modelCards.map((model) => (
              <article key={model.key} className="nc-card rounded-[19px] bg-black/20 p-4">
                <p className="font-semibold text-[#A3E635]">{model.name}</p>
                <p className="mt-1 text-xs text-zinc-400">{model.framework} · {model.status}</p>
              </article>
            ))}
          </div>
        </div>
      )}
      {!loading && !error && predictions && (
        predictions.items.length === 0
          ? <p className="text-sm text-zinc-400">No AI predictions stored yet. Open AI Recommendations or Demand Forecast to generate the first entry.</p>
          : <div className="space-y-3">
              {predictions.items.map((item) => (
                <article key={item.id} className="nc-card rounded-[19px] bg-black/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-[#A3E635]">{item.kind}</h3>
                    <span className="text-xs text-zinc-500">{new Date(item.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">{item.model ?? "local model"}</p>
                  <pre className="mt-3 overflow-x-auto rounded-[12px] bg-black/40 p-3 text-[11px] text-zinc-300">{JSON.stringify(item.output, null, 2)}</pre>
                </article>
              ))}
            </div>
      )}
    </div>
  );
}

function SettingsWorkspace({ bundle, loading, error, onRetry, googleOAuthEnabled = false }: {
  bundle: { profile: Profile; settings: Settings; inventory: Inventory } | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  googleOAuthEnabled?: boolean;
}) {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [bio, setBio] = useState("");
  const [threshold, setThreshold] = useState(5);
  const [currency, setCurrency] = useState("USD");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [rangeDays, setRangeDays] = useState(7);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveOk, setSaveOk] = useState("");
  const [inventoryIntel, setInventoryIntel] = useState<{
    confidence?: number;
    items: Array<{ id: string; name: string; sku: string; risk: string; recommendedReorder: number; confidence: number }>;
  } | null>(null);

  useEffect(() => {
    if (!bundle) return;
    const timer = window.setTimeout(() => {
      setName(bundle.profile.name);
      setCompany(bundle.profile.company ?? "");
      setBio(bundle.profile.bio ?? "");
      setThreshold(bundle.settings.lowStockThreshold);
      setCurrency(bundle.settings.preferredCurrency);
      setEmailNotifications(bundle.settings.emailNotifications);
      setRangeDays(bundle.settings.dashboardRangeDays);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [bundle]);

  useEffect(() => {
    if (!bundle) return;
  void fetch("/api/ai/inventory-intelligence", { cache: "no-store" })
    .then(async (response) => (response.ok ? response.json() : null))
    .then((body) => {
      if (body?.items) setInventoryIntel(body);
    })
    .catch(() => undefined);
  }, [bundle]);

  async function save() {
    setSaving(true);
    setSaveError("");
    setSaveOk("");
    try {
      const [profileResponse, settingsResponse] = await Promise.all([
        fetch("/api/profile", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, company: company || null, bio: bio || null }),
        }),
        fetch("/api/settings", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            lowStockThreshold: threshold,
            preferredCurrency: currency,
            emailNotifications,
            dashboardRangeDays: rangeDays,
          }),
        }),
      ]);
      if (!profileResponse.ok || !settingsResponse.ok) throw new Error("Unable to save workspace settings.");
      setSaveOk("Profile and settings saved.");
      onRetry();
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Unable to save workspace settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <WorkspaceHeading title="Settings" description="Account profile, notification preferences, and live inventory thresholds from PostgreSQL." />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && bundle && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["Inventory units", bundle.inventory.summary.units],
              ["Low stock SKUs", bundle.inventory.summary.lowStock],
              ["Active products", bundle.inventory.summary.products - bundle.inventory.summary.inactive],
            ].map(([label, value]) => (
              <div key={label} className="nc-card rounded-[19px] bg-black/20 p-4">
                <p className="text-xs text-zinc-500">{label}</p>
                <p className="mt-2 text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <GoogleAccountLink enabled={googleOAuthEnabled} />
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm text-zinc-300">Name<input className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label className="grid gap-2 text-sm text-zinc-300">Company<input className={fieldClass} value={company} onChange={(event) => setCompany(event.target.value)} /></label>
            <label className="grid gap-2 text-sm text-zinc-300 md:col-span-2">Bio<textarea className={fieldClass} rows={3} value={bio} onChange={(event) => setBio(event.target.value)} /></label>
            <label className="grid gap-2 text-sm text-zinc-300">Low-stock threshold<input type="number" min={0} className={fieldClass} value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} /></label>
            <label className="grid gap-2 text-sm text-zinc-300">Preferred currency<input className={fieldClass} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} maxLength={3} /></label>
            <label className="grid gap-2 text-sm text-zinc-300">Dashboard range
              <select className={fieldClass} value={rangeDays} onChange={(event) => setRangeDays(Number(event.target.value))}>
                <option value={7} className="bg-[#101019]">7 days</option>
                <option value={30} className="bg-[#101019]">30 days</option>
                <option value={90} className="bg-[#101019]">90 days</option>
              </select>
            </label>
            <label className="flex items-center gap-3 text-sm text-zinc-300">
              <input type="checkbox" checked={emailNotifications} onChange={(event) => setEmailNotifications(event.target.checked)} />
              Email notifications enabled
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={saving} onClick={() => void save()} className={btnPrimary}>{saving ? "Saving…" : "Save changes"}</button>
            {saveOk && <p className="text-sm text-[#A3E635]" role="status">{saveOk}</p>}
            {saveError && <p className="text-sm text-red-300" role="alert">{saveError}</p>}
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold">Inventory snapshot</h4>
            {bundle.inventory.items.length === 0 ? (
              <p className="text-sm text-zinc-400">No products yet.</p>
            ) : (
              <ul className="space-y-2">
                {bundle.inventory.items.slice(0, 12).map((item) => (
                  <li key={item.id} className="nc-card flex items-center justify-between gap-3 rounded-[12px] bg-black/20 px-3 py-2 text-sm">
                    <span className="truncate">{item.name} · {item.sku}</span>
                    <span className={item.lowStock ? "text-amber-300" : "text-[#A3E635]"}>{item.stock} units</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {inventoryIntel && inventoryIntel.items.length > 0 && (
            <div>
              <h4 className="mb-3 text-sm font-semibold">AI inventory outlook</h4>
              {typeof inventoryIntel.confidence === "number" && (
                <p className="mb-3 text-sm text-purple-300">Model confidence: {inventoryIntel.confidence.toFixed(1)}%</p>
              )}
              <ul className="space-y-2">
                {inventoryIntel.items.filter((item) => item.risk !== "stable").slice(0, 8).map((item) => (
                  <li key={item.id} className="nc-card flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-black/20 px-3 py-2 text-sm">
                    <span className="truncate">{item.name} · {item.sku}</span>
                    <span className="text-amber-200">{item.risk} · reorder {item.recommendedReorder}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SystemWorkspace({ health, loading, error, onRetry }: {
  health: Health | null; loading: boolean; error: string; onRetry: () => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="System Health" description="Live checks for this Next.js service, PostgreSQL, and the local Python AI Engine." />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && health && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">{[
            ["Next.js API", "online"],
            ["PostgreSQL", health.database],
            ["Local AI Engine", health.aiEngine],
            ["Recommendation model", health.models?.recommendations ?? "unavailable"],
            ["Visual Search weights", health.models?.visualSearch ?? "unavailable"],
            ["Insights engine", health.models?.insights ?? "unavailable"],
            ["Inventory intelligence", health.models?.inventory ?? "unavailable"],
            ["Model monitoring", health.models?.monitoring ?? "unavailable"],
          ].map(([label, status]) => <div key={label} className="nc-card flex items-center justify-between gap-3 bg-black/20 p-4"><span className="text-sm text-zinc-300">{label}</span><span className={`rounded-full px-3 py-1 text-xs ${status === "online" || status === "ready" ? "bg-lime-400/10 text-lime-300" : "bg-amber-400/10 text-amber-300"}`}>{status}</span></div>)}</div>
          {health.aiMonitoring && (
            <div className="nc-card mt-4 grid gap-3 bg-black/20 p-4 sm:grid-cols-3">
              <MetricTile label="Engine requests" value={String(health.aiMonitoring.requestsTotal)} />
              <MetricTile label="Avg latency" value={`${health.aiMonitoring.avgLatencyMs.toFixed(1)} ms`} />
              <MetricTile label="Error rate" value={`${(health.aiMonitoring.errorRate * 100).toFixed(1)}%`} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function WorkspaceHeading({ title, description }: { title: string; description: string }) {
  return <div className="mb-6"><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-lime-400">Live workspace</p><h3 className="text-2xl font-bold">{title}</h3><p className="mt-2 text-sm text-zinc-400">{description}</p></div>;
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-zinc-500">{label}</p><p className="mt-1 text-lg font-semibold text-[#A3E635]">{value}</p></div>;
}
