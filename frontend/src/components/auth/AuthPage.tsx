"use client";

import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import AuthModal from "@/components/auth/AuthModal";
import type { PasswordResetMode } from "@/lib/auth-capabilities";

interface AuthPageProps {
  mode: "signin" | "signup";
  googleOAuthEnabled: boolean;
  passwordResetEnabled: boolean;
  passwordResetMode: PasswordResetMode;
}

export default function AuthPage({ mode, googleOAuthEnabled, passwordResetEnabled, passwordResetMode }: AuthPageProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  return (
    <main className="nc-auth-page relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <motion.div
          animate={
            reduceMotion
              ? { opacity: 0.55 }
              : {
                  opacity: [0.45, 0.7, 0.45],
                  scale: [1, 1.08, 1],
                  x: [0, 24, 0],
                  y: [0, -12, 0],
                }
          }
          transition={reduceMotion ? undefined : { duration: 14, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-[10%] top-[8%] h-[min(70vw,520px)] w-[min(70vw,520px)] rounded-full bg-purple-600/30 blur-[120px]"
        />
        <motion.div
          animate={
            reduceMotion
              ? { opacity: 0.4 }
              : {
                  opacity: [0.35, 0.55, 0.35],
                  scale: [1, 1.12, 1],
                  x: [0, -18, 0],
                }
          }
          transition={
            reduceMotion ? undefined : { duration: 16, repeat: Infinity, ease: "easeInOut", delay: 0.8 }
          }
          className="absolute -right-[5%] bottom-[5%] h-[min(65vw,480px)] w-[min(65vw,480px)] rounded-full bg-lime-500/22 blur-[110px]"
        />
        <motion.div
          animate={reduceMotion ? undefined : { rotate: [0, 360] }}
          transition={reduceMotion ? undefined : { duration: 90, repeat: Infinity, ease: "linear" }}
          className="absolute left-1/2 top-1/2 h-[140%] w-[140%] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]"
          style={{
            background:
              "conic-gradient(from 180deg, rgba(168,85,247,0.9), transparent, rgba(163,230,53,0.8), transparent, rgba(168,85,247,0.9))",
          }}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <AuthModal
          mode={mode}
          googleOAuthEnabled={googleOAuthEnabled}
          passwordResetEnabled={passwordResetEnabled}
          passwordResetMode={passwordResetMode}
          onClose={() => router.replace("/")}
        />
      </div>
    </main>
  );
}