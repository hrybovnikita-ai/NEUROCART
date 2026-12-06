"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, LogOut, Moon, Monitor, Palette, Settings, Sun, UserRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { usePreferencesStore } from "@/lib/stores/preferences";

const themes = [
  { id: "dark", label: "Dark", icon: Moon },
  { id: "light", label: "Light", icon: Sun },
  { id: "system", label: "System", icon: Monitor },
] as const;

const accents = [
  { id: "purple", label: "Purple", swatch: "#a855f7" },
  { id: "lime", label: "Lime", swatch: "#a3e635" },
  { id: "cyan", label: "Cyan", swatch: "#22d3ee" },
] as const;

export default function ProfileMenu({ onNavigate }: { onNavigate?: (page: string) => void }) {
  const reduced = useReducedMotion();
  const { data: session, isPending } = authClient.useSession();
  const open = usePreferencesStore((state) => state.profileOpen);
  const setProfileOpen = usePreferencesStore((state) => state.setProfileOpen);
  const preferences = usePreferencesStore((state) => state.preferences);
  const persist = usePreferencesStore((state) => state.persist);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (isPending) {
    return (
      <div className="flex min-h-[40px] min-w-[148px] items-center justify-end gap-2" aria-busy="true">
        <span className="h-9 w-16 rounded-[25px] bg-white/10" />
        <span className="h-9 w-16 rounded-[25px] bg-lime-500/15" />
      </div>
    );
  }
  if (!session?.user) {
    return (
      <div className="flex min-h-[40px] min-w-[148px] items-center justify-end gap-2">
        <Link href="/sign-in" className="nc-btn nc-btn-nav nc-btn-ghost px-3 py-2 text-xs sm:text-sm" style={{ borderRadius: 25 }}>
          Sign In
        </Link>
        <Link href="/sign-up" className="nc-btn nc-btn-primary px-3 py-2 text-xs font-semibold sm:text-sm" style={{ borderRadius: 25 }}>
          Sign Up
        </Link>
      </div>
    );
  }

  async function save(patch: Record<string, string | boolean>) {
    setSaving(true);
    setError("");
    try {
      await persist(patch);
    } catch {
      setError("Unable to sync preferences.");
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError("Unable to sign out. Try again.");
        return;
      }
      usePreferencesStore.getState().reset();
      setProfileOpen(false);
      window.location.replace("/");
    } catch {
      setError("Unable to sign out. Try again.");
    }
  }

  return (
    <div className="relative">
      <motion.button
        type="button"
        aria-expanded={open}
        aria-label="Profile menu"
        whileHover={reduced ? undefined : { scale: 1.03 }}
        whileTap={reduced ? undefined : { scale: 0.97 }}
        onClick={() => setProfileOpen(!open)}
        className="nc-btn nc-btn-nav nc-btn-ghost inline-flex max-w-[180px] items-center gap-2 px-2.5 py-2 text-xs sm:max-w-[220px] sm:px-3 sm:text-sm"
        style={{ borderRadius: 25 }}
      >
        <UserRound size={15} className="shrink-0 text-purple-300" />
        <span className="truncate text-lime-300">{session.user.name}</span>
        <ChevronDown size={14} className={`shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
            className="nc-dropdown absolute right-0 top-12 z-50 w-[min(92vw,300px)] overflow-hidden p-3"
            style={{ borderRadius: 15 }}
          >
            <div className="mb-3 border-b border-white/10 pb-3">
              <p className="truncate text-sm font-semibold text-white">{session.user.name}</p>
              <p className="truncate text-xs text-zinc-500">{session.user.email}</p>
            </div>

            <p className="mb-2 text-[10px] uppercase tracking-[0.16em] text-zinc-500">Theme</p>
            <div className="mb-3 grid grid-cols-3 gap-1.5">
              {themes.map((theme) => {
                const Icon = theme.icon;
                const active = preferences.themeMode === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void save({ themeMode: theme.id, themePreset: theme.id === "light" ? "neurocart-dark" : preferences.themePreset === "high-contrast" ? "high-contrast" : "neurocart-dark" })}
                    className={`rounded-[12px] border px-2 py-2 text-[11px] ${active ? "border-purple-400/50 bg-purple-500/20 text-white" : "border-white/10 text-zinc-400 hover:bg-white/5"}`}
                  >
                    <Icon size={14} className="mx-auto mb-1" />
                    {theme.label}
                  </button>
                );
              })}
            </div>

            <p className="mb-2 flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              <Palette size={11} /> Accent
            </p>
            <div className="mb-3 flex gap-2">
              {accents.map((accent) => (
                <button
                  key={accent.id}
                  type="button"
                  disabled={saving}
                  aria-label={accent.label}
                  onClick={() => void save({ accentColor: accent.id })}
                  className={`h-7 w-7 rounded-full border ${preferences.accentColor === accent.id ? "border-white" : "border-white/20"}`}
                  style={{ background: accent.swatch }}
                />
              ))}
            </div>

            <label className="mb-3 flex items-center justify-between gap-3 text-xs text-zinc-300">
              Glass
              <select
                className="nc-control rounded-[12px] px-2 py-1 text-xs"
                value={preferences.glassLevel ?? "balanced"}
                disabled={saving}
                onChange={(event) => void save({ glassLevel: event.target.value })}
              >
                <option value="solid">Solid</option>
                <option value="balanced">Balanced</option>
                <option value="airy">Airy</option>
              </select>
            </label>

            <label className="mb-3 flex items-center justify-between gap-3 text-xs text-zinc-300">
              Sidebar
              <select
                className="nc-control rounded-[12px] px-2 py-1 text-xs"
                value={preferences.sidebarMode ?? "expanded"}
                disabled={saving}
                onChange={(event) => void save({ sidebarMode: event.target.value })}
              >
                <option value="expanded">Expanded</option>
                <option value="compact">Compact</option>
                <option value="collapsed">Collapsed</option>
              </select>
            </label>

            <label className="mb-3 flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={Boolean(preferences.reduceMotion)}
                disabled={saving}
                onChange={(event) => void save({ reduceMotion: event.target.checked })}
              />
              Reduce motion
            </label>

            <div className="flex flex-col gap-1 border-t border-white/10 pt-2">
              <button
                type="button"
                className="flex items-center gap-2 rounded-[12px] px-2 py-2 text-left text-sm text-zinc-300 hover:bg-white/5"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate?.("Settings");
                }}
              >
                <Settings size={15} /> Settings
              </button>
              <button
                type="button"
                className="flex items-center gap-2 rounded-[12px] px-2 py-2 text-left text-sm text-rose-300 hover:bg-white/5"
                onClick={() => void signOut()}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
            {error && <p className="mt-2 text-xs text-rose-300" role="alert">{error}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
