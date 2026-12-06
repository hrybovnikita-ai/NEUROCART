"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  BrainCircuit,
  Database,
  Eye,
  KeyRound,
  LoaderCircle,
  MonitorSmartphone,
  Package,
  Shield,
  UserRound,
} from "lucide-react";
import GoogleAccountLink from "@/components/auth/GoogleAccountLink";
import { applyAppearancePreferences } from "@/lib/appearance";
import { authClient } from "@/lib/auth-client";

type SettingsSection =
  | "account"
  | "security"
  | "notifications"
  | "appearance"
  | "database"
  | "ai"
  | "inventory"
  | "privacy";

type SettingsBundle = {
  profile: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    emailVerified: boolean;
    createdAt: string;
    bio: string | null;
    company: string | null;
    timezone: string;
    locale: string;
  };
  settings: {
    emailNotifications: boolean;
    lowStockThreshold: number;
    preferredCurrency: string;
    dashboardRangeDays: 7 | 30 | 90;
    themePreset: string;
    themeMode: string;
    accentColor: string;
    glassLevel: string;
    sidebarMode: string;
    uiDensity: string;
    reduceMotion: boolean;
    preferredFramework: string;
    aiConfidenceFloor: number;
    autoQueueTraining: boolean;
    loginAlerts: boolean;
    retainAiHistory: boolean;
    shareUsageAnalytics: boolean;
    dashboardWidgets: string;
  };
  inventory: {
    threshold: number;
    summary: { products: number; units: number; lowStock: number; inactive: number };
  };
  database: { target: string; host: string; pooled: boolean; poolSize: number };
};

type SessionRow = {
  id: string;
  current: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  tokenHint: string;
};

const sections: Array<{ id: SettingsSection; label: string; icon: typeof UserRound; blurb: string }> = [
  { id: "account", label: "Account", icon: UserRound, blurb: "Profile synced across devices" },
  { id: "security", label: "Security", icon: KeyRound, blurb: "Password, Google, sessions" },
  { id: "notifications", label: "Notifications", icon: Bell, blurb: "Alerts and login notices" },
  { id: "appearance", label: "Appearance", icon: Eye, blurb: "Theme density and motion" },
  { id: "database", label: "Database", icon: Database, blurb: "PostgreSQL connection status" },
  { id: "ai", label: "AI Settings", icon: BrainCircuit, blurb: "Local model preferences" },
  { id: "inventory", label: "Inventory Settings", icon: Package, blurb: "Stock thresholds" },
  { id: "privacy", label: "Data & Privacy", icon: Shield, blurb: "History retention controls" },
];

const field =
  "nc-control w-full min-w-0 rounded-[12px] border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white";
const primary =
  "nc-btn nc-btn-primary rounded-[13px] px-4 py-2.5 text-sm font-semibold disabled:opacity-50";
const secondary =
  "nc-btn nc-control rounded-[13px] border border-white/15 px-4 py-2.5 text-sm text-zinc-300 disabled:opacity-50";

async function readError(response: Response, fallback: string) {
  try {
    const body = await response.json();
    return body?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

function Toast({
  tone,
  message,
  onDismiss,
}: {
  tone: "ok" | "error";
  message: string;
  onDismiss: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      role={tone === "error" ? "alert" : "status"}
      className={`fixed bottom-4 right-4 z-[120] max-w-[min(92vw,360px)] rounded-[14px] border px-4 py-3 text-sm shadow-lg ${
        tone === "ok"
          ? "border-lime-400/30 bg-[#101019]/95 text-lime-200"
          : "border-rose-400/30 bg-[#101019]/95 text-rose-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p>{message}</p>
        <button type="button" className="text-xs text-zinc-400" onClick={onDismiss}>
          Close
        </button>
      </div>
    </motion.div>
  );
}

export default function SettingsHub({ googleOAuthEnabled = false }: { googleOAuthEnabled?: boolean }) {
  const [section, setSection] = useState<SettingsSection>(() => {
    if (typeof window === "undefined") return "account";
    const requested = new URLSearchParams(window.location.search).get("section");
    return sections.some((item) => item.id === requested) ? (requested as SettingsSection) : "account";
  });

  useEffect(() => {
    const onPop = () => {
      const requested = new URLSearchParams(window.location.search).get("section");
      if (requested && sections.some((item) => item.id === requested)) {
        setSection(requested as SettingsSection);
      }
    };
    window.addEventListener("popstate", onPop);
    onPop();
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [bundle, setBundle] = useState<SettingsBundle | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ tone: "ok" | "error"; message: string } | null>(null);

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [bio, setBio] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [locale, setLocale] = useState("en-US");

  const [emailNotifications, setEmailNotifications] = useState(true);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [themePreset, setThemePreset] = useState("neurocart-dark");
  const [themeMode, setThemeMode] = useState("dark");
  const [accentColor, setAccentColor] = useState("purple");
  const [glassLevel, setGlassLevel] = useState("balanced");
  const [sidebarMode, setSidebarMode] = useState("expanded");
  const [uiDensity, setUiDensity] = useState("comfortable");
  const [reduceMotion, setReduceMotion] = useState(false);
  const [preferredFramework, setPreferredFramework] = useState("pytorch");
  const [aiConfidenceFloor, setAiConfidenceFloor] = useState(0.5);
  const [autoQueueTraining, setAutoQueueTraining] = useState(false);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [preferredCurrency, setPreferredCurrency] = useState("USD");
  const [dashboardRangeDays, setDashboardRangeDays] = useState<7 | 30 | 90>(7);
  const [retainAiHistory, setRetainAiHistory] = useState(true);
  const [shareUsageAnalytics, setShareUsageAnalytics] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  function showToast(tone: "ok" | "error", message: string) {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 4200);
  }

  function applyBundle(next: SettingsBundle) {
    setBundle(next);
    setName(next.profile.name);
    setCompany(next.profile.company ?? "");
    setBio(next.profile.bio ?? "");
    setTimezone(next.profile.timezone);
    setLocale(next.profile.locale);
    setEmailNotifications(next.settings.emailNotifications);
    setLoginAlerts(next.settings.loginAlerts);
    setThemePreset(next.settings.themePreset);
    setThemeMode(next.settings.themeMode);
    setAccentColor(next.settings.accentColor);
    setGlassLevel(next.settings.glassLevel);
    setSidebarMode(next.settings.sidebarMode);
    setUiDensity(next.settings.uiDensity);
    setReduceMotion(next.settings.reduceMotion);
    setPreferredFramework(next.settings.preferredFramework);
    setAiConfidenceFloor(next.settings.aiConfidenceFloor);
    setAutoQueueTraining(next.settings.autoQueueTraining);
    setLowStockThreshold(next.settings.lowStockThreshold);
    setPreferredCurrency(next.settings.preferredCurrency);
    setDashboardRangeDays(next.settings.dashboardRangeDays);
    setRetainAiHistory(next.settings.retainAiHistory);
    setShareUsageAnalytics(next.settings.shareUsageAnalytics);
    applyAppearancePreferences(next.settings);
  }

  async function reload() {
    setLoading(true);
    setError("");
    try {
      const [bundleResponse, sessionsResponse] = await Promise.all([
        fetch("/api/settings/bundle", { cache: "no-store" }),
        fetch("/api/settings/sessions", { cache: "no-store" }),
      ]);
      if (!bundleResponse.ok) throw new Error(await readError(bundleResponse, "Unable to load settings."));
      applyBundle((await bundleResponse.json()) as SettingsBundle);
      if (sessionsResponse.ok) setSessions((await sessionsResponse.json()) as SessionRow[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void reload();
    }, 0);
    return () => window.clearTimeout(timer);
    // Mount-only hydrate; reload closes over latest setters intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dirty = useMemo(() => {
    if (!bundle) return false;
    return (
      name !== bundle.profile.name ||
      company !== (bundle.profile.company ?? "") ||
      bio !== (bundle.profile.bio ?? "") ||
      timezone !== bundle.profile.timezone ||
      locale !== bundle.profile.locale ||
      emailNotifications !== bundle.settings.emailNotifications ||
      loginAlerts !== bundle.settings.loginAlerts ||
      themePreset !== bundle.settings.themePreset ||
      themeMode !== bundle.settings.themeMode ||
      accentColor !== bundle.settings.accentColor ||
      glassLevel !== bundle.settings.glassLevel ||
      sidebarMode !== bundle.settings.sidebarMode ||
      uiDensity !== bundle.settings.uiDensity ||
      reduceMotion !== bundle.settings.reduceMotion ||
      preferredFramework !== bundle.settings.preferredFramework ||
      aiConfidenceFloor !== bundle.settings.aiConfidenceFloor ||
      autoQueueTraining !== bundle.settings.autoQueueTraining ||
      lowStockThreshold !== bundle.settings.lowStockThreshold ||
      preferredCurrency !== bundle.settings.preferredCurrency ||
      dashboardRangeDays !== bundle.settings.dashboardRangeDays ||
      retainAiHistory !== bundle.settings.retainAiHistory ||
      shareUsageAnalytics !== bundle.settings.shareUsageAnalytics
    );
  }, [
    bundle,
    name,
    company,
    bio,
    timezone,
    locale,
    emailNotifications,
    loginAlerts,
    themePreset,
    themeMode,
    accentColor,
    glassLevel,
    sidebarMode,
    uiDensity,
    reduceMotion,
    preferredFramework,
    aiConfidenceFloor,
    autoQueueTraining,
    lowStockThreshold,
    preferredCurrency,
    dashboardRangeDays,
    retainAiHistory,
    shareUsageAnalytics,
  ]);

  function resetForm() {
    if (!bundle) return;
    applyBundle(bundle);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    showToast("ok", "Form reset to saved values.");
  }

  async function saveChanges() {
    if (!bundle) return;
    setSaving(true);
    try {
      // Sequential saves avoid first-visit bootstrap races on profile/settings rows.
      const profileResponse = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          company: company.trim() || null,
          bio: bio.trim() || null,
          timezone: timezone.trim() || "UTC",
          locale: locale.trim() || "en-US",
        }),
      });
      if (!profileResponse.ok) throw new Error(await readError(profileResponse, "Profile save failed."));

      const settingsResponse = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          emailNotifications,
          loginAlerts,
          themePreset,
          themeMode,
          accentColor,
          glassLevel,
          sidebarMode,
          uiDensity,
          reduceMotion,
          preferredFramework,
          aiConfidenceFloor,
          autoQueueTraining,
          lowStockThreshold,
          preferredCurrency: preferredCurrency.toUpperCase(),
          dashboardRangeDays,
          retainAiHistory,
          shareUsageAnalytics,
        }),
      });
      if (!settingsResponse.ok) throw new Error(await readError(settingsResponse, "Settings save failed."));

      await reload();
      showToast("ok", "Settings saved and synced to PostgreSQL.");
    } catch (cause) {
      showToast("error", cause instanceof Error ? cause.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    if (newPassword.length < 8) {
      showToast("error", "New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("error", "Password confirmation does not match.");
      return;
    }
    setSaving(true);
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) throw new Error(result.error.message || "Password change failed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await reload();
      showToast("ok", "Password updated. Other sessions were revoked.");
    } catch (cause) {
      showToast("error", cause instanceof Error ? cause.message : "Password change failed.");
    } finally {
      setSaving(false);
    }
  }

  async function revokeSession(sessionId: string) {
    setSaving(true);
    try {
      const response = await fetch("/api/settings/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "revoke", sessionId }),
      });
      if (!response.ok) throw new Error(await readError(response, "Unable to revoke session."));
      await reload();
      showToast("ok", "Session revoked.");
    } catch (cause) {
      showToast("error", cause instanceof Error ? cause.message : "Unable to revoke session.");
    } finally {
      setSaving(false);
    }
  }

  async function revokeOthers() {
    setSaving(true);
    try {
      const response = await fetch("/api/settings/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "revoke_others" }),
      });
      if (!response.ok) throw new Error(await readError(response, "Unable to revoke sessions."));
      const body = await response.json();
      await reload();
      showToast("ok", `Revoked ${body.revoked ?? 0} other session(s).`);
    } catch (cause) {
      showToast("error", cause instanceof Error ? cause.message : "Unable to revoke sessions.");
    } finally {
      setSaving(false);
    }
  }

  async function clearAiHistory() {
    setSaving(true);
    try {
      const response = await fetch("/api/settings/privacy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "clear_ai_history" }),
      });
      if (!response.ok) throw new Error(await readError(response, "Unable to clear AI history."));
      const body = await response.json();
      showToast("ok", `Cleared ${body.predictions ?? 0} predictions and ${body.executions ?? 0} executions.`);
    } catch (cause) {
      showToast("error", cause instanceof Error ? cause.message : "Unable to clear AI history.");
    } finally {
      setSaving(false);
    }
  }

  const active = sections.find((item) => item.id === section)!;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white">Settings</h2>
        <p className="mt-1 max-w-3xl text-sm text-zinc-400">
          Account, security, appearance, database, AI, inventory, and privacy preferences stored in PostgreSQL and synced across devices.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="nc-card h-fit border-purple-500/20 bg-purple-500/[0.04] p-2 lg:sticky lg:top-[calc(var(--nc-header-offset,72px)+12px)]">
          <nav className="nc-hide-scrollbar flex gap-2 overflow-x-auto overscroll-x-contain p-1 lg:flex-col lg:overflow-visible">
            {sections.map((item) => {
              const Icon = item.icon;
              const selected = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`nc-btn flex shrink-0 items-center gap-2 rounded-[12px] px-3 py-2.5 text-left text-sm ${
                    selected
                      ? "border border-purple-500/35 bg-purple-500/15 text-purple-200"
                      : "border border-transparent text-zinc-400 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon size={16} className="shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="nc-card border-white/10 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-white">{active.label}</h3>
                <p className="mt-1 text-sm text-zinc-400">{active.blurb}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={secondary} disabled={!bundle || saving} onClick={resetForm}>
                  Reset
                </button>
                <button type="button" className={primary} disabled={!bundle || saving || !dirty} onClick={() => void saveChanges()}>
                  {saving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </div>

            {loading && (
              <p className="flex items-center gap-2 text-sm text-zinc-400">
                <LoaderCircle size={16} className="animate-spin" /> Loading workspace settings…
              </p>
            )}
            {error && (
              <div className="space-y-3">
                <p className="text-sm text-rose-300" role="alert">
                  {error}
                </p>
                <button type="button" className={secondary} onClick={() => void reload()}>
                  Retry
                </button>
              </div>
            )}

            {!loading && !error && bundle && (
              <div className="space-y-4">
                {section === "account" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Name
                      <input className={field} value={name} onChange={(event) => setName(event.target.value)} maxLength={160} />
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Email
                      <input className={field} value={bundle.profile.email} disabled />
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Company
                      <input className={field} value={company} onChange={(event) => setCompany(event.target.value)} maxLength={160} />
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Timezone
                      <input className={field} value={timezone} onChange={(event) => setTimezone(event.target.value)} maxLength={64} />
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300 sm:col-span-2">
                      Locale
                      <input className={field} value={locale} onChange={(event) => setLocale(event.target.value)} maxLength={16} />
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300 sm:col-span-2">
                      Bio
                      <textarea className={field} rows={3} value={bio} onChange={(event) => setBio(event.target.value)} maxLength={1000} />
                    </label>
                    <p className="sm:col-span-2 text-xs text-zinc-500">
                      Verified: {bundle.profile.emailVerified ? "yes" : "no"} · Member since{" "}
                      {new Date(bundle.profile.createdAt).toLocaleDateString()} · Google linking lives in{" "}
                      <button type="button" className="text-lime-300 underline-offset-2 hover:underline" onClick={() => setSection("security")}>
                        Security
                      </button>
                      .
                    </p>
                  </div>
                )}

                {section === "security" && (
                  <div className="space-y-5">
                    <GoogleAccountLink
                      enabled={googleOAuthEnabled}
                      email={bundle.profile.email}
                      emailVerified={bundle.profile.emailVerified}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-2 text-sm text-zinc-300 sm:col-span-2">
                        Current password
                        <input
                          className={field}
                          type="password"
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(event) => setCurrentPassword(event.target.value)}
                        />
                      </label>
                      <label className="grid gap-2 text-sm text-zinc-300">
                        New password
                        <input
                          className={field}
                          type="password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                        />
                      </label>
                      <label className="grid gap-2 text-sm text-zinc-300">
                        Confirm password
                        <input
                          className={field}
                          type="password"
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                        />
                      </label>
                    </div>
                    <button type="button" className={primary} disabled={saving} onClick={() => void changePassword()}>
                      Update password
                    </button>

                    <div className="rounded-[14px] border border-white/10 p-3">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm text-zinc-300">
                          <MonitorSmartphone size={16} /> Active sessions
                        </div>
                        <button type="button" className={secondary} disabled={saving} onClick={() => void revokeOthers()}>
                          Revoke other devices
                        </button>
                      </div>
                      <ul className="space-y-2">
                        {sessions.map((session) => (
                          <li
                            key={session.id}
                            className="flex flex-col gap-2 rounded-[12px] border border-white/5 bg-black/20 px-3 py-2 text-sm text-zinc-300 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="truncate">
                                {session.current ? "This device" : session.userAgent ?? "Unknown device"} · {session.tokenHint}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {session.ipAddress ?? "ip n/a"} · expires {new Date(session.expiresAt).toLocaleString()}
                              </p>
                            </div>
                            {!session.current && (
                              <button type="button" className={secondary} disabled={saving} onClick={() => void revokeSession(session.id)}>
                                Revoke
                              </button>
                            )}
                          </li>
                        ))}
                        {sessions.length === 0 && <li className="text-sm text-zinc-500">No active sessions listed.</li>}
                      </ul>
                    </div>
                  </div>
                )}

                {section === "notifications" && (
                  <div className="space-y-3">
                    <label className="flex items-center gap-3 text-sm text-zinc-300">
                      <input type="checkbox" checked={emailNotifications} onChange={(event) => setEmailNotifications(event.target.checked)} />
                      Email notifications
                    </label>
                    <label className="flex items-center gap-3 text-sm text-zinc-300">
                      <input type="checkbox" checked={loginAlerts} onChange={(event) => setLoginAlerts(event.target.checked)} />
                      Security login alerts
                    </label>
                  </div>
                )}

                {section === "appearance" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Theme mode
                      <select className={field} value={themeMode} onChange={(event) => setThemeMode(event.target.value)}>
                        <option value="dark">Dark</option>
                        <option value="light">Light</option>
                        <option value="system">System</option>
                      </select>
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Contrast preset
                      <select className={field} value={themePreset} onChange={(event) => setThemePreset(event.target.value)}>
                        <option value="neurocart-dark">Standard</option>
                        <option value="high-contrast">High contrast</option>
                      </select>
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Accent color
                      <select className={field} value={accentColor} onChange={(event) => setAccentColor(event.target.value)}>
                        <option value="purple">Electric Purple</option>
                        <option value="lime">Neon Lime</option>
                        <option value="cyan">Cyan</option>
                      </select>
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Glass transparency
                      <select className={field} value={glassLevel} onChange={(event) => setGlassLevel(event.target.value)}>
                        <option value="solid">Solid</option>
                        <option value="balanced">Balanced</option>
                        <option value="airy">Airy</option>
                      </select>
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Sidebar mode
                      <select className={field} value={sidebarMode} onChange={(event) => setSidebarMode(event.target.value)}>
                        <option value="expanded">Expanded</option>
                        <option value="compact">Compact</option>
                        <option value="collapsed">Collapsed</option>
                      </select>
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      UI density
                      <select className={field} value={uiDensity} onChange={(event) => setUiDensity(event.target.value)}>
                        <option value="comfortable">Comfortable</option>
                        <option value="compact">Compact</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-3 text-sm text-zinc-300 sm:col-span-2">
                      <input type="checkbox" checked={reduceMotion} onChange={(event) => setReduceMotion(event.target.checked)} />
                      Reduce motion
                    </label>
                  </div>
                )}

                {section === "database" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="nc-card border-white/10 bg-black/20 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Target</p>
                      <p className="mt-2 text-lime-300">{bundle.database.target}</p>
                    </div>
                    <div className="nc-card border-white/10 bg-black/20 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Host</p>
                      <p className="mt-2 truncate text-zinc-200">{bundle.database.host}</p>
                    </div>
                    <div className="nc-card border-white/10 bg-black/20 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Pooling</p>
                      <p className="mt-2 text-zinc-200">
                        {bundle.database.pooled ? "Pooled runtime" : "Direct"} · max {bundle.database.poolSize}
                      </p>
                    </div>
                    <div className="nc-card border-white/10 bg-black/20 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Credentials</p>
                      <p className="mt-2 text-zinc-400">Never shown in the UI. Managed via environment variables.</p>
                    </div>
                  </div>
                )}

                {section === "ai" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Preferred framework
                      <select className={field} value={preferredFramework} onChange={(event) => setPreferredFramework(event.target.value)}>
                        <option value="pytorch">PyTorch</option>
                        <option value="keras">Keras</option>
                        <option value="sklearn">scikit-learn</option>
                      </select>
                    </label>
                    <label className="grid gap-2 text-sm text-zinc-300">
                      Confidence floor ({aiConfidenceFloor.toFixed(2)})
                      <input
                        className={field}
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={aiConfidenceFloor}
                        onChange={(event) => setAiConfidenceFloor(Number(event.target.value))}
                      />
                    </label>
                    <label className="flex items-center gap-3 text-sm text-zinc-300 sm:col-span-2">
                      <input type="checkbox" checked={autoQueueTraining} onChange={(event) => setAutoQueueTraining(event.target.checked)} />
                      Allow background training queues
                    </label>
                  </div>
                )}

                {section === "inventory" && (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      {[
                        ["Products", bundle.inventory.summary.products],
                        ["Units", bundle.inventory.summary.units],
                        ["Low stock", bundle.inventory.summary.lowStock],
                      ].map(([label, value]) => (
                        <div key={label} className="nc-card border-white/10 bg-black/20 p-4">
                          <p className="text-xs text-zinc-500">{label}</p>
                          <p className="mt-2 text-2xl font-semibold text-lime-300">{value}</p>
                        </div>
                      ))}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-2 text-sm text-zinc-300">
                        Low-stock threshold
                        <input
                          className={field}
                          type="number"
                          min={0}
                          max={1_000_000}
                          value={lowStockThreshold}
                          onChange={(event) => setLowStockThreshold(Number(event.target.value))}
                        />
                      </label>
                      <label className="grid gap-2 text-sm text-zinc-300">
                        Preferred currency
                        <input
                          className={field}
                          value={preferredCurrency}
                          maxLength={3}
                          onChange={(event) => setPreferredCurrency(event.target.value.toUpperCase())}
                        />
                      </label>
                      <label className="grid gap-2 text-sm text-zinc-300 sm:col-span-2">
                        Dashboard range
                        <select
                          className={field}
                          value={dashboardRangeDays}
                          onChange={(event) => setDashboardRangeDays(Number(event.target.value) as 7 | 30 | 90)}
                        >
                          <option value={7}>7 days</option>
                          <option value={30}>30 days</option>
                          <option value={90}>90 days</option>
                        </select>
                      </label>
                    </div>
                  </div>
                )}

                {section === "privacy" && (
                  <div className="space-y-4">
                    <label className="flex items-center gap-3 text-sm text-zinc-300">
                      <input type="checkbox" checked={retainAiHistory} onChange={(event) => setRetainAiHistory(event.target.checked)} />
                      Retain AI prediction history in PostgreSQL
                    </label>
                    <label className="flex items-center gap-3 text-sm text-zinc-300">
                      <input
                        type="checkbox"
                        checked={shareUsageAnalytics}
                        onChange={(event) => setShareUsageAnalytics(event.target.checked)}
                      />
                      Share anonymized local usage analytics
                    </label>
                    <div className="rounded-[14px] border border-rose-400/20 bg-rose-500/5 p-4">
                      <p className="text-sm text-zinc-300">
                        Clear stored AI predictions and execution history for this account. Catalog data is not deleted.
                      </p>
                      <button type="button" className={`${secondary} mt-3`} disabled={saving} onClick={() => void clearAiHistory()}>
                        Clear AI history
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {toast ? <Toast tone={toast.tone} message={toast.message} onDismiss={() => setToast(null)} /> : null}
      </AnimatePresence>
    </div>
  );
}
