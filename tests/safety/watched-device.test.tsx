import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { HELP } from "../../lib/safety/help-pages";
import { WATCHED_DEVICE, watchedDeviceHeld } from "../../lib/safety/watched-device";

type Node = ReturnType<typeof parsePage>;
const text = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
const load = async (held: boolean, rebuilt = false) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => !rebuilt }));
  vi.doMock("../../lib/safety/watched-device", async (original) => ({ ...(await original<object>()), watchedDeviceHeld: () => held }));
  const { default: Emergency } = await import("../../app/emergency/page");
  const { default: FirstHour } = await import("../../app/first-hour/page");
  const { default: OnlineHarms } = await import("../../app/topics/online-harms/page");
  const { GuidePage } = await import("../../components/guides/GuidePage");
  const { getGuide } = await import("../../lib/guides");
  const guide = (slug: string) => parsePage(renderToStaticMarkup(<GuidePage guide={getGuide(slug)!} />));
  return {
    sensitive: {
      "/emergency": parsePage(renderToStaticMarkup(<Emergency />)),
      "/first-hour": parsePage(renderToStaticMarkup(<FirstHour />)),
      "/topics/online-harms": parsePage(renderToStaticMarkup(<OnlineHarms />)),
      ...Object.fromEntries(["cyberbullying", "ai-photo-apps", "picture-help", "ai-companions"].map((slug) => [`/guides/${slug}`, guide(slug)])),
    } as Record<string, Node>,
    other: guide("first-iphone"),
  };
};
afterEach(() => { vi.doUnmock("../../lib/safety/help-pages-held"); vi.doUnmock("../../lib/safety/watched-device"); vi.resetModules(); });

describe("the warning for someone whose device is being checked", () => {
  it("comes off hold only once Ben has approved it", () => {
    if (!watchedDeviceHeld()) expect(unapproved([WATCHED_DEVICE])).toEqual([]);
  });

  it("shows nowhere while it is held", async () => {
    const { sensitive } = await load(true);
    for (const [route, page] of Object.entries(sensitive)) expect(text(page), route).not.toContain("Someone who checks this device");
  });

  it("shows in the first section of each sensitive page, and again on the blackmail card, with both numbers to tap", async () => {
    const { sensitive, other } = await load(false);
    for (const [route, page] of Object.entries(sensitive)) {
      const lines = page.querySelectorAll("p").filter((p: Node) => text(p) === WATCHED_DEVICE);
      expect(lines, route).toHaveLength(route === "/emergency" ? 2 : 1);
      expect(text(page.querySelector("main section")), route).toContain(WATCHED_DEVICE);
      for (const line of lines) expect(line.querySelectorAll("a").map((a: Node) => a.getAttribute("href")), route).toEqual(["tel:999", "tel:08001111"]);
    }
    // The start page links straight to this card. Its own 999 line stays first.
    const card = text(sensitive["/emergency"].querySelector("#child-threatened"));
    expect(card.indexOf("If anyone is in immediate danger or someone is threatening violence, call 999 now.")).toBeGreaterThan(-1);
    expect(card.indexOf(WATCHED_DEVICE)).toBeGreaterThan(card.indexOf("threatening violence, call 999 now."));
    expect(text(other)).not.toContain(WATCHED_DEVICE);
  });

  it("gives way to the rebuilt pages' own warning, so the two never sit together", async () => {
    const { sensitive } = await load(false, true);
    for (const [route, page] of Object.entries(sensitive)) {
      const guide = route.startsWith("/guides/");
      const count = (line: string) => page.querySelectorAll("p").filter((p: Node) => text(p) === line).length;
      expect(count(WATCHED_DEVICE), route).toBe(guide ? 1 : 0);
      expect(count(HELP.CHECKED), route).toBe(guide ? 0 : route === "/emergency" ? 2 : 1);
      if (guide) continue;
      expect(text(page), route).not.toContain("Someone who checks this device");
      const first = page.querySelector("main section");
      const line = first.querySelectorAll("p").find((p: Node) => text(p) === HELP.CHECKED);
      expect(line, route).toBeTruthy();
      expect(line.querySelectorAll("a").map((a: Node) => a.getAttribute("href")), route).toEqual([route === "/emergency" ? "#support-options" : "/emergency#support-options", "tel:08001111"]);
      // 999 comes before the warning, so nobody in danger stops to change device.
      expect(text(page).indexOf("999"), route).toBeLessThan(text(page).indexOf(HELP.CHECKED));
    }
    const card = text(sensitive["/emergency"].querySelector("#child-threatened"));
    expect(card.indexOf(HELP.THRESHOLD)).toBeGreaterThan(-1);
    expect(card.indexOf(HELP.CHECKED)).toBeGreaterThan(card.indexOf(HELP.THRESHOLD));
  });
});
