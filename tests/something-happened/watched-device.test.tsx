import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WATCHED_DEVICE } from "../../lib/safety/watched-device";

const pages = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/watched-device", async (original) => ({ ...(await original<object>()), watchedDeviceHeld: () => held }));
  const { Path } = await import("../../features/something-happened/ui/frame");
  const { bullying } = await import("../../features/something-happened/ui/bullying");
  const { picture } = await import("../../features/something-happened/ui/picture");
  const { money } = await import("../../features/something-happened/ui/money");
  return [<Path key="b" plan={bullying} day="2027-01-11" />, <Path key="p" plan={picture} day="2027-01-11" />, <Path key="m" plan={money} day="2027-01-11" />]
    .map((page) => renderToStaticMarkup(page).replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'"));
};
afterEach(() => { vi.doUnmock("../../lib/safety/watched-device"); vi.resetModules(); });

describe("the shared warning about a device someone checks", () => {
  it("shows once on a path, after the 999 line and before the first step, and only when it is off hold", async () => {
    for (const text of await pages(true)) expect(text).not.toContain(WATCHED_DEVICE);
    for (const text of await pages(false)) {
      expect(text.split(WATCHED_DEVICE)).toHaveLength(2);
      expect(text.indexOf(WATCHED_DEVICE)).toBeGreaterThan(text.indexOf("call 999 now."));
      expect(text.indexOf(WATCHED_DEVICE)).toBeLessThan(text.indexOf("Do this next"));
    }
  });
});
