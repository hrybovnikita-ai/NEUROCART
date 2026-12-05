"use client";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return <main className="nc-mesh-bg flex min-h-screen items-center justify-center p-6 text-white"><section className="nc-card max-w-lg p-8"><h1 className="text-xl font-semibold">Workspace temporarily unavailable</h1><p role="alert" className="my-4 text-zinc-300">We couldn’t load your account. Check the database connection and try again.</p><button onClick={reset} className="nc-btn nc-btn-primary px-4 py-3">Retry</button></section></main>;
}
