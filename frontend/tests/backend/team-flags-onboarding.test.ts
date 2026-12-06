import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { hasPermission, permissionsForRole, normalizeRole } from "@/lib/rbac";
import { createRequestId, gatewayHeaders, validateApiVersion } from "@/lib/api-gateway";
import { ApiError } from "@/lib/api/http";
import { workspacePages } from "@/lib/workspace-pages";

describe("team / flags / onboarding platform contracts", () => {
  it("maps granular RBAC permissions", () => {
    expect(normalizeRole("VIEWER")).toBe("VIEWER");
    expect(permissionsForRole("VIEWER")).not.toContain("products:write");
    expect(hasPermission("ADMIN", "team:manage")).toBe(true);
    expect(hasPermission("EDITOR", "flags:manage")).toBe(true);
  });

  it("wires gateway validation helpers", () => {
    const request = new Request("http://localhost/api/team", { headers: { "x-request-id": "gw-1" } });
    expect(createRequestId(request)).toBe("gw-1");
    expect(gatewayHeaders({ requestId: "gw-1", route: "/api/team", method: "GET" })["x-neurocart-gateway"]).toBe("v1");
    expect(() => validateApiVersion(new Request("http://localhost/api/team", { headers: { "x-api-version": "v9" } }))).toThrow(ApiError);
  });

  it("registers new workspace pages and service modules", () => {
    for (const page of ["Team Workspace", "Feature Flags", "Fraud Detection", "Sentiment Analysis", "AutoML Studio", "QA Dashboard"]) {
      expect(workspacePages).toContain(page);
    }
    const team = readFileSync(resolve("src/lib/services/team.ts"), "utf8");
    const flags = readFileSync(resolve("src/lib/services/feature-flags.ts"), "utf8");
    const onboarding = readFileSync(resolve("src/lib/services/onboarding.ts"), "utf8");
    expect(team).toContain("ensureOwnerWorkspace");
    expect(flags).toContain("evaluateFlag");
    expect(onboarding).toContain("getOnboarding");
  });
});
