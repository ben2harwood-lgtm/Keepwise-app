import { isFreeSiteOnly, isSalesPath, SUBSCRIPTION_BILLING_READY } from "./account-release.mjs";
import { OCR_ASSETS } from "./launch";
import { HOLDING_PRIVACY, holdingPrivacyHeld } from "./holding-privacy";
import { PRIVACY_VERIFICATION } from "./privacy-verification";
import { codeWordWaits, correctionsHeld, helpWaits } from "./opening-holds";
import { isPreviewSite } from "./preview";
import { HELP, NO_VOICE_HELP as V } from "./safety/help-pages";
import { urgentLine } from "./safety/line-fixes";

/**
 * The quiet opening. keepwise.uk answers a visitor with one "opening soon" page while invited families, the store apps
 * and store reviewers use the real site. It is on for keepwise.uk (and www) unless the Worker setting KEEPWISE_HOLDING is exactly
 * "off", so a missing, mistyped or rolled-back setting keeps the site closed. The setting is read on each request, so
 * opening needs no rebuild. "1" turns it on for any address, for testing. It hides pages, it does not protect them:
 * members' pages still check the sign-in themselves. While it is on nobody can start or restart a charge.
 */
export function holdingOn(host: string | null | undefined, value: string | undefined = process.env.KEEPWISE_HOLDING): boolean {
  if (siteOpened(value, host)) return false;
  // Any address of ours, or any address at all on the Worker that is set up for keepwise.uk (its workers.dev one, say).
  return value?.trim() === "1" || maybeLive(host);
}
const opening = (value: string | undefined) => value?.trim().toLowerCase() === "off";
/** Opened for everyone. Give the address asked for where there is a request, so a wrong or missing APP_URL can't open the real one. */
export function siteOpened(value: string | undefined = process.env.KEEPWISE_HOLDING, host?: string | null): boolean {
  // A preview shows unchecked pages, so it never opens the real address, even if it is deployed there by mistake.
  return (isPreviewSite() && !maybeLive(host)) || (opening(value) && !salesTooEarly(host) && !notReady(host));
}
/** Either address may be the real one: the one asked for, which Cloudflare always sends, or the one this Worker is set up for. */
const maybeLive = (host?: string | null) => isLiveHost(siteHost(host)) || isLiveHost(configuredHost());
/**
 * The sales release (r1) can't open keepwise.uk while live buying is still shut in code: every page would offer a
 * membership nobody can buy. The quiet opening stays up instead. Open the free site with r0 or r0m.
 */
function salesTooEarly(host?: string | null): boolean {
  return process.env.KEEPWISE_RELEASE?.trim().toLowerCase() === "r1" && !SUBSCRIPTION_BILLING_READY && maybeLive(host);
}
/**
 * Everything opens together, once. keepwise.uk can't open while a correction is switched off (lib/opening-holds.ts), nor
 * from a build that didn't pass every launch check (scripts/release-ready.mjs; next.config.mjs writes KEEPWISE_READY into
 * the build, so no Worker setting can turn it on). A build made for keepwise.uk fails without those checks, so this is the second lock.
 */
function notReady(host?: string | null): boolean {
  return maybeLive(host) && (process.env.KEEPWISE_READY !== "1" || correctionsHeld().length > 0);
}
/** A request that arrives without its host is judged by the address this Worker is set up for, so it stays closed too. */
export function configuredHost(): string {
  // The same setting as appOrigin (lib/auth/policy.ts), which also validates it.
  try { return siteHost(new URL(process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").hostname); } catch { return ""; }
}

export const LIVE_HOST = "keepwise.uk";
/** Every name of the real site, www included, for a host already passed through siteHost. */
export const isLiveHost = (host: string) => host === LIVE_HOST || host.endsWith(`.${LIVE_HOST}`);
export const siteHost = (host: string | null | undefined) => host?.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "") ?? "";

export const HOLDING_ROBOTS = "noindex, nofollow, noarchive";

/** next.config.mjs headers don't reach a page answered in middleware. This one needs no script at all. */
export const HOLDING_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
} as const;

/** Each line is a claim in content/claims/register.json. The links line is registered as one row, joined with " · ". */
export const HOLDING_COPY = {
  heading: { id: "CLM-397-001", wording: "KeepWise is opening soon" },
  text: { id: "CLM-397-002", wording: "Online safety help for UK families. You can’t buy anything here yet." },
  links: { id: "CLM-397-003", wording: "Sign in · Contact us · Privacy notice · If you’ve been scammed" },
} as const;

/**
 * What a signed-out visitor can still open: sign-in, the pages the app stores and the law need, urgent help with the
 * pages it links to, and the pages our own emails and invitations link to.
 */
const OPEN = ["/sign-in", "/auth", "/privacy", "/terms", "/trust", "/account", "/emails/unsubscribe", "/founding",
  "/emergency", "/first-hour", "/code-word", "/guides/hacked-account-or-lost-phone", "/guides/picture-help",
  "/guides/ai-photo-apps", "/guides/ai-companions", "/guides/cyberbullying"];

/** What anyone can open on keepwise.uk from a build that never passed the launch checks: urgent help and nothing else. */
const URGENT = ["/emergency", "/first-hour"];
/**
 * A build that didn't pass every launch check, at the real address by mistake: one for a rehearsal, say. Its pages haven't
 * been checked, so nobody is let past the "opening soon" page, invited families and the apps included (Astra roll-75 Q01
 * J01-2). Urgent help stays: taking it away would be worse, and while a correction waits the page itself starts with the 999 line.
 */
export const uncheckedLive = (host?: string | null) => maybeLive(host) && process.env.KEEPWISE_READY !== "1";

export function openWhileHolding(pathname: string, open = OPEN): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (/^\/api(\/|$)/.test(path)) return true; // Not pages. Each route checks its own caller.
  if (/^\/[^/]+\.(ico|png|svg|txt|xml|webmanifest)$/.test(path) || OCR_ASSETS.includes(path)) return true;
  if (/^\/(fonts|images)\//.test(path)) return true;
  if (codeWordWaits(path)) return false;
  // The open guides send people to that help, and their own urgent lines aren't signed yet either.
  if (path.startsWith("/guides/") && helpWaits("/emergency")) return false;
  return open.some(page => path === page || path.startsWith(`${page}/`));
}

export type HoldingAnswer = "page" | "closed" | null;

/** "page": show the holding page. "closed": a buying route, shut to everyone. null: carry on as usual. */
export function holdingAnswer(pathname: string, known: boolean, host: string | null): HoldingAnswer {
  if (!holdingOn(host)) return null;
  // Invited families and the apps too: nobody sees the code word's old words.
  if (codeWordWaits(pathname.replace(/\/+$/, "") || "/")) return "page";
  // Nor old or half-corrected emergency help: the holding page, which then starts with the 999 line.
  if (helpWaits(pathname.replace(/\/+$/, "") || "/")) return "page";
  if (uncheckedLive(host)) return isSalesPath(pathname) ? "closed" : openWhileHolding(pathname, URGENT) ? null : "page";
  if (known || openWhileHolding(pathname)) return isSalesPath(pathname) ? "closed" : null;
  return "page";
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * For someone who can't make a voice call: the emergency part of the rebuilt /emergency's own card, word for word, so a link to
 * /emergency#no-voice still helps while that page waits (Astra roll-106 Q02 J01-1). Astra has passed these lines and Ben hasn't
 * signed them yet. A build made for keepwise.uk needs every hold off, and then this isn't shown. A build made for another address
 * and put at keepwise.uk by mistake would show it before he signs (see uncheckedLive). That is better than no help for someone who can't speak.
 */
const noVoice = () => {
  const link = (html: string) => html.replace("Call 999", 'Call <a href="tel:999" style="display:inline">999</a>')
    .replace("999bsl.co.uk", '<a href="https://999bsl.co.uk/" style="display:inline">999bsl.co.uk</a>');
  const lines = [V.MOBILE, V.LANDLINE, V.BSL, V.RELAY, V.TEXTPHONE, V.FAILS, V.TEXT]
    .map((line) => `<p style="margin-top:.75rem">${typeof line === "string" ? link(escape(line)) : `<strong>${escape(line.lead)}</strong> ${link(escape(line.rest))}`}</p>`);
  return `<section id="no-voice" tabindex="-1" aria-labelledby="no-voice-title" style="margin-top:3rem"><h2 id="no-voice-title" style="font-size:1.375rem;line-height:1.3">${escape(V.TITLE)}</h2>${lines.join("")}</section>`;
};

/**
 * One self-contained page: no script, no cookies, nothing from another site. While the emergency help waits, /emergency shows this
 * too, so it starts with the 999 line Ben has signed and has no link back to that help.
 * `urgentOnly`: a build that didn't pass every launch check opens nothing but urgent help, so nothing else is offered (Astra roll-102 Q06 J01-8).
 */
export function holdingHtml(urgentOnly = false): string {
  const [signIn, contact, privacy, scammed] = HOLDING_COPY.links.wording.split(" · ").map(escape);
  const heading = escape(HOLDING_COPY.heading.wording);
  const waits = helpWaits("/emergency");
  const help = waits ? "" : `<li><a href="/emergency">${scammed}</a></li>`;
  const urgent = waits ? `<p style="margin:0 0 2rem;color:#fbfbf3"><strong>${escape(urgentLine()).replace("999", '<a href="tel:999" style="display:inline">999</a>')}</strong><br><a href="#no-voice">${escape(HELP.NO_VOICE)}</a></p>` : "";
  const page = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${HOLDING_ROBOTS}">
<meta name="theme-color" content="#082d28">
<title>${heading}</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/newsreader-60pt-regular.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{font-family:Newsreader;src:url("/fonts/newsreader-60pt-regular.woff2") format("woff2");font-weight:200 800;font-display:swap}
@font-face{font-family:Manrope;src:url("/fonts/manrope-var.woff2") format("woff2");font-weight:200 800;font-display:swap}
*{box-sizing:border-box;margin:0}
html{background:#082d28;color:#fbfbf3;color-scheme:dark;-webkit-text-size-adjust:100%}
body{min-height:100vh;min-height:100svh;display:flex;flex-direction:column;justify-content:space-between;gap:3rem;padding:clamp(1.5rem,5vw,4rem);font:500 1.0625rem/1.6 Manrope,system-ui,sans-serif;background:radial-gradient(60rem 40rem at 85% 110%,rgba(217,185,120,.26),transparent 65%),radial-gradient(50rem 40rem at 0 0,#16463b,transparent 70%)}
.brand{display:flex;align-items:center;gap:.7rem;font-size:1.25rem;font-weight:700;letter-spacing:-.01em}
.brand svg{width:1.75rem;height:1.75rem;color:#d9b978}
h1{max-width:11ch;font:400 clamp(3rem,11vw,7rem)/1 Newsreader,Georgia,serif;letter-spacing:-.03em;text-wrap:balance}
main p{max-width:30rem;margin-top:1.5rem;font-size:clamp(1.0625rem,2.4vw,1.25rem);color:#c6e2d3}
ul{display:flex;flex-wrap:wrap;gap:.25rem 2rem;padding:1rem 0 0;list-style:none;border-top:1px solid rgba(251,251,243,.2)}
a{display:inline-flex;align-items:center;min-height:2.75rem;color:#f4d49e;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.3em}
a:hover{color:#fbfbf3}
a:focus-visible{outline:3px solid #f4d49e;outline-offset:3px;border-radius:2px}
</style>
</head>
<body>
<header class="brand"><svg viewBox="0 0 42 42" aria-hidden="true"><path fill="currentColor" d="M4 4Q4 2 6 2H15V20L32 2H40L23 20L41 40H27L15 25V36L4 41Z"/><path fill="currentColor" d="M18 2H28L18 13Z" opacity=".68"/></svg>KeepWise</header>
<main>${urgent}<h1>${heading}</h1><p>${escape(HOLDING_COPY.text.wording)}</p>${waits ? noVoice() : ""}</main>
<footer><nav aria-label="KeepWise"><ul>${isFreeSiteOnly() || urgentOnly ? "" : `<li><a href="/sign-in">${signIn}</a></li>`}<li><a href="mailto:hello@keepwise.uk">${contact}</a></li>${urgentOnly ? "" : `<li><a href="/privacy">${privacy}</a></li>`}${help}</ul></nav></footer>
</body>
</html>
`;
  return holdingPrivacyHeld() ? page : page.replace("<footer>", `<footer><p style="max-width:46rem;margin:0 0 1rem;font-size:.9375rem;color:#c6e2d3">${escape(`${HOLDING_PRIVACY.wording} ${PRIVACY_VERIFICATION.supportInboxWords}`)}</p><p style="max-width:46rem;margin:0 0 1rem;font-size:.9375rem;color:#c6e2d3">${escape(HOLDING_PRIVACY.objection)}</p>`);
}
