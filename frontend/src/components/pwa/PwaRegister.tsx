"use client";

import { useEffect, useState } from "react";
import { NcBadge, NcButton } from "@/components/ui/design-system";

export default function PwaRegister() {
  const [canInstall, setCanInstall] = useState(false);
  const [deferred, setDeferred] = useState<Event | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const onOffline = () => setOffline(!navigator.onLine);
    onOffline();
    window.addEventListener("online", onOffline);
    window.addEventListener("offline", onOffline);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event);
      setCanInstall(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const isPlaywright = navigator.webdriver;
    const allowSw =
      process.env.NODE_ENV === "production" &&
      !isPlaywright &&
      "serviceWorker" in navigator;

    if (allowSw) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    } else if ("serviceWorker" in navigator) {
      // Avoid stale SW conflicts during local/dev/E2E (preload + HTML caching).
      void navigator.serviceWorker.getRegistrations().then((regs) =>
        Promise.all(regs.map((reg) => reg.unregister())),
      );
    }

    return () => {
      window.removeEventListener("online", onOffline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  async function install() {
    const prompt = deferred as (Event & { prompt: () => Promise<void> }) | null;
    if (!prompt) return;
    await prompt.prompt();
    setCanInstall(false);
    setDeferred(null);
  }

  if (!canInstall && !offline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex max-w-sm flex-col gap-2 rounded-[15px] border border-purple-400/30 bg-black/80 p-3 backdrop-blur">
      {offline ? <NcBadge tone="rose">Offline shell active — mutations paused</NcBadge> : null}
      {canInstall ? (
        <NcButton onClick={() => void install()}>Install NEUROCART</NcButton>
      ) : null}
    </div>
  );
}
