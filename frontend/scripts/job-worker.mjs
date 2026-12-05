import { config } from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(root, ".env.local"), quiet: true });
process.chdir(root);
process.env.NEUROCART_JOB_WORKER = "1";
await tsImport("../src/lib/worker.ts", import.meta.url);
