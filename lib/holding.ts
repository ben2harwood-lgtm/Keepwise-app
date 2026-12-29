import { isFreeSiteOnly, isSalesPath, SUBSCRIPTION_BILLING_READY } from "./account-release.mjs";
import { OCR_ASSETS } from "./launch";
import { codeWordWaits, correctionsHeld, helpWaits } from "./opening-holds";
import { isPreviewSite } from "./preview";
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
 * J01-2). Urgent help stays: taking it away would be worse, and a correction that waits keeps its signed words there.
 */
export const uncheckedLive = (host?: string | null) => maybeLive(host) && process.env.KEEPWISE_READY !== "1";

export function openWhileHolding(pathname: string, open = OPEN): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (/^\/api(\/|$)/.test(path)) return true; // Not pages. Each route checks its own caller.
  if (/^\/[^/]+\.(ico|png|svg|txt|xml|webmanifest)$/.test(path) || OCR_ASSETS.includes(path)) return true;
  if (/^\/(fonts|images)\//.test(path)) return true;
  if (codeWordWaits(path)) return false;
  // Its own words aren't signed either, and only the rebuilt help links to it.
  if (path === "/guides/cyberbullying" && helpWaits("/emergency")) return false;
  return open.some(page => path === page || path.startsWith(`${page}/`));
}

export type HoldingAnswer = "page" | "help" | "closed" | null;

/** "page": show the holding page. "help": the short help page, in place of help pages that aren't ready. "closed": a buying route, shut to everyone. null: carry on as usual. */
export function holdingAnswer(pathname: string, known: boolean, host: string | null): HoldingAnswer {
  if (!holdingOn(host)) return null;
  // Invited families and the apps too: nobody sees the code word's old words.
  if (codeWordWaits(pathname.replace(/\/+$/, "") || "/")) return "page";
  // The same for everyone here too.
  if (helpWaits(pathname.replace(/\/+$/, "") || "/")) return "help";
  if (uncheckedLive(host)) return isSalesPath(pathname) ? "closed" : openWhileHolding(pathname, URGENT) ? null : "page";
  if (known || openWhileHolding(pathname)) return isSalesPath(pathname) ? "closed" : null;
  return "page";
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One self-contained page: no script, no cookies, nothing from another site. `title` and `body` are already escaped. */
const shell = (title: string, extra: string, body: string) => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${HOLDING_ROBOTS}">
<meta name="theme-color" content="#082d28">
<title>${title}</title>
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
${extra}</style>
</head>
<body>
<header class="brand"><svg viewBox="0 0 42 42" aria-hidden="true"><path fill="currentColor" d="M4 4Q4 2 6 2H15V20L32 2H40L23 20L41 40H27L15 25V36L4 41Z"/><path fill="currentColor" d="M18 2H28L18 13Z" opacity=".68"/></svg>KeepWise</header>
${body}
</body>
</html>
`;

/** `urgentOnly`: a build that didn't pass every launch check opens nothing but urgent help, so nothing else is offered (Astra roll-102 Q06 J01-8). */
export function holdingHtml(urgentOnly = false): string {
  const [signIn, contact, privacy, scammed] = HOLDING_COPY.links.wording.split(" · ").map(escape);
  const heading = escape(HOLDING_COPY.heading.wording);
  return shell(heading, "", `<main><h1>${heading}</h1><p>${escape(HOLDING_COPY.text.wording)}</p></main>
<footer><nav aria-label="KeepWise"><ul>${isFreeSiteOnly() || urgentOnly ? "" : `<li><a href="/sign-in">${signIn}</a></li>`}<li><a href="mailto:hello@keepwise.uk">${contact}</a></li>${urgentOnly ? "" : `<li><a href="/privacy">${privacy}</a></li>`}<li><a href="/emergency">${scammed}</a></li></ul></nav></footer>`);
}

/**
 * The short page at /emergency and /first-hour until the rebuilt ones are ready. Every line is one Ben has already signed, word for
 * word, and each id is its claim. Our guides link straight to #child-threatened, so the urgent lines come again there. Hanging up and the landline come before the call to the bank.
 */
export const HELP_COPY = {
  urgent: { id: "CLM-421-001", wording: urgentLine() },
  child: { id: "CLM-390-018", wording: "If you're under 18, tell a trusted adult. Childline (under-19s): 0800 1111." },
  distress: { id: "CLM-324-006", wording: "If anyone has harmed themselves or might, call 999 now. If you or your child are struggling to cope, call Samaritans free, any time, on 116 123." },
  mentalHealth: { id: "CLM-8500", wording: "For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000." },
  threat: { id: "CLM-324-056", wording: "Someone threatening to share a nude or intimate image or video unless you pay or do what they want." },
  dontPay: { id: "CLM-324-052", wording: "Stop replying. Don't pay, and don't send any more images or videos." },
  notFault: { id: "CLM-324-054", wording: "It is not your fault, or your child's." },
  reportThreat: { id: "CLM-390-015", wording: "If there is no immediate danger, report the blackmail to police on 101 now. You can report the threat even if you have never seen the image or video. If you've already blocked them or deleted the chat, still report it." },
  picture: { id: "CLM-8505", wording: "Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image or video of an under-18." },
  hangUp: { id: "CLM-8321", wording: "On a call with them? Hang up, and use a different phone for your bank if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them." },
  screen: { id: "CLM-8304", wording: "Can someone see or control your screen? Disconnect that device from the internet now." },
  bank: { id: "CLM-8309", wording: "Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself." },
} as const;

/** 159 stays plain text: this phone may be the one the scammer can control. */
const dial = (line: string) => escape(line).replace(/\b(?:999|101|111|116 123|0800 1111|0808 808 8000)\b/g, (n) => `<a class="tel" href="tel:${n.replace(/ /g, "")}">${n}</a>`);

export function helpHtml(urgentOnly = false): string {
  const [, contact, privacy, scammed] = HOLDING_COPY.links.wording.split(" · ").map(escape);
  const { urgent, child, distress, mentalHealth, threat, dontPay, notFault, reportThreat, picture, hangUp, screen, bank } = HELP_COPY;
  const lines = (...of: { wording: string }[]) => of.map(({ wording }) => `<p>${dial(wording)}</p>`).join("");
  return shell(escape(urgent.wording), `h1.help{max-width:22ch;font-size:clamp(2rem,6vw,3.25rem);line-height:1.15}h2{max-width:28ch;margin-top:2.5rem;font:400 clamp(1.5rem,4vw,2rem)/1.2 Newsreader,Georgia,serif}main.help p{max-width:38rem;color:#fbfbf3}.tel{display:inline;font-weight:700;color:#f4d49e}`,
    `<main class="help"><h1 class="help">${dial(urgent.wording)}</h1>${lines(child, distress, mentalHealth)}<section id="child-threatened"><h2 id="sextortion">${escape(threat.wording)}</h2>${lines(urgent, distress, child, dontPay, notFault, reportThreat, picture)}</section><h2>${scammed}</h2>${lines(hangUp, screen, bank)}</main>
<footer><nav aria-label="KeepWise"><ul><li><a href="mailto:hello@keepwise.uk">${contact}</a></li>${urgentOnly ? "" : `<li><a href="/privacy">${privacy}</a></li>`}</ul></nav></footer>`);
}
