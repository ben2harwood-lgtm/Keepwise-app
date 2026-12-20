import fs from "node:fs";
import path from "node:path";
import { MDXRemote } from "next-mdx-remote/rsc";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppEntryPage from "../../app/apps/[slug]/page";
import EmergencyPage from "../../app/emergency/page";
import AiTopicPage from "../../app/topics/ai/page";
import { WhyWeAdvise } from "../../components/trust/WhyWeAdvise";
import { Mdx } from "../../components/Mdx";
import { claims } from "../../content/claims/register.json";
import { AGE_BANDS, getAgeBand, getPlaybookOrModule } from "../../lib/content";
import { getGuide, getGuides, guideArea, guideForPlatform, guidesForArea } from "../../lib/guides";
import { getPlatformEntries } from "../../lib/topics/platforms";
import { AREAS } from "../../lib/topics/areas";
import { getEvidenceCard } from "../../lib/trust/evidence";
import config from "../../scripts/gate/config.json";

/** Public free guides (Team 8): every guide is dated, sourced, in a real area, and links only to pages that exist. */
const guides = getGuides();

function routeExists(href: string): boolean {
  const clean = href.split(/[?#]/)[0].replace(/\/$/, "");
  if (clean.startsWith("/guides/")) return !!getGuide(clean.slice("/guides/".length));
  const dir = path.join(process.cwd(), "app", clean);
  return fs.existsSync(path.join(dir, "page.tsx"));
}

describe("free guides", () => {
  const aiGuides = ["/guides/ai-companions", "/guides/nudify-apps", "/guides/deepfake-of-your-child"];

  afterEach(() => vi.unstubAllGlobals());

  it("acts on messages the account owner did not send even if sign-in works", () => {
    const plan = getGuide("hacked-account-or-lost-phone")!.body.split("## If..., then I...")[1].split("##")[0];
    expect(plan).toMatch(/message.*I didn't send.*then\*\* I follow.*A hacked account.*warn my contacts.*even if I can still sign in/i);
    expect(plan).not.toContain("If I can't");
  });

  it("distinguishes self-reporting from reporting for a child under 13", () => {
    const step = getPlaybookOrModule("cyberbullying")!.body.split("\n").find(line => line.includes("**Report Harmful Content**"))!;
    expect(step).toMatch(/13 or over to submit your own report/i);
    expect(step).toMatch(/under 13.*parent or guardian must fill in the form on their behalf/i);
    expect(step).not.toContain("open to everyone");
    const claim = claims.find(c => c.id === "CLM-3106")!;
    expect(step).toContain(claim.wording);
    expect(claim.wording).toMatch(/13 or over.*under 13.*parent or guardian/);
  });

  it("separates investment fraud, threats and online sexual abuse in the crypto playbook", () => {
    const body = getPlaybookOrModule("crypto-finance")!.body;
    expect(body).toMatch(/If money has gone.*Call the bank, then report to \*\*Report Fraud\*\*/);
    const help = body.split("## When to get help")[1].split("##")[0];
    expect(help).toMatch(/Danger now.*999.*threatens.*no immediate danger.*police.*101/is);
    expect(help.split("\n").filter(line => line.includes("CEOP"))).toEqual([
      expect.stringMatching(/If you suspect online child sexual abuse or grooming.*CEOP.*https:\/\/www\.ceop\.police\.uk\/ceop-reporting\//),
    ]);
  });

  it.each(["livestreaming", ...AGE_BANDS])("separates CEOP from threats and harassment in %s", (slug) => {
    const doc = slug === "livestreaming" ? getPlaybookOrModule(slug)! : getAgeBand(slug)!;
    const help = doc.body.split("## When to get help")[1].split("##")[0];
    const referrals = help.split("\n").filter(line => line.includes("CEOP"));
    expect(referrals).toEqual([
      expect.stringMatching(/^- If you suspect online child sexual abuse or grooming, report it to \*\*CEOP\*\*.*https:\/\/www\.ceop\.police\.uk\/ceop-reporting\//),
    ]);
    expect(help).toMatch(/Danger now.*999.*threats.*no immediate danger.*police.*101/is);
    expect(help).toMatch(/Report online harassment to the platform/i);
    if (slug === "livestreaming") {
      expect(doc.body.split("\n").filter(line => line.includes("CEOP"))).toEqual(referrals);
    }
  });

  it("renders the warning before any text-only screenshot step in both cyberbullying articles", async () => {
    vi.stubGlobal("React", React);
    for (const doc of [getGuide("cyberbullying")!, getPlaybookOrModule("cyberbullying")!]) {
      const remote = Mdx({ source: doc.body }).props.children;
      const html = renderToStaticMarkup(await MDXRemote(remote.props));
      const warning = "<strong>If a nude or sexual image of anyone under 18 is involved, do not save, screenshot, copy, download or forward it.</strong>";
      expect(html).toContain(warning);
      const [before, after] = html.split(warning);
      expect(before).not.toMatch(/screenshot|keep the evidence/i);
      expect(after).toMatch(/Note usernames and links instead\..*For text-only messages[^.]*no image visible, take screenshots/s);
    }
  });

  it.each([
    ["tablets", ["iPad", "Screen Time", "Fire", "child profile"]],
    ["windows-pc", ["school", "personal Microsoft account", "Edge"]],
    ["hacked-account-or-lost-phone", ["Find My", "Find Hub", "mark it as lost", "block the SIM"]],
  ] as const)("opens %s with urgent help and device-specific first steps", async (slug, actions) => {
    vi.stubGlobal("React", React);
    const remote = Mdx({ source: getGuide(slug)!.body }).props.children;
    const html = renderToStaticMarkup(await MDXRemote(remote.props));
    expect(html).toMatch(/^<h2>First steps<\/h2>/);
    const first = html.split("<h2>")[1];
    const [help, steps] = first.split("<ol>");
    expect(help).toContain('href="/emergency"');
    expect(help).toContain('href="/first-hour"');
    expect(steps.match(/<li>/g)).toHaveLength(3);
    for (const action of actions) expect(first).toContain(action);
  });

  it.each(["ai-chatbots", "other-ai-apps", "growing-up-online", "cyberbullying", "snapchat-family-center"])(
    "links from %s to all three AI harm guides",
    (slug) => {
      const body = getGuide(slug)!.body;
      for (const href of aiGuides) expect(body).toContain(`](${href})`);
    },
  );

  it("links to all three AI harm guides from the AI topic and emergency signpost", () => {
    const topic = renderToStaticMarkup(AiTopicPage());
    const emergency = renderToStaticMarkup(EmergencyPage());
    for (const href of aiGuides) {
      expect(topic).toContain(`href="${href}"`);
      expect(emergency).toContain(`href="${href}"`);
    }
  });

  it("has the priority sale guides", () => {
    for (const slug of ["first-iphone", "first-android", "hi-mum-texts", "parcel-texts", "ai-and-schoolwork"]) {
      expect(getGuide(slug), slug).toBeDefined();
    }
  });

  it("dates, sources and places every guide", () => {
    for (const g of guides) {
      expect(g.updatedAt, g.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.summary.length, g.slug).toBeGreaterThan(40);
      expect(g.sourceLinks.length, g.slug).toBeGreaterThan(0);
      for (const s of g.sourceLinks) expect(s.url, g.slug).toMatch(/^https:\/\//);
      expect(guideArea(g), g.slug).toBeDefined();
    }
  });

  it.each([
    ["ai-and-schoolwork", "/lesson-plan-ai-and-your-coursework-accessible--2", "/senior-leadership-team-briefing-pack"],
    ["discord-family-center", "/blog/safer-for-teens-same-discord-for-adults", "/press-releases/discord-launches-teen"],
    ["mac-screen-time", "/guide/child-safety/kmp239668ukx/web", "/108784"],
  ])("points %s at the replacement guidance", (slug, current, obsolete) => {
    const urls = getGuide(slug)!.sourceLinks.map(({ url }) => url);
    expect(urls.some((url) => url.endsWith(current))).toBe(true);
    expect(urls.some((url) => url.includes(obsolete))).toBe(false);
  });

  it("distinguishes Fortnite time limits from weekly reports", () => {
    const { summary, body } = getGuide("fortnite-settings")!;
    expect(summary).not.toMatch(/play each week/i);
    expect(body).toMatch(/daily limit/i);
    expect(body).not.toMatch(/weekly limit/i);
    expect(body).toMatch(/weekly time reports/i);
  });

  it.each([
    ["pinterest-and-bereal", /under 18s don't show up in search|discovery feed/i],
    ["whatsapp-settings", /no parent dashboard|WhatsApp is for 13 and over/i],
    ["twitch-settings", /no parent(?:al controls| account)/i],
  ] as const)("keeps unsupported blanket claims out of the %s summary and steps", (slug, claim) => {
    const { summary, body } = getGuide(slug)!;
    expect(summary).not.toMatch(claim);
    expect(body).not.toMatch(claim);
  });

  it("links only to public pages that exist, never into the member library", () => {
    for (const g of guides) {
      const internal = [...g.body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
      for (const href of internal) {
        expect(href.startsWith("/library"), `${g.slug} → ${href}`).toBe(false);
        expect(routeExists(href), `${g.slug} → ${href}`).toBe(true);
      }
    }
  });

  it("renders each evidence link once and points to a card that names the guide", () => {
    const prefix = "/trust/evidence/";
    for (const { slug } of guides) {
      const page = `/guides/${slug}`;
      const html = renderToStaticMarkup(WhyWeAdvise({ page }));
      const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(links).size, page).toBe(links.length);
      for (const href of links) {
        expect(href.startsWith(prefix), href).toBe(true);
        expect(getEvidenceCard(href.slice(prefix.length))?.usedIn, `${page} → ${href}`).toContain(page);
      }
    }
  });

  // Check specific advice independently of usedIn, so removing a link cannot make the test pass.
  it.each([
    ["call-back-on-a-number-you-know", "first-android", "first-iphone", "parcel-texts", "whatsapp-settings"],
    ["check-ai-answers-another-way", "ai-and-schoolwork", "ai-chatbots", "other-ai-apps", "reddit-for-teens", "smart-speakers"],
    ["code-word-never-replaces-the-callback", "hi-mum-texts", "growing-up-online"],
    ["dont-trust-how-it-looks-or-sounds", "first-android", "instagram-teen-accounts", "tiktok-family-pairing", "what-a-photo-gives-away"],
    ["limit-in-game-spending", "fortnite-settings", "game-consoles", "mac-screen-time", "minecraft-settings", "tablets"],
    ["make-it-easy-to-tell-you", "ai-companions", "cyberbullying", "deepfake-of-your-child", "nudify-apps", "twitch-settings"],
    ["passkeys-first-then-a-password-manager", "hacked-account-or-lost-phone"],
    ["phones-out-of-bedrooms-at-night", "screen-time-agreement", "smartwatches"],
    ["settings-help-talking-matters-more", "broadband-router", "chromebook", "school-devices", "windows-pc", "youtube-settings"],
    ["stop-when-a-message-rushes-you", "growing-up-online", "steam-families"],
    ["turn-on-automatic-updates", "broadband-router"],
    ["turn-on-two-step-verification", "whatsapp-settings"],
    ["use-family-tools-together", "discord-family-center", "pinterest-and-bereal", "roblox-chat-and-spending", "snapchat-family-center"],
    ["what-they-do-matters-more-than-minutes", "screen-time-agreement", "tablets"],
  ])("links to %s from guides giving that advice", (card, ...slugs) => {
    for (const slug of slugs) {
      const html = renderToStaticMarkup(WhyWeAdvise({ page: `/guides/${slug}` }));
      expect(html, slug).toContain(`href="/trust/evidence/${card}"`);
    }
  });

  it("gives the gate a sample for every guide", () => {
    const samples = (config.dynamicSamples as Record<string, string[]>)["/guides/[slug]"];
    expect(new Set(samples)).toEqual(new Set(guides.map((g) => `/guides/${g.slug}`)));
  });

  it("gives every /apps entry page a free guide", () => {
    for (const entry of getPlatformEntries()) {
      expect(guideForPlatform(entry.slug), entry.slug).toBeDefined();
    }
  });

  it("gives every topic area at least one free guide", () => {
    for (const area of AREAS) {
      expect(guidesForArea(area.slug).length, area.slug).toBeGreaterThan(0);
    }
  });

  it("opens the settings guide, not the scam guide, for WhatsApp", () => {
    expect(guideForPlatform("whatsapp")?.slug).toBe("whatsapp-settings");
  });

  it("reserves the WhatsApp setup steps for ages 13 and over and cites the age rule", () => {
    const guide = getGuide("whatsapp-settings")!;
    expect(guide.ageBands).toEqual(["11-12", "13-14", "15-16", "17-18"]);
    const [younger, older] = guide.body.split("## Ages 13 and over");
    expect(younger).toContain("## Ages 11–12");
    expect(younger).toMatch(/parent-managed account.*if WhatsApp offers/i);
    expect(younger).toContain("wait until they're 13");
    expect(older).toMatch(/UK.*at least 13.*own WhatsApp account/i);
    expect(older.match(/^### \d+\./gm)).toHaveLength(6);
    expect(guide.sourceLinks.map(({ url }) => url)).toContain("https://faq.whatsapp.com/695318248185629");
    expect(guide.updatedAt).toBe("2026-12-13");
  });

  it("shows both UK account options on the public WhatsApp app page", async () => {
    const page = await AppEntryPage({ params: Promise.resolve({ slug: "whatsapp" }) });
    const html = renderToStaticMarkup(page);
    expect(html).toMatch(/UK[^<]*11–12[^<]*parent-managed account[^<]*wait until 13/);
    expect(html).toMatch(/13 and over[^<]*manage their own account/);
    expect(html).toContain('href="/guides/whatsapp-settings"');
    expect(html).not.toMatch(/no parental dashboard/i);
  });
});
