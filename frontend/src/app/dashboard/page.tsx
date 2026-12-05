import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { googleOAuthEnabled } from "@/lib/auth-config";
import { getDashboardOverview } from "@/lib/services/dashboard";
import Dashboard from "@/components/dashboard/Dashboard";

async function Workspace() {
  await connection();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const overview = session ? await getDashboardOverview(session.user.id) : null;
  return (
    <Dashboard
      user={session ? { name: session.user.name, email: session.user.email } : null}
      overview={overview}
      googleOAuthEnabled={googleOAuthEnabled}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="nc-mesh-bg min-h-screen p-8 text-lime-400">Loading workspace…</div>
      }
    >
      <Workspace />
    </Suspense>
  );
}
