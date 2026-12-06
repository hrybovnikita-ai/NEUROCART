"use client";

import { useEffect, useState } from "react";
import { NcBadge, NcButton, NcInput, NcPanel, NcStat } from "@/components/ui/design-system";

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

function ErrorNote({ error }: { error: string }) {
  if (!error) return null;
  return <p className="rounded-[15px] border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-100">{error}</p>;
}

export function TaskSchedulerHub() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [name, setName] = useState("Nightly recommendations");
  const [cron, setCron] = useState("0 2 * * *");
  const [error, setError] = useState("");

  const refresh = () =>
    getJson("/api/scheduler")
      .then((body) => setItems(body.items ?? []))
      .catch((err) => setError(err.message));

  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <NcPanel title="Advanced Task Scheduler" subtitle="Cron schedules enqueue durable Postgres jobs with owner isolation.">
      <ErrorNote error={error} />
      <div className="grid gap-3 md:grid-cols-3">
        <NcInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Task name" />
        <NcInput value={cron} onChange={(e) => setCron(e.target.value)} placeholder="Cron expression" />
        <NcButton
          onClick={() => {
            setError("");
            void postJson("/api/scheduler", {
              action: "create",
              name,
              cron,
              jobKind: "ai.train.recommendations",
            })
              .then(() => refresh())
              .catch((err) => setError(err.message));
          }}
        >
          Schedule
        </NcButton>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={String(item.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-[15px] border border-white/10 bg-black/25 px-3 py-2 text-sm">
            <div>
              <p className="font-medium text-white">{String(item.name)}</p>
              <p className="text-zinc-400">{String(item.cron)} → {String(item.jobKind)}</p>
            </div>
            <NcBadge tone={item.enabled ? "lime" : "zinc"}>{item.enabled ? "enabled" : "paused"}</NcBadge>
          </div>
        ))}
      </div>
    </NcPanel>
  );
}

export function EventBusHub() {
  const [catalog, setCatalog] = useState<string[]>([]);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => {
      void getJson("/api/events")
        .then((body) => {
          setCatalog(body.catalog ?? []);
          setItems(body.items ?? []);
        })
        .catch((err) => setError(err.message));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <NcPanel title="Event-Driven Architecture" subtitle="Outbox events fan out to audit logs and owner webhooks.">
      <ErrorNote error={error} />
      <div className="flex flex-wrap gap-2">
        {catalog.slice(0, 12).map((event) => (
          <NcBadge key={event} tone="purple">{event}</NcBadge>
        ))}
      </div>
      <div className="space-y-2">
        {items.slice(0, 8).map((item) => (
          <div key={String(item.id)} className="rounded-[15px] border border-white/10 bg-black/25 px-3 py-2 text-sm text-zinc-300">
            <span className="text-purple-200">{String(item.eventType)}</span> · {String(item.status)}
          </div>
        ))}
      </div>
    </NcPanel>
  );
}

export function SchemaHistoryHub() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");
  const refresh = () =>
    getJson("/api/database/schema-history")
      .then((body) => setItems(body.items ?? []))
      .catch((err) => setError(err.message));

  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <NcPanel
      title="Database Version History"
      subtitle="Additive schema snapshots with checksums — never resets or deletes data."
      actions={
        <NcButton
          onClick={() => {
            setError("");
            void postJson("/api/database/schema-history", { action: "capture", label: "dashboard" })
              .then(() => refresh())
              .catch((err) => setError(err.message));
          }}
        >
          Capture snapshot
        </NcButton>
      }
    >
      <ErrorNote error={error} />
      <div className="space-y-2">
        {items.map((item) => (
          <div key={String(item.id)} className="rounded-[15px] border border-white/10 bg-black/25 px-3 py-2 text-sm">
            <p className="text-white">{String(item.label)} · {String(item.tableCount)} tables</p>
            <p className="truncate text-zinc-500">{String(item.checksum)}</p>
          </div>
        ))}
      </div>
    </NcPanel>
  );
}

export function FileManagerHub() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");
  const refresh = () =>
    getJson("/api/files")
      .then((body) => setItems(body.items ?? []))
      .catch((err) => setError(err.message));

  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <NcPanel
      title="Advanced File Management"
      subtitle="Owner-scoped uploads with checksum dedupe and quota enforcement."
      actions={
        <NcButton
          onClick={() => {
            setError("");
            const content = btoa("sku,price\nA1,10\n");
            void postJson("/api/files", {
              action: "upload",
              name: "sample.csv",
              mimeType: "text/csv",
              contentBase64: content,
              category: "dataset",
            })
              .then(() => refresh())
              .catch((err) => setError(err.message));
          }}
        >
          Upload sample CSV
        </NcButton>
      }
    >
      <ErrorNote error={error} />
      <div className="space-y-2">
        {items.map((item) => (
          <div key={String(item.id)} className="flex items-center justify-between rounded-[15px] border border-white/10 bg-black/25 px-3 py-2 text-sm">
            <span className="text-white">{String(item.name)}</span>
            <NcBadge tone="lime">{String(item.sizeBytes)} B</NcBadge>
          </div>
        ))}
      </div>
    </NcPanel>
  );
}

export function NeuralBuilderHub() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");
  const refresh = () =>
    getJson("/api/ai/neural")
      .then((body) => setItems(body.items ?? []))
      .catch((err) => setError(err.message));

  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <NcPanel
      title="Neural Network Builder"
      subtitle="Design dense/dropout graphs and compile against the local PyTorch engine."
      actions={
        <NcButton
          onClick={() => {
            setError("");
            void postJson("/api/ai/neural", {
              action: "save",
              name: "Catalog tower",
              framework: "pytorch",
              layers: [
                { type: "dense", units: 64 },
                { type: "relu" },
                { type: "dropout", rate: 0.2 },
                { type: "dense", units: 16 },
              ],
            })
              .then(() => refresh())
              .catch((err) => setError(err.message));
          }}
        >
          Save graph
        </NcButton>
      }
    >
      <ErrorNote error={error} />
      <div className="space-y-2">
        {items.map((item) => (
          <div key={String(item.id)} className="rounded-[15px] border border-white/10 bg-black/25 px-3 py-2 text-sm text-zinc-300">
            {String(item.name)} · {String(item.status)} · {String(item.framework)}
          </div>
        ))}
      </div>
    </NcPanel>
  );
}

export function DriftLabHub() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => {
      void getJson("/api/ai/drift")
        .then((body) => setItems(body.items ?? []))
        .catch((err) => setError(err.message));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <NcPanel title="AI Model Drift Detection" subtitle="Baseline metrics and relative drift checks with local engine assist.">
      <ErrorNote error={error} />
      <div className="flex flex-wrap gap-2">
        <NcButton
          onClick={() => {
            setError("");
            void postJson("/api/ai/drift", {
              action: "baseline",
              modelKey: "recommendations",
              version: "v1",
              metricName: "ndcg",
              baselineValue: 0.72,
              threshold: 0.15,
            })
              .then((body) => setItems((prev) => [body.baseline, ...prev]))
              .catch((err) => setError(err.message));
          }}
        >
          Set baseline
        </NcButton>
        <NcButton
          variant="ghost"
          onClick={() => {
            setError("");
            void postJson("/api/ai/drift", {
              action: "check",
              modelKey: "recommendations",
              version: "v1",
              metricName: "ndcg",
              currentValue: 0.5,
            })
              .then((body) => setResult(body.result ?? body))
              .catch((err) => setError(err.message));
          }}
        >
          Check drift
        </NcButton>
      </div>
      {result ? (
        <div className="rounded-[15px] border border-lime-400/20 bg-lime-500/10 p-3 text-sm text-lime-100">
          Drift {String((result as { drift?: number }).drift)} · drifted={String((result as { drifted?: boolean }).drifted)}
        </div>
      ) : null}
      <p className="text-sm text-zinc-400">{items.length} baselines stored</p>
    </NcPanel>
  );
}

export function RecommendationLabHub() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  const refresh = () =>
    getJson("/api/ai/recommendation-lab")
      .then(setData)
      .catch((err) => setError(err.message));

  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <NcPanel
      title="AI Recommendation Lab"
      subtitle="Experiment probes with resource-quota gates and local scoring."
      actions={
        <NcButton
          onClick={() => {
            setError("");
            void postJson("/api/ai/recommendation-lab", { name: "Lab probe", topK: 5 })
              .then(() => refresh())
              .catch((err) => setError(err.message));
          }}
        >
          Run probe
        </NcButton>
      }
    >
      <ErrorNote error={error} />
      <div className="grid gap-3 sm:grid-cols-3">
        <NcStat label="Experiments" value={Array.isArray(data?.experiments) ? data.experiments.length : 0} />
        <NcStat label="Predictions" value={Number(data?.predictions ?? 0)} />
        <NcStat label="Datasets" value={Number(data?.datasets ?? 0)} />
      </div>
    </NcPanel>
  );
}

export function ResourceManagerHub() {
  const [snap, setSnap] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => {
      void getJson("/api/system/resources")
        .then(setSnap)
        .catch((err) => setError(err.message));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const usage = (snap?.usage ?? {}) as Record<string, number>;
  const limits = (snap?.limits ?? {}) as Record<string, number>;

  return (
    <NcPanel title="Resource Management System" subtitle="CPU, RAM, training concurrency, file and scheduler quotas per account.">
      <ErrorNote error={error} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <NcStat label="RAM (MB)" value={`${usage.ramMb ?? "—"} / ${limits.maxRamMb ?? "—"}`} />
        <NcStat label="Train jobs" value={`${usage.activeTrainJobs ?? "—"} / ${limits.maxTrainJobs ?? "—"}`} />
        <NcStat label="Files (B)" value={`${usage.fileBytes ?? "—"}`} />
        <NcStat label="Schedules" value={`${usage.scheduledTasks ?? "—"} / ${limits.maxScheduled ?? "—"}`} />
      </div>
      <NcBadge tone={snap?.trainingAllowed ? "lime" : "rose"}>
        {snap?.trainingAllowed ? "Training allowed" : "Training blocked by quotas"}
      </NcBadge>
    </NcPanel>
  );
}
