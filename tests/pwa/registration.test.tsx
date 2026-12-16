import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

const page = vi.hoisted(() => ({ path: "/guides/first-iphone" }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useEffect: (effect: () => void) => effect(),
}));
vi.mock("../../components/Analytics", () => ({ Analytics: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([undefined, "1"])("wires manifest discovery and registration together for flag %s", async flag => {
  vi.stubEnv("KEEPWISE_PWA", flag);
  vi.stubGlobal("React", React);
  const origin = "https://example.test";
  const postMessage = vi.fn();
  const register = vi.fn(async () => {});
  const active = { scriptURL: origin + "/kw-offline.js", postMessage };
  vi.stubGlobal("navigator", { serviceWorker: { register, ready: Promise.resolve({ active }) } });
  vi.stubGlobal("location", new URL(origin + page.path));
  const { default: Layout, metadata } = await import("../../app/layout");
  renderToStaticMarkup(<Layout>Guide</Layout>);
  await Promise.resolve();
  if (!flag) {
    expect(metadata.manifest).toBeUndefined();
    expect(register).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();
  } else {
    expect(metadata.manifest).toBe("/keepwise.webmanifest");
    expect(register).toHaveBeenCalledWith("/kw-offline.js", { scope: "/", updateViaCache: "none" });
    expect(postMessage).toHaveBeenCalledWith(page.path);
  }
});
