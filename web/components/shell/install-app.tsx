"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PWA } from "@/lib/pwa/manifest";

const DISMISS_KEY = "sp-install-dismissed";

/** Chrome and Edge's install offer, which the page may hold and show later. Not in the DOM types yet. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** How this browser installs an app: its own prompt, the iPhone's Share menu, or not at all (already installed, or no support). */
export type InstallWay = "prompt" | "ios" | "none";

/** True when the page already runs as the installed app. */
export function isInstalled(win: Pick<Window, "matchMedia" | "navigator">): boolean {
  return win.matchMedia("(display-mode: standalone)").matches || (win.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** An iPhone or iPad, where Safari installs from Share, Add to Home Screen, and never offers a prompt. iPadOS reports itself as a Mac with touch. */
export function isAppleMobile(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/** Registers the service worker that shows the offline page when there is no signal. It caches nothing private (public/sw.js). */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register(PWA.serviceWorkerPath, { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);
  return null;
}

/**
 * How this browser can install Field Reports right now, and the two things to do about it. `respectDismiss` hides the offer for good
 * once the banner was dismissed; the Me sheet passes false, so installing stays one tap away there.
 */
export function useInstallOffer({ respectDismiss = true }: { respectDismiss?: boolean } = {}) {
  const [way, setWay] = useState<InstallWay>("none");
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    if (isInstalled(window) || (respectDismiss && window.localStorage.getItem(DISMISS_KEY) === "yes")) return;
    // The browser decides whether it can install, so what it supports is only known here, after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isAppleMobile(navigator.userAgent, navigator.maxTouchPoints)) setWay("ios");
    const handleOffer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
      setWay("prompt");
    };
    const handleInstalled = () => setWay("none");
    window.addEventListener("beforeinstallprompt", handleOffer);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleOffer);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, [respectDismiss]);

  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, "yes");
    setWay("none");
  };

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice.catch(() => ({ outcome: "dismissed" as const }));
    setPrompt(null);
    if (choice.outcome === "accepted") setWay("none");
  };

  return { way, install, dismiss };
}

/**
 * Offers to put Field Reports on the home screen, for a technician who opens it in the browser. Android and desktop Chrome show their
 * own install prompt from a button; an iPhone gets the two taps that do it. Hidden once installed, and for good once dismissed.
 */
export function InstallAppBanner() {
  const { way, install: handleInstall, dismiss: handleDismiss } = useInstallOffer();

  if (way === "none") return null;
  return (
    <section aria-label="Install the app" className="flex items-start gap-3 rounded-card border border-hairline bg-surface p-3 shadow-card sm:items-center">
      <Image src="/pwa/icon-192.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-body-md font-semibold">Put Field Reports on your home screen</p>
        {way === "ios" ? (
          <p className="text-body-md text-ink-2">
            Tap <Share aria-label="Share" className="inline size-4 align-[-3px]" /> Share, then <span className="font-semibold text-ink">Add to Home Screen</span>. It opens full screen, like an app.
          </p>
        ) : (
          <p className="text-body-md text-ink-2">It opens full screen, like an app, with New report one tap away.</p>
        )}
      </div>
      {way === "prompt" && <Button type="button" variant="primary" onClick={() => void handleInstall()} className="shrink-0">Install</Button>}
      <button type="button" onClick={handleDismiss} aria-label="Don't show this again" className="-m-1 grid size-11 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-board hover:text-ink">
        <X aria-hidden="true" className="size-4" />
      </button>
    </section>
  );
}
