/** Stable Suspense fallback that reserves header/hero space to prevent layout jumps. */
export default function WorkspaceShellFallback({ label = "Loading workspace…" }: { label?: string }) {
  return (
    <div className="nc-mesh-bg min-h-screen text-white" aria-busy="true" aria-live="polite">
      <div
        className="sticky top-0 z-[60] w-full px-2 pt-2 sm:px-4 md:px-6 min-[1920px]:px-10"
        style={{ minHeight: "var(--nc-header-offset, 72px)" }}
      >
        <div
          className="nc-navbar-shell flex h-[68px] w-full items-center justify-between px-3"
          style={{ borderRadius: 16 }}
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-[12px] bg-purple-500/10" />
            <div className="hidden h-5 w-28 rounded bg-white/10 sm:block" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-20 rounded-[25px] bg-white/10" />
            <div className="h-9 w-20 rounded-[25px] bg-lime-500/15" />
          </div>
        </div>
      </div>

      <div className="px-3 pb-0 pt-1 sm:px-4 md:px-6 min-[1920px]:px-10">
        <div
          className="nc-hero relative min-h-[220px] w-full overflow-hidden rounded-[16px] border border-white/10 bg-[#0c0c14]/88"
          aria-hidden
        />
      </div>

      <p className="p-8 text-center text-sm text-lime-400/90">{label}</p>
    </div>
  );
}
