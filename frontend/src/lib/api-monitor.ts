type RouteStats = { count: number; errors: number; totalMs: number };

const routes = new Map<string, RouteStats>();
const recent: Array<{
  path: string;
  method: string;
  status: number;
  durationMs: number;
  ownerId?: string;
  at: number;
}> = [];

const RECENT_CAP = 200;

export function recordApiCall(input: {
  path: string;
  method: string;
  status: number;
  durationMs: number;
  ownerId?: string;
}) {
  const key = `${input.method} ${input.path}`;
  const bucket = routes.get(key) ?? { count: 0, errors: 0, totalMs: 0 };
  bucket.count += 1;
  bucket.totalMs += input.durationMs;
  if (input.status >= 400) bucket.errors += 1;
  routes.set(key, bucket);
  recent.unshift({ ...input, at: Date.now() });
  if (recent.length > RECENT_CAP) recent.length = RECENT_CAP;
}

export function apiMonitorSummary() {
  const routeEntries = [...routes.entries()].map(([route, stats]) => ({
    route,
    count: stats.count,
    errors: stats.errors,
    avgLatencyMs: stats.count ? Number((stats.totalMs / stats.count).toFixed(2)) : 0,
  }));
  const requestsTotal = routeEntries.reduce((sum, item) => sum + item.count, 0);
  const errorsTotal = routeEntries.reduce((sum, item) => sum + item.errors, 0);
  return {
    requestsTotal,
    errorsTotal,
    errorRate: requestsTotal ? Number((errorsTotal / requestsTotal).toFixed(4)) : 0,
    routes: routeEntries,
    recent: recent.slice(0, 40),
  };
}
