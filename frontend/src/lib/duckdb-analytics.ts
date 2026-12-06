import { createHash } from "node:crypto";

export type DuckDbEvaluation = {
  recommended: boolean;
  package: "duckdb";
  installed: boolean;
  useCases: string[];
  note: string;
};

/**
 * Optional native DuckDB loader.
 * Uses a runtime Function so Turbopack/webpack do not hard-resolve the package
 * (DuckDB is optional and often absent on Windows/CI).
 */
function tryRequireDuckDb():
  | {
      Database: new (path: string) => {
        all: (
          sql: string,
          cb: (err: Error | null, rows: Array<Record<string, unknown>>) => void,
        ) => void;
        close: (cb?: (err: Error | null) => void) => void;
      };
    }
  | null {
  if (process.env.NEUROCART_ENABLE_DUCKDB !== "1") return null;
  try {
    const requireRuntime = new Function(
      "id",
      "return require(id);",
    ) as (id: string) => {
      Database: new (path: string) => {
        all: (
          sql: string,
          cb: (err: Error | null, rows: Array<Record<string, unknown>>) => void,
        ) => void;
        close: (cb?: (err: Error | null) => void) => void;
      };
    };
    return requireRuntime(["duck", "db"].join(""));
  } catch {
    return null;
  }
}

/** Evaluate DuckDB without requiring a native install in the default runtime. */
export function evaluateDuckDb(): DuckDbEvaluation {
  const installed = Boolean(tryRequireDuckDb());
  return {
    recommended: true,
    package: "duckdb",
    installed,
    useCases: [
      "Large CSV/Parquet analytics outside the OLTP path",
      "Ad-hoc aggregations over exported commerce datasets",
      "Local notebook-style exploration without loading rows into PostgreSQL",
    ],
    note: installed
      ? "DuckDB is installed and can analyze large CSV exports without stressing PostgreSQL."
      : "DuckDB is recommended for heavy CSV analytics. It is optional and not required for core NEUROCART OLTP workloads. Set NEUROCART_ENABLE_DUCKDB=1 after installing the duckdb package to enable it.",
  };
}

export function summarizeCsvText(csv: string) {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { rows: 0, columns: 0, headers: [] as string[], checksum: createHash("sha256").update("").digest("hex") };
  }
  const headers = splitCsvLine(lines[0]!);
  return {
    rows: Math.max(lines.length - 1, 0),
    columns: headers.length,
    headers,
    checksum: createHash("sha256").update(csv).digest("hex"),
  };
}

/**
 * Local CSV analytics without requiring native DuckDB.
 * When DuckDB is enabled and installed, prefer this for larger files.
 */
export function analyzeCsvAggregates(csv: string, groupBy?: string) {
  const summary = summarizeCsvText(csv);
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length <= 1) {
    return { ...summary, engine: "javascript" as const, groups: [] as Array<{ key: string; count: number }> };
  }
  const headers = summary.headers;
  const groupIndex = groupBy ? headers.findIndex((header) => header.toLowerCase() === groupBy.toLowerCase()) : -1;
  const counts = new Map<string, number>();
  for (const line of lines.slice(1)) {
    const cols = splitCsvLine(line);
    const key = groupIndex >= 0 ? (cols[groupIndex] ?? "(empty)") : "(all)";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return {
    ...summary,
    engine: "javascript" as const,
    groups: [...counts.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 50),
  };
}

export async function analyzeCsvWithDuckDb(csv: string) {
  const fallback = analyzeCsvAggregates(csv);
  const duckdb = tryRequireDuckDb();
  if (!duckdb) return fallback;
  try {
    const { writeFile, unlink, mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = await mkdtemp(join(tmpdir(), "neurocart-duck-"));
    const file = join(dir, "data.csv");
    await writeFile(file, csv, "utf8");
    const db = new duckdb.Database(":memory:");
    const rows = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
      const sql = `SELECT COUNT(*)::INT AS row_count FROM read_csv_auto('${file.replaceAll("\\", "/").replaceAll("'", "''")}', HEADER=true)`;
      db.all(sql, (error, result) => {
        if (error) reject(error);
        else resolve(result);
      });
    });
    db.close();
    await unlink(file).catch(() => undefined);
    return {
      ...fallback,
      engine: "duckdb" as const,
      duckdbRowCount: Number(rows[0]?.row_count ?? fallback.rows),
    };
  } catch {
    return fallback;
  }
}

function splitCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  values.push(current.trim());
  return values;
}
