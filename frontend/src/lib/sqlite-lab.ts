import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

export type SqliteLabStatus = {
  available: boolean;
  engine: "node:sqlite" | "unavailable";
  path: string | null;
  note: string;
};

function labPath() {
  return resolve(process.cwd(), ".local", "sqlite-lab", "experiments.sqlite");
}

export function getSqliteLabStatus(): SqliteLabStatus {
  try {
    // Node 22.5+ / 26: built-in SQLite for offline AI experiments (not the primary store).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sqlite = require("node:sqlite") as {
      DatabaseSync: new (path: string) => {
        exec(sql: string): void;
        prepare(sql: string): { run: (...params: unknown[]) => unknown; all: (...params: unknown[]) => unknown[] };
        close(): void;
      };
    };
    mkdirSync(resolve(process.cwd(), ".local", "sqlite-lab"), { recursive: true });
    const db = new sqlite.DatabaseSync(labPath());
    db.exec(`
      CREATE TABLE IF NOT EXISTS experiments (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    db.close();
    return {
      available: true,
      engine: "node:sqlite",
      path: ".local/sqlite-lab/experiments.sqlite",
      note: "SQLite lab is available for isolated offline AI experiments. PostgreSQL remains the primary application database.",
    };
  } catch {
    return {
      available: false,
      engine: "unavailable",
      path: null,
      note: "node:sqlite is unavailable in this runtime. PostgreSQL remains primary; SQLite experiments are skipped.",
    };
  }
}

export function recordSqliteExperiment(name: string, payload: Record<string, unknown>) {
  const status = getSqliteLabStatus();
  if (!status.available) return { ok: false as const, status };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sqlite = require("node:sqlite") as {
    DatabaseSync: new (path: string) => {
      prepare(sql: string): { run: (...params: unknown[]) => unknown };
      close(): void;
    };
  };
  const db = new sqlite.DatabaseSync(labPath());
  db.prepare(
    "INSERT INTO experiments (id, name, payload, created_at) VALUES (?, ?, ?, ?)",
  ).run(
    `exp_${Date.now()}`,
    name,
    JSON.stringify(payload),
    new Date().toISOString(),
  );
  db.close();
  return { ok: true as const, status };
}
