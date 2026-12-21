"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useStoreApp } from "./useStoreApp";

const tabs = [
  { label: "Home", href: "/", icon: "M3 11l9-8 9 8v10h-7v-7h-4v7H3Z" },
  { label: "Plan", href: "/library", icon: "M5 4h14v17H5zM9 3h6v3H9zM9 11h6M9 16h4" },
  { label: "Learn", href: "/app/learn", icon: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" },
  { label: "Help", href: "/emergency", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 8v5m0 3v.2" },
];

export async function openHome(event: Pick<React.MouseEvent, "preventDefault">) {
  const bridge = (window as Window & {
    Capacitor?: { Plugins?: { StoreRules?: { openHome?: () => Promise<void> } } };
  }).Capacitor?.Plugins?.StoreRules;
  if (!bridge?.openHome) return; // Older builds can still use the website home.
  event.preventDefault();
  try {
    await bridge.openHome();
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

/** A4: in the app, every link to /emergency (signposts on saved pages too) opens the bundled contacts. */
export function emergencyClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || !(event.target instanceof Element)) return;
  const link = event.target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return;
  const url = new URL(link.href, location.href);
  if (url.origin === location.origin && url.pathname.replace(/\/+$/, "") === "/emergency" && !url.search) void openEmergency(event);
}

export function StoreTabs({ planAvailable }: { planAvailable: boolean }) {
  const path = usePathname();
  const inApp = useStoreApp();
  useEffect(() => {
    if (!inApp || typeof document === "undefined") return;
    document.addEventListener("click", emergencyClick);
    return () => document.removeEventListener("click", emergencyClick);
  }, [inApp]);
  if (!inApp) return null;
  const current = /^\/(app\/learn|course|guides|research|trust\/evidence)(\/|$)/.test(path) ? "Learn"
    : /^\/(library|plan|account|sign-in)(\/|$)/.test(path) ? "Plan"
    : /^\/(emergency|first-hour)(\/|$)/.test(path) ? "Help" : "Home";

  return (
    <nav aria-label="KeepWise" className="app-glass app-tabs">
      {tabs.map(({ label, href, icon }) => {
        const disabled = label === "Plan" && !planAvailable;
        return (
          <a key={label} href={disabled ? undefined : href} aria-disabled={disabled || undefined}
             aria-current={current === label ? "page" : undefined} onClick={label === "Home" ? openHome : label === "Help" ? openEmergency : undefined}>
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
