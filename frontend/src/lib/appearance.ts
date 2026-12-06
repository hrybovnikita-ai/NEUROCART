export type AppearancePreferences = {
  themePreset?: string | null;
  themeMode?: string | null;
  accentColor?: string | null;
  glassLevel?: string | null;
  sidebarMode?: string | null;
  uiDensity?: string | null;
  reduceMotion?: boolean | null;
};

function resolveThemeMode(mode: string | null | undefined, preset: string | null | undefined) {
  if (preset === "high-contrast") return "high-contrast";
  const requested = mode === "light" || mode === "system" || mode === "dark" ? mode : "dark";
  if (requested !== "system" || typeof window === "undefined") return requested;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/** Apply synced appearance prefs to the document (cross-device via PostgreSQL). */
export function applyAppearancePreferences(prefs: AppearancePreferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = resolveThemeMode(prefs.themeMode, prefs.themePreset);
  root.dataset.accent = prefs.accentColor === "lime" || prefs.accentColor === "cyan" ? prefs.accentColor : "purple";
  root.dataset.glass = prefs.glassLevel === "solid" || prefs.glassLevel === "airy" ? prefs.glassLevel : "balanced";
  root.dataset.sidebar = prefs.sidebarMode === "collapsed" || prefs.sidebarMode === "compact" ? prefs.sidebarMode : "expanded";
  root.dataset.density = prefs.uiDensity === "compact" ? "compact" : "comfortable";
  if (prefs.reduceMotion) root.dataset.reduceMotion = "true";
  else delete root.dataset.reduceMotion;
}

export const DEFAULT_DASHBOARD_WIDGETS = "kpis,chart,orders,products,insights,health,actions";

export function parseDashboardWidgets(value?: string | null) {
  const fallback = DEFAULT_DASHBOARD_WIDGETS.split(",");
  const parsed = (value ?? DEFAULT_DASHBOARD_WIDGETS)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return parsed.length ? parsed : fallback;
}
