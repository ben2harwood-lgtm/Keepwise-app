"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useStoreApp } from "./useStoreApp";
import { readCourseProgress } from "@/lib/course/progress";
import { resumeSession } from "@/lib/course/resume";

const tabs = [
  { label: "Home", href: "/", icon: "M3 11l9-8 9 8v10h-7v-7h-4v7H3Z" },
  { label: "Plan", href: "/library", icon: "M5 4h14v17H5zM9 3h6v3H9zM9 11h6M9 16h4" },
  { label: "Learn", href: "/app/learn", icon: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" },
  { label: "Help", href: "/emergency", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 8v5m0 3v.2" },
];

export async function openHome(event: Pick<React.MouseEvent, "preventDefault">) {
  const bridge = (window as Window & {
    Capacitor?: { Plugins?: { StoreRules?: { openHome?: (options: { course: number }) => Promise<void> } } };
  }).Capacitor?.Plugins?.StoreRules;
  if (!bridge?.openHome) return; // Older builds can still use the website home.
  event.preventDefault();
  try {
    // Only the number of the session to resume (0 for none), so the bundled home can offer it. Never a URL.
    await bridge.openHome({ course: resumeSession(readCourseProgress())?.number ?? 0 });
  } catch {
    window.location.assign("/");
  }
}

/** Help opens the contacts bundled in the app, which work with no connection. Older builds use /emergency. */
export async function openEmergency(event: Pick<React.MouseEvent, "preventDefault">) {
  const bridge = (window as Window & {
    Capacitor?: { Plugins?: { StoreRules?: { openEmergency?: () => Promise<void> } } };
  }).Capacitor?.Plugins?.StoreRules;
  if (!bridge?.openEmergency) return;
  event.preventDefault();
  try {
    await bridge.openEmergency();
  } catch {
    window.location.assign("/emergency");
  }
}

type EmergencyBridge = { openEmergency?: () => Promise<void> };

/**
 * A4: in the app, every link to /emergency opens the bundled contacts, including the signposts on saved pages
 * (a Next <Link> among them). Runs in the capture phase, before React, and stops the click there, so neither
 * the website navigation nor a second call happens. Older apps without the native method keep the website page.
 */
export function emergencyClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.pathname.replace(/\/+$/, "") !== "/emergency" || url.search) return;
  const bridge = (window as Window & { Capacitor?: { Plugins?: { StoreRules?: EmergencyBridge } } }).Capacitor?.Plugins?.StoreRules;
  if (typeof bridge?.openEmergency !== "function") return;
  event.stopPropagation();
  void openEmergency(event);
}

/** A4: with no connection, Plan opens the saved household plan instead of the family dashboard, which isn't kept. */
export function openPlan(event: Pick<React.MouseEvent, "preventDefault">) {
  if (navigator.onLine !== false) return;
  event.preventDefault();
  window.location.assign("/library/household");
}

export function StoreTabs({ planAvailable }: { planAvailable: boolean }) {
  const path = usePathname();
  const inApp = useStoreApp();
  useEffect(() => {
    if (!inApp || typeof document === "undefined") return;
    document.addEventListener("click", emergencyClick, true);
    return () => document.removeEventListener("click", emergencyClick, true);
  }, [inApp]);
  if (!inApp) return null;
  // A disabled Plan tab is never the current one (R0 still serves /plan and, in rollback, /account/delete).
  const current = /^\/(app\/learn|course|guides|research|trust\/evidence)(\/|$)/.test(path) ? "Learn"
    : planAvailable && /^\/(library|plan|account|sign-in)(\/|$)/.test(path) ? "Plan"
    : /^\/(emergency|first-hour)(\/|$)/.test(path) ? "Help" : "Home";

  return (
    <nav aria-label="KeepWise" className="app-glass app-tabs">
      {tabs.map(({ label, href, icon }) => {
        const disabled = label === "Plan" && !planAvailable;
        return (
          <a key={label} href={disabled ? undefined : href} aria-disabled={disabled || undefined}
             aria-current={!disabled && current === label ? "page" : undefined}
             onClick={label === "Home" ? openHome : label === "Help" ? openEmergency : label === "Plan" && !disabled ? openPlan : undefined}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={icon} />
            </svg>
            {label}
          </a>
        );
      })}
    </nav>
  );
}
