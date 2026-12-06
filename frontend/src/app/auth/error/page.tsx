import { Suspense } from "react";
import Link from "next/link";
import { authOAuthError } from "@/lib/auth-errors";

type AuthErrorPageProps = {
  searchParams: Promise<{ error?: string; error_description?: string }>;
};

async function AuthErrorContent({ searchParams }: AuthErrorPageProps) {
  const params = await searchParams;
  const details = authOAuthError(params.error);
  const description = params.error_description?.trim();

  return (
    <section className="nc-auth-panel nc-glass-strong relative z-10 w-full max-w-[min(100vw-2rem,480px)] border border-white/10 p-8 shadow-[0_24px_80px_rgba(0,0,0,0.55),0_0_48px_rgba(168,85,247,0.14)] sm:min-w-[440px]">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-lime-400">NEUROCART</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white">{details.title}</h1>
      <p role="alert" className="mt-4 text-sm leading-relaxed text-zinc-300">
        {details.message}
      </p>
      {description ? (
        <p className="mt-3 rounded-[12px] border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-400">
          {description}
        </p>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={details.primaryHref} prefetch={false} className="nc-btn nc-btn-auth-primary px-4 py-3 text-sm font-semibold text-white">
          {details.primaryLabel}
        </Link>
        {details.secondaryHref && details.secondaryLabel ? (
          <Link
            href={details.secondaryHref}
            prefetch={false}
            className="nc-btn nc-btn-ghost border-lime-400/25 px-4 py-3 text-sm text-lime-300 hover:border-lime-400/45"
          >
            {details.secondaryLabel}
          </Link>
        ) : null}
      </div>
      <p className="mt-6 text-xs text-zinc-500">
        New Google users can Sign up / Continue with Google directly. Existing password accounts must
        use Connect Google from Settings → Security after signing in. Unverified password accounts are
        never auto-claimed by a cold Google sign-in.
      </p>
    </section>
  );
}

export default function AuthErrorPage(props: AuthErrorPageProps) {
  return (
    <main className="nc-mesh-bg relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-16 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(168,85,247,0.22),transparent_42%),radial-gradient(circle_at_80%_30%,rgba(163,230,53,0.14),transparent_36%),linear-gradient(160deg,#09090f,#101019_55%,#09090f)]"
      />
      <Suspense
        fallback={
          <section className="nc-card relative z-10 w-full max-w-lg border-purple-500/25 bg-black/35 p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-lime-400">NEUROCART</p>
            <h1 className="mt-4 text-3xl font-semibold">Checking sign-in…</h1>
          </section>
        }
      >
        <AuthErrorContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
