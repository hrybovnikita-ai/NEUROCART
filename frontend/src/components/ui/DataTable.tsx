"use client";

import { useMemo, useState } from "react";
import { NcBadge, NcButton, NcInput } from "@/components/ui/design-system";

export type DataColumn<T> = {
  key: keyof T & string;
  label: string;
  editable?: boolean;
  render?: (row: T) => React.ReactNode;
};

type Props<T extends { id: string }> = {
  rows: T[];
  columns: DataColumn<T>[];
  onSave?: (row: T) => Promise<void> | void;
  emptyLabel?: string;
};

export default function DataTable<T extends { id: string }>({
  rows,
  columns,
  onSave,
  emptyLabel = "No rows yet.",
}: Props<T>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<(keyof T & string) | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [drafts, setDrafts] = useState<Record<string, T>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let next = rows;
    if (q) {
      next = rows.filter((row) =>
        columns.some((column) => String(row[column.key] ?? "").toLowerCase().includes(q)),
      );
    }
    if (sortKey) {
      next = [...next].sort((a, b) => {
        const left = String(a[sortKey] ?? "");
        const right = String(b[sortKey] ?? "");
        return sortDir === "asc" ? left.localeCompare(right) : right.localeCompare(left);
      });
    }
    return next;
  }, [rows, columns, query, sortKey, sortDir]);

  function toggleSort(key: keyof T & string) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  async function saveRow(id: string) {
    const draft = drafts[id];
    if (!draft || !onSave) return;
    setSaving(id);
    try {
      await onSave(draft);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <NcInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter rows…"
          className="max-w-sm"
        />
        <NcBadge tone="zinc">{filtered.length} rows</NcBadge>
      </div>
      <div className="overflow-x-auto rounded-[15px] border border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-purple-500/10 text-xs uppercase tracking-wide text-zinc-400">
            <tr>
              {columns.map((column) => (
                <th key={column.key} className="px-3 py-2">
                  <button type="button" className="hover:text-white" onClick={() => toggleSort(column.key)}>
                    {column.label}
                    {sortKey === column.key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
              {onSave ? <th className="px-3 py-2">Edit</th> : null}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => {
              const draft = drafts[row.id] ?? row;
              return (
                <tr key={row.id} className="border-t border-white/5 hover:bg-white/[0.03]">
                  {columns.map((column) => (
                    <td key={column.key} className="px-3 py-2 text-zinc-200">
                      {column.editable ? (
                        <NcInput
                          value={String(draft[column.key] ?? "")}
                          onChange={(event) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.id]: { ...draft, [column.key]: event.target.value as T[typeof column.key] },
                            }))
                          }
                        />
                      ) : column.render ? (
                        column.render(draft)
                      ) : (
                        String(draft[column.key] ?? "")
                      )}
                    </td>
                  ))}
                  {onSave ? (
                    <td className="px-3 py-2">
                      <NcButton
                        variant="ghost"
                        disabled={saving === row.id || !drafts[row.id]}
                        onClick={() => void saveRow(row.id)}
                      >
                        {saving === row.id ? "Saving…" : "Save"}
                      </NcButton>
                    </td>
                  ) : null}
                </tr>
              );
            })}
            {filtered.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-zinc-500" colSpan={columns.length + (onSave ? 1 : 0)}>
                  {emptyLabel}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
