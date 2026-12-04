"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { AlertCircle, LoaderCircle, Search, Upload } from "lucide-react";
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
  reason: z.string(),
});
const insightsSchema = z.object({
  label: z.string(),
  history: z.array(z.object({ date: z.string(), orders: z.number(), sales: z.string() })),
  forecast: z.object({ status: z.string(), note: z.string(), forecast: z.array(z.number()).optional() }).passthrough(),
  segments: z.object({ status: z.string(), note: z.string(), counts: z.array(z.number()).optional() }).passthrough(),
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
  | { page: "System Health" | "AI Models"; data: Health };

const pageEndpoints: Record<string, string> = {
  Products: "/api/products?page=1&limit=100",
  Customers: "/api/customers?page=1&limit=100",
  Datasets: "/api/datasets?page=1&limit=100",
  Analytics: "/api/analytics/sales",
  "AI Recommendations": "/api/recommendations?limit=10",
  "Demand Forecast": "/api/ai/commerce-insights",
  "Customer Insights": "/api/ai/commerce-insights",
  "System Health": "/api/system/health",
  "AI Models": "/api/system/health",
};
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
  if (page === "System Health" || page === "AI Models") return { page, data: await loadJSON(endpoint, systemHealthSchema, signal) };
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

export default function ModuleWorkspace({ page }: { page: string }) {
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
    <section className="nc-card w-full max-w-5xl p-5 text-left md:p-8 min-[1920px]:max-w-6xl">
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
      {(page === "System Health" || page === "AI Models") && (
        <SystemWorkspace
          health={resource && (resource.page === "System Health" || resource.page === "AI Models") ? resource.data : null}
          loading={loading}
          error={error}
          onRetry={reload}
        />
      )}
    </section>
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
        description="Local NumPy models scored on your order history. Demonstration quality is not claimed."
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
            </article>
          )}
          {page === "Customer Insights" && (
            <>
              <article className="nc-card bg-black/20 p-4">
                <p className="text-xs uppercase text-zinc-500">{insights.segments.status}</p>
                <p className="mt-2 text-sm text-zinc-300">{insights.segments.note}</p>
                {insights.segments.counts && <p className="mt-3 text-purple-300">Segment sizes: {insights.segments.counts.join(", ")}</p>}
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
      <div className="h-20 animate-pulse rounded-[15px] bg-white/5" />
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
      <div className="grid gap-3 sm:grid-cols-2">{!loading && !error && recommendations?.map((item) => <article key={item.id} className="nc-card border-purple-500/25 bg-purple-500/[0.06] p-4 shadow-[0_0_20px_rgba(168,85,247,0.08)]"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{item.name}</h3><p className="mt-1 text-xs text-zinc-500">{item.category} · {item.sku}</p></div><span className="nc-control border-0 bg-lime-400/10 px-2 py-1 text-sm font-semibold text-lime-300">{item.score.toFixed(1)}%</span></div><div className="mt-4 flex items-center justify-between text-sm"><span className="text-zinc-400">{item.reason}</span><span>{formatPrice(item.price)}</span></div></article>)}</div>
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

function SystemWorkspace({ health, loading, error, onRetry }: {
  health: Health | null; loading: boolean; error: string; onRetry: () => void;
}) {
  return (
    <div>
      <WorkspaceHeading title="System Health" description="Live checks for this Next.js service, PostgreSQL, and the local Python AI Engine." />
      <ResourceState loading={loading} error={error} onRetry={onRetry} />
      {!loading && !error && health && <div className="grid gap-3 sm:grid-cols-2">{[
        ["Next.js API", "online"],
        ["PostgreSQL", health.database],
        ["Local AI Engine", health.aiEngine],
        ["Recommendation model", health.models?.recommendations ?? "unavailable"],
        ["Visual Search weights", health.models?.visualSearch ?? "unavailable"],
      ].map(([label, status]) => <div key={label} className="nc-card flex items-center justify-between gap-3 bg-black/20 p-4"><span className="text-sm text-zinc-300">{label}</span><span className={`rounded-full px-3 py-1 text-xs ${status === "online" || status === "ready" ? "bg-lime-400/10 text-lime-300" : "bg-amber-400/10 text-amber-300"}`}>{status}</span></div>)}</div>}
    </div>
  );
}

function WorkspaceHeading({ title, description }: { title: string; description: string }) {
  return <div className="mb-6"><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-lime-400">Live workspace</p><h3 className="text-2xl font-bold">{title}</h3><p className="mt-2 text-sm text-zinc-400">{description}</p></div>;
}
