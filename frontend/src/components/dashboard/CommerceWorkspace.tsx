"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { customerCreateSchema, productCreateSchema, orderCreateSchema } from "@/lib/api/schemas";

const product = z.object({ id: z.string(), name: z.string(), sku: z.string(), category: z.string(), price: z.string(), stock: z.number(), isActive: z.boolean() });
const customer = z.object({ id: z.string(), name: z.string(), email: z.string().nullable(), phone: z.string().nullable(), company: z.string().nullable() });
const order = z.object({ id: z.string(), orderNumber: z.string(), status: z.string(), total: z.string(), currency: z.string(), customer: customer, items: z.array(z.object({ productName: z.string(), quantity: z.number() })) });
type Row = z.infer<typeof product> | z.infer<typeof customer> | z.infer<typeof order>;
type Kind = "Products" | "Customers" | "Orders";
const statuses = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];
const control = "nc-control w-full min-w-0 px-3 py-2 text-sm text-white";
const button = "nc-btn nc-control px-3 py-2 text-sm disabled:opacity-40";
const blank = { name: "", sku: "", category: "Uncategorized", price: "", stock: "0", email: "", phone: "", company: "" };

async function jsonRequest(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (response.status === 401) throw new Error("SESSION_EXPIRED");
  const body = await response.json();
  if (!response.ok) {
    const issues = body.error?.issues?.map((issue: { path: string; message: string }) => `${issue.path}: ${issue.message}`).join(" ");
    throw new Error(issues || body.error?.message || "The request failed. Please try again.");
  }
  return body;
}

export default function CommerceWorkspace({ kind }: { kind: Kind }) {
  const router = useRouter();
  const endpoint = `/api/${kind.toLowerCase()}`;
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [draft, setDraft] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [products, setProducts] = useState<z.infer<typeof product>[]>([]);
  const [customers, setCustomers] = useState<z.infer<typeof customer>[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState([{ productId: "", quantity: 1 }]);
  const [currency, setCurrency] = useState("USD");

  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const body = await jsonRequest(`${endpoint}?${new URLSearchParams({ page: String(page), limit: "20", q: query })}`, { signal: abort.signal });
        const collection = z.object({ data: z.array(kind === "Products" ? product : kind === "Customers" ? customer : order), pagination: z.object({ totalPages: z.number() }) }).parse(body);
        if (abort.signal.aborted) return;
        setRows(collection.data); setPages(collection.pagination.totalPages);
        if (page > 1 && page > collection.pagination.totalPages) { setPage(Math.max(1, collection.pagination.totalPages)); }
        if (kind === "Orders") {
          // Load every option page so catalogs larger than 100 remain usable.
          async function options<T>(path: string, schema: z.ZodType<T>): Promise<T[]> {
            const values: T[] = [];
            for (let index = 1; ; index++) {
              const response = await jsonRequest(`${path}&page=${index}&limit=100`, { signal: abort.signal });
              const parsed = z.object({ data: z.array(schema), pagination: z.object({ totalPages: z.number() }) }).parse(response);
              values.push(...parsed.data);
              if (index >= parsed.pagination.totalPages) return values;
            }
          }
          const [catalog, people] = await Promise.all([options("/api/products?isActive=true", product), options("/api/customers?", customer)]);
          if (!abort.signal.aborted) { setProducts(catalog); setCustomers(people); }
        }
      } catch (cause) {
        if (abort.signal.aborted) return;
        if (cause instanceof Error && cause.message === "SESSION_EXPIRED") {
          router.push("/sign-in");
          return;
        }
        setError(cause instanceof Error ? cause.message : "Unable to load data.");
      }
      finally { if (!abort.signal.aborted) setLoading(false); }
    }
    void load();
    return () => abort.abort();
  }, [endpoint, kind, page, query, revision, router]);

  function reload() { setLoading(true); setError(""); setRevision(value => value + 1); }
  async function mutate(path: string, method: string, body?: unknown) {
    setPending(true); setMutationError(""); setMessage("");
    try {
      await jsonRequest(path, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      setMessage("Changes saved."); reload(); router.refresh(); return true;
    } catch (cause) {
      if (cause instanceof Error && cause.message === "SESSION_EXPIRED") {
        router.push("/sign-in");
        return false;
      }
      setMutationError(cause instanceof Error ? cause.message : "Unable to save changes.");
      return false;
    }
    finally { setPending(false); }
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = kind === "Products" ? { name: draft.name, sku: draft.sku, category: draft.category, price: Number(draft.price), stock: Number(draft.stock) }
      : kind === "Customers" ? { name: draft.name, email: draft.email || null, phone: draft.phone || null, company: draft.company || null }
      : { customerId, currency, items: lines };
    const parsed = (kind === "Products" ? productCreateSchema : kind === "Customers" ? customerCreateSchema : orderCreateSchema).safeParse(input);
    if (!parsed.success) { setMutationError(parsed.error.issues.map(issue => issue.message).join(" ")); return; }
    if (await mutate(editing ? `${endpoint}/${editing}` : endpoint, editing ? "PATCH" : "POST", parsed.data)) {
      setDraft(blank); setEditing(null); setLines([{ productId: "", quantity: 1 }]);
    }
  }
  function edit(row: Row) {
    if (!("name" in row)) return;
    setEditing(row.id); setMutationError("");
    setDraft({ ...blank, name: row.name, ...("sku" in row ? { sku: row.sku, category: row.category, price: row.price, stock: String(row.stock) } : { email: row.email ?? "", phone: row.phone ?? "", company: row.company ?? "" }) });
  }
  function field(name: keyof typeof blank, label: string, type = "text", required = false) {
    return <label className="grid gap-2 text-sm text-zinc-300">{label}<input className={control} name={name} type={type} required={required} min={type === "number" ? 0 : undefined} step={name === "price" ? "0.01" : "1"} value={draft[name]} onChange={event => setDraft({ ...draft, [name]: event.target.value })} /></label>;
  }
  return <section className="nc-card mx-auto w-full max-w-[1920px] space-y-6 overflow-x-auto p-4 md:p-7 min-[2560px]:max-w-[2240px]" aria-label={`${kind} workspace`}>
    <div><h2 className="text-xl font-semibold">Your {kind}</h2><p className="mt-2 text-sm text-zinc-400">Live records from your account. Changes update your inventory and analytics.</p></div>
    <form onSubmit={save} className="nc-card space-y-4 bg-black/20 p-4" aria-label={`${kind} form`}>
      <h3 className="font-medium text-purple-300">{editing ? "Edit" : "Create"} {kind === "Products" ? "product" : kind === "Customers" ? "customer" : "order"}</h3>
      <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kind === "Products" && <>{field("name", "Product name", "text", true)}{field("sku", "SKU", "text", true)}{field("category", "Category", "text", true)}{field("price", "Price (USD)", "number", true)}{field("stock", "Stock", "number", true)}</>}
        {kind === "Customers" && <>{field("name", "Customer name", "text", true)}{field("email", "Email", "email")}{field("phone", "Phone")}{field("company", "Company")}</>}
        {kind === "Orders" && <>
          <label className="grid gap-2 text-sm">Customer<select required value={customerId} onChange={event => setCustomerId(event.target.value)} className={control}><option value="">Select customer</option>{customers.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
          <label className="grid gap-2 text-sm">Currency<select value={currency} onChange={event => setCurrency(event.target.value)} className={control}><option>USD</option><option>EUR</option><option>UAH</option></select></label>
          <p className="text-xs text-zinc-400">Prices are recorded in the selected currency; no currency conversion is performed.</p>
          {lines.map((line, index) => <div key={index} className="col-span-full grid min-w-0 gap-3 sm:grid-cols-[1fr_120px_auto]">
            <label className="grid min-w-0 gap-2 text-sm">Product {index + 1}<select required value={line.productId} onChange={event => setLines(lines.map((value, i) => i === index ? { ...value, productId: event.target.value } : value))} className={control}><option value="">Select product</option>{products.map(item => <option key={item.id} value={item.id}>{item.name} — {item.stock} in stock</option>)}</select></label>
            <label className="grid gap-2 text-sm">Quantity {index + 1}<input required type="number" min="1" max="100000" value={line.quantity} onChange={event => setLines(lines.map((value, i) => i === index ? { ...value, quantity: Number(event.target.value) } : value))} className={control} /></label>
            <button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== index))} className={button}>Remove line {index + 1}</button>
          </div>)}
          <button type="button" disabled={lines.length >= 100} onClick={() => setLines([...lines, { productId: "", quantity: 1 }])} className={button}>Add line</button>
        </>}
      </fieldset>
      <div className="flex flex-wrap gap-3"><button disabled={pending || (kind === "Orders" && (loading || !products.length || !customers.length))} className="nc-btn nc-btn-primary px-4 py-3 disabled:opacity-50">{pending ? "Saving…" : editing ? "Save changes" : `Create ${kind === "Products" ? "product" : kind === "Customers" ? "customer" : "order"}`}</button>{editing && <button type="button" onClick={() => { setEditing(null); setDraft(blank); }} className={button}>Cancel edit</button>}</div>
      {kind === "Orders" && !loading && (!products.length || !customers.length) && <p className="text-sm text-zinc-400">Add a product and customer before creating an order.</p>}
    </form>
    {mutationError && <p role="alert" className="text-sm text-red-300">{mutationError}</p>}
    {message && <p role="status" className="text-sm text-lime-300">{message}</p>}
    <form className="flex gap-3" onSubmit={event => { event.preventDefault(); setPage(1); setQuery(search); reload(); }}><input aria-label={`Search ${kind.toLowerCase()}`} placeholder={`Search ${kind.toLowerCase()}`} className={control} value={search} onChange={event => setSearch(event.target.value)} /><button className={button}>Search</button></form>
    {loading ? <p role="status">Loading live records…</p> : error ? <div role="alert" className="text-red-300">{error} <button onClick={reload} className={button}>Retry</button></div> : <>
      {!rows.length && <p className="text-zinc-400">No {kind.toLowerCase()} found.</p>}
      <div className="grid gap-3">{rows.map(row => <article key={row.id} className="nc-card min-w-0 space-y-3 bg-black/20 p-4">
        <h3 className="break-words font-semibold">{"orderNumber" in row ? row.orderNumber : row.name}</h3>
        {"sku" in row ? <p className="break-words text-sm text-zinc-300">{row.sku} · {row.category} · USD {row.price} · Stock: {row.stock} · {row.isActive ? "Active" : "Archived"}</p>
          : "orderNumber" in row ? <><p className="text-lime-300">{row.customer.name} · {row.currency} {row.total}</p><p className="break-words text-sm text-zinc-400">{row.items.map(item => `${item.productName} × ${item.quantity}`).join(", ")}</p><label className="grid max-w-xs gap-2 text-sm">Order status<select aria-label={`Status ${row.orderNumber}`} disabled={pending} className={control} value={row.status} onChange={event => void mutate(`${endpoint}/${row.id}`, "PATCH", { status: event.target.value })}>{statuses.map(status => <option key={status}>{status}</option>)}</select></label></>
          : <p className="break-words text-sm text-zinc-300">{[row.email, row.phone, row.company].filter(Boolean).join(" · ") || "No contact details"}</p>}
        <div className="flex flex-wrap gap-2">
          {!("orderNumber" in row) && <button disabled={pending} onClick={() => edit(row)} className={button}>Edit {row.name}</button>}
          {"sku" in row && <button disabled={pending} onClick={() => void mutate(`${endpoint}/${row.id}`, "PATCH", { isActive: !row.isActive })} className={button}>{row.isActive ? "Archive" : "Activate"}</button>}
          {deleting === row.id ? <><span className="text-sm text-zinc-300">Delete this record?</span><button disabled={pending} onClick={async () => { if (await mutate(`${endpoint}/${row.id}`, "DELETE")) setDeleting(null); }} className={button}>Confirm delete</button><button onClick={() => setDeleting(null)} className={button}>Keep record</button></> : <button disabled={pending} onClick={() => setDeleting(row.id)} className={button}>Delete</button>}
        </div>
      </article>)}</div>
      <div className="flex items-center gap-3"><button disabled={page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }} className={button}>Previous</button><span className="text-sm text-zinc-400">Page {page} of {Math.max(1, pages)}</span><button disabled={page >= pages} onClick={() => { setLoading(true); setPage(page + 1); }} className={button}>Next</button></div>
    </>}
  </section>;
}
