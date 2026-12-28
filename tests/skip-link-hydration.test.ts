import { afterEach, expect, it, vi } from "vitest";
import { skipTarget, watchMainTarget } from "../components/SkipLink";

// Dev only: on pages that hydrate late (held by BrowserBoundary, such as /plan, /sign-in, /account and the library),
// the skip link gave <main> its id and tabindex while React still held the server's <main>, so React warned that the
// server HTML didn't match. The <main> React hasn't reached yet is left alone and marked as soon as React has it.
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function element(reactOwned: boolean) {
  const attrs = new Map<string, string>();
  const node: Record<string, unknown> = { id: "", hasAttribute: (k: string) => attrs.has(k), setAttribute: (k: string, v: string) => attrs.set(k, v), attrs };
  if (reactOwned) node["__reactFiber$test"] = {};
  return node as { id: string; attrs: Map<string, string> } & Record<string, unknown>;
}

it("waits for React to hydrate a held <main> before giving it the skip link's target", () => {
  vi.useFakeTimers();
  const main = element(false);
  vi.stubGlobal("document", { body: element(true), getElementById: () => null, querySelector: () => main });
  vi.stubGlobal("MutationObserver", class { observe() {} disconnect() {} });
  const seen: (string | null)[] = [];
  const stop = watchMainTarget((id) => seen.push(id));
  expect(main.id).toBe("");
  expect(main.attrs.has("tabindex")).toBe(false);
  vi.advanceTimersByTime(1000);
  expect(main.id).toBe("");
  main["__reactFiber$test"] = {}; // React hydrates the page.
  vi.advanceTimersByTime(1000);
  expect(main.id).toBe("main-content");
  expect(main.attrs.get("tabindex")).toBe("-1");
  expect(seen.at(-1)).toBe("main-content");
  stop();
});

it("stops waiting when the skip link goes", () => {
  vi.useFakeTimers();
  const main = element(false);
  vi.stubGlobal("document", { body: element(true), getElementById: () => null, querySelector: () => main });
  vi.stubGlobal("MutationObserver", class { observe() {} disconnect() {} });
  watchMainTarget(() => {})();
  main["__reactFiber$test"] = {};
  vi.advanceTimersByTime(5000);
  expect(main.id).toBe("");
});

// Review of 469140756: a page that hydrates slowly is still marked once React has it, and only one look waits at a time.
it("keeps looking until React hydrates a slow page", () => {
  vi.useFakeTimers();
  const main = element(false);
  vi.stubGlobal("document", { body: element(true), getElementById: () => null, querySelector: () => main });
  vi.stubGlobal("MutationObserver", class { observe() {} disconnect() {} });
  const seen: (string | null)[] = [];
  const stop = watchMainTarget((id) => seen.push(id));
  vi.advanceTimersByTime(60_000);
  expect(main.id).toBe("");
  expect(vi.getTimerCount()).toBe(1);
  main["__reactFiber$test"] = {};
  vi.advanceTimersByTime(1000);
  expect(main.id).toBe("main-content");
  expect(seen.at(-1)).toBe("main-content");
  expect(vi.getTimerCount()).toBe(0);
  stop();
});

it("pressed before React hydrates <main>, the skip still lands there: it can take focus, and its id waits for React", () => {
  const main = element(false);
  vi.stubGlobal("document", { body: element(true), getElementById: () => null, querySelector: () => main });
  expect(skipTarget()).toBe(main);
  expect(main.attrs.get("tabindex")).toBe("-1");
  expect(main.id).toBe("");
  main["__reactFiber$test"] = {};
  expect(skipTarget()).toBe(main);
  expect(main.id).toBe("main-content");
  expect(main.attrs.get("tabindex")).toBe("-1");
});
