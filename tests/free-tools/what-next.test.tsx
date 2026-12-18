import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import CodeWord from "../../app/code-word/page";
import FirstHour from "../../app/first-hour/page";
import Checklist from "../../app/checklist/page";
import Sample from "../../app/sample/page";
import Emergency from "../../app/emergency/page";
import { GuidePage } from "../../components/guides/GuidePage";
import { getGuides } from "../../lib/guides";
import { isFreeSitePath, servedPath } from "../../lib/release";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

vi.mock("../../components/Mdx", () => ({ Mdx: () => null }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const pages = [
  ["/code-word", <CodeWord />, "/first-hour"],
  ["/first-hour", <FirstHour />, "/code-word"],
  ["/checklist", <Checklist />, "/sample"],
  ["/sample", <Sample />, "/start"],
  ["/emergency", <Emergency />, "/first-hour"],
  ...getGuides().map(guide => [
    `/guides/${guide.slug}`, <GuidePage key={guide.slug} guide={guide} />,
    guide.areaSlug === "devices-and-home" ? "/checklist" : "/code-word",
  ] as const),
] as const;

describe("What next", () => {
  it("leaves existing endings in place by default", () => {
    vi.stubEnv("KEEPWISE_WHAT_NEXT", undefined);
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    for (const [path, element] of pages) {
      const html = renderToStaticMarkup(element);
      expect(html, path).not.toContain("Share this page link");
      // Held until /pricing is back on the launch list (checkout open; lib/release.ts pricingShown).
      if (path === "/checklist" || path === "/sample") expect(html).not.toContain("See the household membership");
      if (path.startsWith("/guides/")) expect(html).toContain("Remind me to recheck");
    }
  });

  it.each(["r0", "r1"])("gives each page one served free next step and a share action on %s", release => {
    vi.stubEnv("KEEPWISE_WHAT_NEXT", "1");
    vi.stubEnv("KEEPWISE_WHAT_NEXT_REMINDERS", undefined);
    vi.stubEnv("KEEPWISE_RELEASE", release);
    for (const [path, element, target] of pages) {
      const html = renderToStaticMarkup(element);
      const page = parsePage(html);
      const endings = page.querySelectorAll("main section[aria-labelledby=what-next]");
      expect(endings, path).toHaveLength(1);
      const ending = endings[0];
      expect(ending.querySelector("h2").text).toBe("What next?");
      expect(ending.querySelector("button").text).toBe("Share this page link");
      expect(ending.text).not.toContain("Remind me");
      expect(isFreeSitePath(target)).toBe(true);
      expect(servedPath(target)).toBe(target);
      const urgent = path === "/first-hour" || path === "/emergency";
      const sales = false; // no membership link on any release while /pricing is held (checkout not open)
      expect(ending.querySelectorAll("a").map((a: Element) => a.getAttribute("href")), path)
        .toEqual(sales ? [target, "/pricing"] : [target]);
      expect(page.querySelectorAll("main [data-kw-buy]"), path).toHaveLength(sales ? 1 : 0);
      if (urgent) expect(html, path).not.toMatch(/membership|subscribe|pricing|checkout|data-kw-buy|sign up|free trial/i);
    }
  });
});

describe("What next slots", () => {
  it("requires a separate opt-in for the F4 reminder", async () => {
    const { WhatNext } = await import("../../components/free-tools/WhatNext");
    const render = () => renderToStaticMarkup(<WhatNext page="/sample" reminder={<button>Remind me</button>} />);
    vi.stubEnv("KEEPWISE_WHAT_NEXT", "1");
    vi.stubEnv("KEEPWISE_WHAT_NEXT_REMINDERS", undefined);
    expect(render()).not.toContain("Remind me");
    vi.stubEnv("KEEPWISE_WHAT_NEXT_REMINDERS", "1");
    expect(render()).toContain("Remind me");
    vi.stubEnv("KEEPWISE_WHAT_NEXT", "0");
    expect(render()).toBe("");
  });

  it("shares only the public page URL and keeps cancellation quiet", async () => {
    const { sharePage } = await import("../../components/free-tools/SharePageButton");
    const origin = "https://example.invalid";
    vi.stubGlobal("window", { location: new URL(origin + "/code-word?name=private#word") });
    const share = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new DOMException("", "AbortError"));
    vi.stubGlobal("navigator", { share });
    expect(await sharePage("/code-word")).toBeUndefined();
    expect(share).toHaveBeenCalledWith({ url: origin + "/code-word" });
    expect(await sharePage("/code-word")).toBeUndefined();
    vi.stubGlobal("navigator", {});
    expect(await sharePage("/guides/ai-and-schoolwork")).toBe(origin + "/guides/ai-and-schoolwork");
  });
});
