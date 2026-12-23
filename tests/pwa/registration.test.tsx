import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

const page = vi.hoisted(() => ({ path: "/guides/first-iphone", cleanup: [] as (() => void)[] }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) page.cleanup.push(cleanup);
  },
}));
vi.mock("../../components/Analytics", () => ({ Analytics: () => null }));
vi.mock("../../components/SkipLink", () => ({ SkipLink: () => null }));

function unmount() {
  for (const cleanup of page.cleanup.splice(0)) cleanup();
}

afterEach(() => {
  unmount();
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
  const active = { scriptURL: origin + "/kw-offline.js", postMessage, state: "activated" };
  const serviceWorker = Object.assign(new EventTarget(), {
    register, ready: Promise.resolve({ active }), controller: null as typeof active | null,
  });
  vi.stubGlobal("navigator", { serviceWorker });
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
    serviceWorker.controller = active;
    serviceWorker.dispatchEvent(new Event("controllerchange"));
    expect(postMessage).toHaveBeenCalledTimes(1);
  }
});

it("saves the current guide again after a replacement worker clears the old copies", async () => {
  const origin = "https://example.test";
  const scriptURL = origin + "/kw-offline.js";
  const copies = new Set<string>();
  const worker = (state: string) => Object.assign(new EventTarget(), {
    scriptURL, state, postMessage: vi.fn((path: string) => copies.add(path)),
  });
  const active = worker("activated");
  const replacement = worker("installing");
  const serviceWorker = Object.assign(new EventTarget(), {
    register: vi.fn(async () => {}), controller: active,
    ready: Promise.resolve({ active, installing: replacement }),
  });
  vi.stubGlobal("navigator", { serviceWorker });
  vi.stubGlobal("location", new URL(origin + page.path));
  const { OfflineReading } = await import("../../components/OfflineReading");
  renderToStaticMarkup(<OfflineReading />);
  await Promise.resolve();
  expect(active.postMessage).toHaveBeenCalledWith(page.path);

  replacement.state = "activating";
  serviceWorker.controller = replacement;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  expect(replacement.postMessage).not.toHaveBeenCalled();
  copies.clear();
  replacement.state = "activated";
  replacement.dispatchEvent(new Event("statechange"));
  expect([...copies]).toEqual([page.path]);
  expect(replacement.postMessage).toHaveBeenCalledTimes(1);

  const pending = worker("activating");
  serviceWorker.controller = pending;
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  unmount();
  pending.state = "activated";
  pending.dispatchEvent(new Event("statechange"));
  expect(pending.postMessage).not.toHaveBeenCalled();
  serviceWorker.controller = worker("activated");
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  expect(serviceWorker.controller.postMessage).not.toHaveBeenCalled();
});
