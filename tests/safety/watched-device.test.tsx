import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { WATCHED_DEVICE, watchedDeviceHeld } from "../../lib/safety/watched-device";

type Node = ReturnType<typeof parsePage>;
const text = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
const load = async (held: boolean) => {
  vi.resetModules();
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
      ...Object.fromEntries(["cyberbullying", "nudify-apps", "deepfake-of-your-child", "ai-companions"].map((slug) => [`/guides/${slug}`, guide(slug)])),
    } as Record<string, Node>,
    other: guide("first-iphone"),
  };
};
afterEach(() => { vi.doUnmock("../../lib/safety/watched-device"); vi.resetModules(); });

describe("the warning for someone whose device is being checked", () => {
  it("comes off hold only once Ben has approved it", () => {
    if (!watchedDeviceHeld()) expect(unapproved([WATCHED_DEVICE])).toEqual([]);
  });

  it("shows nowhere while it is held", async () => {
    const { sensitive } = await load(true);
    for (const [route, page] of Object.entries(sensitive)) expect(text(page), route).not.toContain("Someone who checks this device");
  });

  it("shows once, in the first section of each sensitive page, with both numbers to tap", async () => {
    const { sensitive, other } = await load(false);
    for (const [route, page] of Object.entries(sensitive)) {
      const lines = page.querySelectorAll("p").filter((p: Node) => text(p) === WATCHED_DEVICE);
      expect(lines, route).toHaveLength(1);
      expect(text(page.querySelector("main section")), route).toContain(WATCHED_DEVICE);
      expect(lines[0].querySelectorAll("a").map((a: Node) => a.getAttribute("href")), route).toEqual(["tel:999", "tel:08001111"]);
    }
    expect(text(other)).not.toContain(WATCHED_DEVICE);
    expect(text(parsePage(readFileSync("mobile/held/emergency.html", "utf8")))).toContain(WATCHED_DEVICE);
  });
});
