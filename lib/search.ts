import type { Metadata } from "next";
import { brand } from "./brand";
import { isLaunchPath, isStudyBuild } from "./launch";
import { isPreviewSite } from "./preview";
import { isFreeSitePath } from "./release";
import { FRESHNESS_PATH, freshnessListAvailable } from "./trust/freshness-page";

/** Search candidates exclude the personalised plan, even though R0 serves it. */
export const PUBLIC_PAGES = [
  "/", "/start", "/checklist", "/sample", "/first-hour", "/code-word", "/emergency",
  "/what-you-get", "/how-it-works", "/guides", "/topics", "/everything-we-cover", "/terms", "/privacy",
] as const;

// Pin the generated pages separately from the catalogue. A new file under a free
// prefix needs an explicit search decision before it can appear in search.
const searchPages = new Set<string>([
  ...PUBLIC_PAGES,
  "/topics/ai", "/topics/apps-games-and-social", "/topics/devices-and-home", "/topics/growing-up-online",
  "/topics/online-harms", "/topics/privacy-and-footprint", "/topics/scams-and-money",
  "/topics/screen-time-and-wellbeing", "/topics/when-something-happens",
  "/guides/ai-and-schoolwork", "/guides/ai-chatbots", "/guides/ai-companions", "/guides/broadband-router",
  "/guides/chromebook", "/guides/cyberbullying", "/guides/deepfake-of-your-child",
  "/guides/discord-family-center", "/guides/first-android", "/guides/first-iphone",
  "/guides/fortnite-settings", "/guides/game-consoles", "/guides/growing-up-online",
  "/guides/hacked-account-or-lost-phone", "/guides/hi-mum-texts", "/guides/instagram-teen-accounts",
  "/guides/mac-screen-time", "/guides/minecraft-settings", "/guides/nudify-apps", "/guides/other-ai-apps",
  "/guides/parcel-texts", "/guides/pinterest-and-bereal", "/guides/reddit-for-teens",
  "/guides/roblox-chat-and-spending", "/guides/school-devices", "/guides/screen-time-agreement",
  "/guides/smart-speakers", "/guides/smartwatches", "/guides/snapchat-family-center",
  "/guides/steam-families", "/guides/tablets", "/guides/tiktok-family-pairing", "/guides/twitch-settings",
  "/guides/what-a-photo-gives-away", "/guides/whatsapp-settings", "/guides/windows-pc",
  "/guides/youtube-settings",
  "/guides/royal-mail-parcel-fee", "/guides/hmrc-refund", "/guides/hi-mum-new-number", "/guides/dvla-vehicle-tax", "/guides/bank-fraud-team-call", "/guides/whatsapp-code-request", "/guides/deepfake-voice-call", "/guides/delivery-app-refund",
  "/apps/ai-chatbots", "/apps/apple-screen-time", "/apps/broadband-router", "/apps/discord",
  "/apps/fortnite", "/apps/game-consoles", "/apps/google-family-link", "/apps/instagram", "/apps/minecraft",
  "/apps/pinterest-bereal", "/apps/reddit", "/apps/roblox", "/apps/school-devices", "/apps/snapchat",
  "/apps/steam", "/apps/tiktok", "/apps/twitch", "/apps/whatsapp", "/apps/youtube",
  "/trust/corrections", "/trust/evidence", "/trust/freshness", "/trust", "/trust/people", "/trust/report",
  "/trust/evidence/call-back-on-a-number-you-know", "/trust/evidence/check-ai-answers-another-way",
  "/trust/evidence/code-word-never-replaces-the-callback",
  "/trust/evidence/dont-trust-how-it-looks-or-sounds", "/trust/evidence/limit-in-game-spending",
  "/trust/evidence/make-it-easy-to-tell-you", "/trust/evidence/passkeys-first-then-a-password-manager",
  "/trust/evidence/phones-out-of-bedrooms-at-night", "/trust/evidence/settings-help-talking-matters-more",
  "/trust/evidence/stop-when-a-message-rushes-you", "/trust/evidence/turn-on-automatic-updates",
  "/trust/evidence/turn-on-two-step-verification", "/trust/evidence/use-family-tools-together",
  "/trust/evidence/what-they-do-matters-more-than-minutes",
]);

export function isSearchPage(path: string): boolean {
  return searchPages.has(path) && isFreeSitePath(path) && isLaunchPath(path) && (path !== FRESHNESS_PATH || freshnessListAvailable());
}

export const SEARCH_ORIGIN = "https://keepwise.uk";

export function liveSearchOrigin(): string | null {
  return process.env.KEEPWISE_SEARCH_LIVE === "1" ? searchOrigin(SEARCH_ORIGIN) : null;
}

/** An app URL or a sales release alone is never search approval. */
export function searchOrigin(approvedOrigin: string | null): string | null {
  const release = process.env.KEEPWISE_RELEASE?.trim().toLowerCase();
  if (release !== "r0" && release !== "r1") return null;
  if (isPreviewSite() || isStudyBuild() || process.env.LAUNCH_ALL === "1") return null;
  if (!approvedOrigin || !approvedOrigin.startsWith("https://") || !URL.canParse(approvedOrigin)
    || new URL(approvedOrigin).origin !== approvedOrigin) return null;
  if (brand.url !== approvedOrigin && brand.url !== approvedOrigin + "/") return null;
  return approvedOrigin;
}

/**
 * Social-share tags (red-team 18 Dec 2026, D08): one site-level card, so a shared link shows the name and tagline
 * instead of a bare URL. No image until one is approved. The canonical link stays with search approval below.
 */
export const SHARE_METADATA = {
  openGraph: { siteName: brand.name, type: "website", locale: "en_GB", title: brand.name, description: brand.tagline },
  twitter: { card: "summary", title: brand.name, description: brand.tagline },
} satisfies Metadata;

/** An explicit origin is for the offline release rehearsal. Pages use the flag. */
export function searchMetadata(path: string, approvedOrigin: string | null = liveSearchOrigin()): Metadata {
  const origin = searchOrigin(approvedOrigin);
  if (!origin || !isSearchPage(path)) return { robots: { index: false, follow: false } };
  return {
    alternates: { canonical: origin + path },
    openGraph: { ...SHARE_METADATA.openGraph, url: origin + path },
    robots: { index: true, follow: true },
  };
}
