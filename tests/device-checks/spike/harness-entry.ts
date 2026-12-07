// Bundled by spike.mjs for the headless-browser spike only. Runs the real probe and classifier in Chromium.
import { classifyRun } from "../../../features/browser-check/logic/classify";
import { browserImageLoader, runBrowserCheck } from "../../../features/browser-check/logic/probe";
import type { Reference } from "../../../features/browser-check/logic/classify";

declare global {
  interface Window { runSpike: (reference: Record<"malware" | "adult", Reference>) => Promise<unknown> }
}

window.runSpike = async (reference) => {
  const observations = await runBrowserCheck({
    load: browserImageLoader(),
    reference: async () => reference,
    online: () => navigator.onLine,
    origin: window.location.origin,
    token: Math.random().toString(16).slice(2),
  });
  return { observations, decision: classifyRun(observations, "cloudflare-family") };
};
