import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../app/robots";
import { sitemapPaths } from "../app/sitemap";
import { claims } from "../content/claims/register.json";
import callback from "../content/evidence/call-back-on-a-number-you-know.json";
import codeWord from "../content/evidence/code-word-never-replaces-the-callback.json";
import { requireLibraryAccess } from "../lib/guard";
import { shouldServe } from "../lib/launch";
import { isFreeSitePath } from "../lib/release";
import { SIGNPOST, verifySignpost } from "../lib/signpost";
import { middleware } from "../middleware";

vi.mock("../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
vi.mock("../lib/signpost", { spy: true });

const route = "/library/calls";
const page = () => import("../app/library/calls/page");
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
async function renderGuide() {
  vi.stubEnv("KEEPWISE_KW158", "1");
  return renderToStaticMarkup(await (await page()).default());
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("KW158 calls and voice notes", () => {
  it.each(["r0", "r1"])("keeps the route closed in %s even with the guide flag set", release => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    vi.stubEnv("KEEPWISE_KW158", "1");
    vi.stubEnv("LAUNCH_ALL", undefined);
    vi.stubEnv("KEEPWISE_PREVIEW", undefined);
    expect(middleware(new NextRequest("https://example.invalid" + route)).status).toBe(404);
  });

  it("stays off release and search lists and defaults to 404 before member access", async () => {
    expect(shouldServe(route, undefined, true, true)).toBe(false);
    expect(isFreeSitePath(route)).toBe(false);
    expect(sitemapPaths()).not.toContain(route);
    expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
    const { default: Calls, metadata } = await page();
    expect(metadata.robots).toEqual({ index: false, follow: false });
    for (const flag of [undefined, "0", "true"]) {
      vi.stubEnv("KEEPWISE_KW158", flag);
      await expect(Calls()).rejects.toThrow("404");
    }
    expect(requireLibraryAccess).not.toHaveBeenCalled();
  });

  it("still requires membership before assembling the guide", async () => {
    vi.mocked(requireLibraryAccess).mockRejectedValueOnce(new Error("Denied"));
    await expect(renderGuide()).rejects.toThrow("Denied");
    expect(verifySignpost).not.toHaveBeenCalled();
  });

  it("shows the verified signpost and shared bank line in full before the questions", async () => {
    const html = await renderGuide();
    expect(verifySignpost).toHaveBeenCalledOnce();
    const before = plain(html.split("<details")[0].replace(/<\/?strong>/g, ""));
    expect(before).toContain(SIGNPOST.replace(/\*\*/g, "").replace(/^- /gm, "").replace(/\s+/g, " "));
    const bank = "Worried about your bank? Call 159, or the number on the back of your bank card.";
    expect(readFileSync("components/household/RelativeView.tsx", "utf8").replace(/<\/?strong>/g, "")).toContain(bank);
    expect(before).toContain(bank);
    expect(before.indexOf("999")).toBeLessThan(before.indexOf("159"));
  });

  it("ends every route through both questions with the code word and known-number callback", async () => {
    const html = await renderGuide();
    expect(callback.advice).toBe("Hang up and call back on a number you already have");
    expect(codeWord.advice).toContain("never let it replace the callback");
    const channels = html.split(/<summary[^>]*>(?:A phone call|A voice note)<\/summary>/).slice(1);
    expect(channels).toHaveLength(2);
    for (const channel of channels) {
      expect(channel).toContain("What worries you?");
      const answers = [...channel.matchAll(/<summary[^>]*>(.*?)<\/summary>(.*?)<\/details>/gs)];
      expect(answers.map(m => m[1])).toEqual(["It sounds like someone in my family", "They want money, a code or secrecy", "Something else, or I’m unsure"]);
      expect(answers[0][2]).toMatch(/cloned voice/i);
      for (const [, , result] of answers) {
        expect(plain(result).endsWith(codeWord.advice + ". " + callback.advice + ".")).toBe(true);
      }
    }
  });

  it("uses native choices without media APIs, uploads or network calls", async () => {
    const forbidden = vi.fn(() => { throw new Error("Unexpected media or network use"); });
    for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "MediaRecorder", "AudioContext", "Audio"]) {
      vi.stubGlobal(name, forbidden);
    }
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: forbidden }, sendBeacon: forbidden });
    const html = await renderGuide();
    expect(forbidden).not.toHaveBeenCalled();
    expect(html).not.toMatch(/<(audio|video|source|input|textarea|form|script|iframe|img)\b|\ssrc=/i);
    expect(readFileSync("app/library/calls/page.tsx", "utf8")).not.toMatch(
      /use client|on[A-Z]\w*=|getUserMedia|mediaDevices|MediaRecorder|AudioContext|fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|sessionStorage/,
    );
    const notice = "No audio is recorded, uploaded or analysed.";
    expect(html).toContain(notice);
    const entries = claims.filter(c => c.surfaces.includes(route));
    expect(entries.map(c => c.wording)).toContain(notice);
    for (const entry of entries) {
      expect(entry.status).toBe("pending-ben");
      expect(plain(html)).toContain(entry.wording);
    }
  });
});
