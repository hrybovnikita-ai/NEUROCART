"use client";

import { useEffect, useState } from "react";
import DataTable from "@/components/ui/DataTable";
import { NcBadge, NcButton, NcInput, NcPanel, NcStat } from "@/components/ui/design-system";

type TeamState = {
  workspace: { id: string; name: string; slug: string; ownerId: string };
  members: Array<{ id: string; email: string; role: string; status: string; userId: string | null; createdAt: string }>;
};

export function TeamWorkspaceHub() {
  const [data, setData] = useState<TeamState | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"VIEWER" | "EDITOR" | "ADMIN">("VIEWER");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const response = await fetch("/api/team", { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load team workspace.");
    setData(await response.json());
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function invite() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/team", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "invite", email, role }),
      });
      if (!response.ok) throw new Error("Invite failed.");
      setEmail("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invite failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(memberId: string) {
    setBusy(true);
    try {
      await fetch("/api/team", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "remove", memberId }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <NcPanel
      title="Team Workspace"
      subtitle="Invite collaborators with workspace isolation. Owner data stays scoped to your workspace."
    >
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <NcStat label="Workspace" value={data.workspace.name} />
            <NcStat label="Slug" value={data.workspace.slug} />
            <NcStat label="Members" value={data.members.length} />
          </div>
          <div className="flex flex-wrap gap-2">
            <NcInput
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="teammate@company.com"
              className="max-w-xs"
            />
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as typeof role)}
              className="rounded-[12px] border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
            >
              <option value="VIEWER">Viewer</option>
              <option value="EDITOR">Editor</option>
              <option value="ADMIN">Admin</option>
            </select>
            <NcButton disabled={busy || !email.includes("@")} onClick={() => void invite()}>
              Invite
            </NcButton>
          </div>
          <DataTable
            rows={data.members}
            columns={[
              { key: "email", label: "Email" },
              { key: "role", label: "Role", render: (row) => <NcBadge>{row.role}</NcBadge> },
              {
                key: "status",
                label: "Status",
                render: (row) => <NcBadge tone={row.status === "active" ? "lime" : "zinc"}>{row.status}</NcBadge>,
              },
              { key: "createdAt", label: "Joined", render: (row) => new Date(row.createdAt).toLocaleString() },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            {data.members
              .filter((member) => member.userId !== data.workspace.ownerId)
              .map((member) => (
                <NcButton key={member.id} variant="danger" disabled={busy} onClick={() => void remove(member.id)}>
                  Remove {member.email}
                </NcButton>
              ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-zinc-400">Loading team…</p>
      )}
    </NcPanel>
  );
}

export function FeatureFlagsHub() {
  const [items, setItems] = useState<
    Array<{ id: string; key: string; enabled: boolean; description: string | null; rolloutPct: number }>
  >([]);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/flags", { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load feature flags.");
    const body = await response.json();
    setItems(body.items ?? []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function toggle(key: string, enabled: boolean) {
    await fetch("/api/flags", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, enabled }),
    });
    await load();
  }

  return (
    <NcPanel title="Feature Flags" subtitle="Roll out advanced modules gradually with owner-scoped flags.">
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="space-y-3">
        {items.map((flag) => (
          <div
            key={flag.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-[15px] border border-white/10 bg-black/25 px-4 py-3"
          >
            <div>
              <p className="font-medium text-white">{flag.key}</p>
              <p className="text-sm text-zinc-400">{flag.description}</p>
            </div>
            <div className="flex items-center gap-3">
              <NcBadge tone={flag.enabled ? "lime" : "zinc"}>{flag.enabled ? "on" : "off"} · {flag.rolloutPct}%</NcBadge>
              <NcButton variant="ghost" onClick={() => void toggle(flag.key, !flag.enabled)}>
                {flag.enabled ? "Disable" : "Enable"}
              </NcButton>
            </div>
          </div>
        ))}
      </div>
    </NcPanel>
  );
}

export function FraudDetectionHub() {
  const [result, setResult] = useState<{
    model?: string;
    flagged?: number;
    items?: Array<{ id: string | number; risk: number; label: string; reasons: string[] }>;
    status?: string;
    reason?: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ai/fraud", { method: "POST" });
      if (!response.ok) throw new Error("Fraud scoring failed.");
      setResult(await response.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <NcPanel
      title="AI Fraud Detection"
      subtitle="Local IsolationForest scoring over workspace orders — no paid APIs."
      actions={
        <NcButton disabled={busy} onClick={() => void run()}>
          {busy ? "Scoring…" : "Score orders"}
        </NcButton>
      }
    >
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      {result ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <NcStat label="Model" value={result.model ?? "—"} />
            <NcStat label="Flagged" value={result.flagged ?? 0} />
            <NcStat label="Status" value={result.status ?? "—"} />
          </div>
          <DataTable
            rows={(result.items ?? []).map((item) => ({ ...item, id: String(item.id) }))}
            columns={[
              { key: "id", label: "Order" },
              { key: "risk", label: "Risk", render: (row) => row.risk.toFixed(3) },
              {
                key: "label",
                label: "Label",
                render: (row) => <NcBadge tone={row.label === "review" ? "rose" : "lime"}>{row.label}</NcBadge>,
              },
              { key: "reasons", label: "Reasons", render: (row) => row.reasons.join(", ") || "—" },
            ]}
          />
        </>
      ) : (
        <p className="text-sm text-zinc-400">Run scoring to inspect anomalous orders.</p>
      )}
    </NcPanel>
  );
}

export function SentimentHub() {
  const [text, setText] = useState("Great quality and fast delivery. Highly recommend.");
  const [result, setResult] = useState<{
    model?: string;
    summary?: { positive: number; neutral: number; negative: number };
    items?: Array<{ id: string | number; text: string; label: string; score: number; confidence: number }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const response = await fetch("/api/ai/sentiment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: [{ id: "manual", text }] }),
      });
      setResult(await response.json());
    } finally {
      setBusy(false);
    }
  }

  return (
    <NcPanel title="AI Sentiment Analysis" subtitle="Local lexicon sentiment for feedback and customer notes.">
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="min-h-24 w-full rounded-[15px] border border-white/10 bg-black/40 p-3 text-sm text-white"
      />
      <NcButton disabled={busy || !text.trim()} onClick={() => void run()}>
        {busy ? "Analyzing…" : "Analyze"}
      </NcButton>
      {result?.summary ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <NcStat label="Model" value={result.model ?? "—"} />
          <NcStat label="Positive" value={result.summary.positive} />
          <NcStat label="Neutral" value={result.summary.neutral} />
          <NcStat label="Negative" value={result.summary.negative} />
        </div>
      ) : null}
      {result?.items ? (
        <DataTable
          rows={result.items.map((item) => ({ ...item, id: String(item.id) }))}
          columns={[
            { key: "text", label: "Text" },
            { key: "label", label: "Label" },
            { key: "score", label: "Score", render: (row) => row.score.toFixed(3) },
            { key: "confidence", label: "Confidence", render: (row) => row.confidence.toFixed(3) },
          ]}
        />
      ) : null}
    </NcPanel>
  );
}

export function AutoMLHub() {
  const [result, setResult] = useState<{
    status?: string;
    winner?: string;
    metrics?: { accuracy: number; f1: number };
    candidates?: Array<{ name: string; accuracy: number; f1: number }>;
    reason?: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const response = await fetch("/api/ai/automl", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      setResult(await response.json());
    } finally {
      setBusy(false);
    }
  }

  return (
    <NcPanel
      title="AutoML Studio"
      subtitle="Train and compare local sklearn models, then pick a winner by F1/accuracy."
      actions={
        <NcButton disabled={busy} onClick={() => void run()}>
          {busy ? "Training…" : "Run AutoML"}
        </NcButton>
      }
    >
      {result ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <NcStat label="Status" value={result.status ?? "—"} />
            <NcStat label="Winner" value={result.winner ?? result.reason ?? "—"} />
            <NcStat
              label="F1 / Acc"
              value={
                result.metrics
                  ? `${result.metrics.f1.toFixed(3)} / ${result.metrics.accuracy.toFixed(3)}`
                  : "—"
              }
            />
          </div>
          <DataTable
            rows={(result.candidates ?? []).map((item) => ({ ...item, id: item.name }))}
            columns={[
              { key: "name", label: "Model" },
              { key: "accuracy", label: "Accuracy", render: (row) => row.accuracy.toFixed(4) },
              { key: "f1", label: "F1", render: (row) => row.f1.toFixed(4) },
            ]}
          />
        </>
      ) : (
        <p className="text-sm text-zinc-400">Uses workspace product stock labels when no dataset is supplied.</p>
      )}
    </NcPanel>
  );
}

export function QADashboardHub() {
  const [rbac, setRbac] = useState<{ role?: string; permissions?: string[] } | null>(null);
  const [flags, setFlags] = useState(0);
  const [health, setHealth] = useState<{ status?: string } | null>(null);
  const [bugs, setBugs] = useState(0);
  const [mutation, setMutation] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void Promise.all([
        fetch("/api/rbac").then((r) => r.json()).then(setRbac).catch(() => null),
        fetch("/api/flags").then((r) => r.json()).then((body) => setFlags(body.items?.length ?? 0)).catch(() => null),
        fetch("/api/system/health").then((r) => r.json()).then(setHealth).catch(() => null),
        fetch("/api/qa/summary").then((r) => r.json()).then((body) => setBugs(body.bugs ?? 0)).catch(() => null),
        fetch("/api/qa/mutation").then((r) => r.json()).then((body) => setMutation(body.aggregateScore ?? null)).catch(() => null),
      ]);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <NcPanel title="Automated QA Dashboard" subtitle="WCAG, contracts, mutation scoring, and automated bug reporting.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <NcStat label="Role" value={rbac?.role ?? "—"} />
        <NcStat label="Permissions" value={rbac?.permissions?.length ?? 0} />
        <NcStat label="Feature flags" value={flags} />
        <NcStat label="System" value={health?.status ?? "unknown"} />
        <NcStat label="Bug reports" value={bugs} />
        <NcStat label="Mutation score" value={mutation == null ? "—" : `${Math.round(mutation * 100)}%`} />
      </div>
      <div className="rounded-[15px] border border-white/10 bg-black/25 p-4 text-sm text-zinc-300">
        <p>CI covers typecheck, lint, vitest, auth, schema integrity, AI unit tests, Playwright a11y, contracts, and k6 inspect.</p>
        <p className="mt-2 text-zinc-500">
          Load, security, backup restore, and chaos suites run only with isolated env flags — never against production.
        </p>
      </div>
    </NcPanel>
  );
}
