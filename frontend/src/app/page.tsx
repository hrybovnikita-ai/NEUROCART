import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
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
  const overview = session ? await getDashboardOverview(session.user.id) : null;
  return (
    <Dashboard
      user={session ? { name: session.user.name, email: session.user.email } : null}
      overview={overview}
      googleOAuthEnabled={googleOAuthEnabled}
    />
  );
}

export default function Home() {
  return (
    <Suspense fallback={<WorkspaceShellFallback />}>
      <Workspace />
    </Suspense>
  );
}
