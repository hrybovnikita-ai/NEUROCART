import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { googleOAuthEnabled } from "@/lib/auth-config";
import { getDashboardOverview } from "@/lib/services/dashboard";
import Dashboard from "@/components/dashboard/Dashboard";
import WorkspaceShellFallback from "@/components/layout/WorkspaceShellFallback";

async function Workspace() {
  await connection();
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!session) redirect("/sign-in");
  const overview = await getDashboardOverview(session.user.id);
  return (
    <Dashboard
      user={{ name: session.user.name, email: session.user.email }}
      overview={overview}
      googleOAuthEnabled={googleOAuthEnabled}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<WorkspaceShellFallback label="Loading workspace…" />}>
      <Workspace />
    </Suspense>
  );
}
