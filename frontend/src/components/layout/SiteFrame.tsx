"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import CommandCenter from "@/components/layout/CommandCenter";
import TopNavbar from "@/components/layout/TopNavbar";
import Footer from "@/components/landing/Footer";
import PageTransition from "@/components/motion/PageTransition";
import { systemHealthSchema, type SystemHealth } from "@/lib/system-health-schema";
import { authClient } from "@/lib/auth-client";

export default function SiteFrame({
  children,
  activeWorkspacePage,
}: {
  children: ReactNode;
  activeWorkspacePage?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const resolvedWorkspacePage =
    activeWorkspacePage
    ?? (pathname.startsWith("/ai-engine") ? "AI Recommendations" : "Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function checkConnections() {
      try {
        const response = await fetch("/api/system/health", { cache: "no-store" });
        if (!response.ok) throw new Error("Health endpoint unavailable.");
        const health = systemHealthSchema.parse(await response.json());
        if (active) {
          setApiOnline(true);
          setSystemHealth(health);
        }
      } catch {
        if (active) setApiOnline(false);
      } finally {
        if (active) timer = setTimeout(checkConnections, 30_000);
      }
    }

    void checkConnections();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const user = session?.user
    ? { name: session.user.name, email: session.user.email }
    : null;

  function navigateWorkspace(page: string) {
    setSidebarOpen(false);
    setNotificationsOpen(false);
    if (!user) {
      router.push(page === "Overview" ? "/" : "/sign-in");
      return;
    }
    if (page === "Overview") {
      router.push("/dashboard");
      return;
    }
    router.push(`/dashboard?page=${encodeURIComponent(page)}`);
  }

  return (
    <div className="nc-mesh-bg min-h-screen text-white selection:bg-purple-500/30">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-purple-600/12 blur-[160px]" />
        <div className="absolute bottom-0 right-0 h-[420px] w-[420px] rounded-full bg-lime-500/6 blur-[140px]" />
      </div>

      <Sidebar
        user={user}
        apiOnline={apiOnline}
        systemHealth={systemHealth}
        activePage={resolvedWorkspacePage}
        onNavigate={navigateWorkspace}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="relative min-w-0 w-full overflow-x-hidden">
        <CommandCenter onNavigate={navigateWorkspace} />
        <TopNavbar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          apiOnline={apiOnline}
          systemHealth={systemHealth}
          showConnectionBadges
          notificationsOpen={notificationsOpen}
          onToggleNotifications={() => setNotificationsOpen((previous) => !previous)}
          onNavigate={navigateWorkspace}
        />

        <div className="nc-page-shell space-y-5 p-4 sm:p-5 md:px-8 md:pb-8 min-[1920px]:space-y-6">
          <PageTransition key={pathname}>
            {children}
            <Footer onNavigate={navigateWorkspace} />
          </PageTransition>
        </div>
      </main>
    </div>
  );
}
