"use client";

import { create } from "zustand";
import {
  applyAppearancePreferences,
  DEFAULT_DASHBOARD_WIDGETS,
  parseDashboardWidgets,
  type AppearancePreferences,
} from "@/lib/appearance";

export type PersonalizationState = AppearancePreferences & {
  dashboardWidgets: string;
};

type PreferencesStore = {
  loaded: boolean;
  commandOpen: boolean;
  profileOpen: boolean;
  preferences: PersonalizationState;
  setCommandOpen: (open: boolean) => void;
  setProfileOpen: (open: boolean) => void;
  hydrate: (prefs: Partial<PersonalizationState>) => void;
  patchLocal: (prefs: Partial<PersonalizationState>) => void;
  persist: (prefs: Partial<PersonalizationState> & Record<string, unknown>) => Promise<PersonalizationState>;
  reset: () => void;
};

const defaults: PersonalizationState = {
  themePreset: "neurocart-dark",
  themeMode: "dark",
  accentColor: "purple",
  glassLevel: "balanced",
  sidebarMode: "expanded",
  uiDensity: "comfortable",
  reduceMotion: false,
  dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS,
};

function pickAppearance(prefs: Partial<PersonalizationState>): PersonalizationState {
  return {
    themePreset: prefs.themePreset ?? defaults.themePreset,
    themeMode: prefs.themeMode ?? defaults.themeMode,
    accentColor: prefs.accentColor ?? defaults.accentColor,
    glassLevel: prefs.glassLevel ?? defaults.glassLevel,
    sidebarMode: prefs.sidebarMode ?? defaults.sidebarMode,
    uiDensity: prefs.uiDensity ?? defaults.uiDensity,
    reduceMotion: prefs.reduceMotion ?? defaults.reduceMotion,
    dashboardWidgets: prefs.dashboardWidgets ?? defaults.dashboardWidgets,
  };
}

export const usePreferencesStore = create<PreferencesStore>((set, get) => ({
  loaded: false,
  commandOpen: false,
  profileOpen: false,
  preferences: defaults,
  setCommandOpen: (open) => set({ commandOpen: open, profileOpen: open ? false : get().profileOpen }),
  setProfileOpen: (open) => set({ profileOpen: open, commandOpen: open ? false : get().commandOpen }),
  hydrate: (prefs) => {
    const next = pickAppearance({ ...get().preferences, ...prefs });
    // Defer DOM writes to after paint to avoid hydration mismatches.
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => applyAppearancePreferences(next));
    }
    set({ preferences: next, loaded: true });
  },
  patchLocal: (prefs) => {
    const next = pickAppearance({ ...get().preferences, ...prefs });
    applyAppearancePreferences(next);
    set({ preferences: next });
  },
  persist: async (prefs) => {
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(prefs),
    });
    if (!response.ok) throw new Error("Unable to save preferences.");
    const body = (await response.json()) as PersonalizationState;
    const next = pickAppearance({ ...get().preferences, ...body });
    applyAppearancePreferences(next);
    set({ preferences: next, loaded: true });
    return next;
  },
  reset: () => {
    applyAppearancePreferences(defaults);
    set({
      loaded: false,
      commandOpen: false,
      profileOpen: false,
      preferences: defaults,
    });
  },
}));

export function widgetVisible(widgets: string, id: string) {
  return parseDashboardWidgets(widgets).includes(id);
}
