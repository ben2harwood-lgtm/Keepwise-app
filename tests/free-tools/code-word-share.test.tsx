import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const path = "/code-word/join";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([undefined, "0", "true", "1"])("gates sharing and the exact join route together (%s)", async flag => {
  vi.stubEnv("NEXT_PUBLIC_CODE_WORD_SHARE", flag);
  const enabled = flag === "1";
  const { serve: middleware } = await import("../../middleware");
  const { default: Builder } = await import("../../app/code-word/page");
  const { LAUNCH_PATHS, EXACT_ONLY } = await import("../../lib/launch");
  const { sitemapPaths } = await import("../../app/sitemap");
  const status = (url: string) => middleware(new NextRequest("https://example.invalid" + url)).status;

  for (const release of ["r0", "r1"]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    expect(status(path)).toBe(enabled ? 200 : 404);
    expect(status(path + "/extra")).toBe(404);
    expect(status("/code-word/other")).toBe(404);
    const html = renderToStaticMarkup(<Builder />);
    expect(html.includes("Send to your family")).toBe(enabled);
    if (!enabled) expect(html).not.toContain(path);
  }
  expect(LAUNCH_PATHS.some(p => p === path)).toBe(enabled);
  expect(EXACT_ONLY).toContain(path);
  expect(sitemapPaths()).not.toContain(path);
  const { default: Join, metadata } = await import("../../app/code-word/join/page");
  expect(metadata.robots).toEqual({ index: false, follow: false });
  if (!enabled) {
    vi.stubEnv("LAUNCH_ALL", "1");
    expect(() => renderToStaticMarkup(<Join />)).toThrow(/404/);
  }
});

it("includes the rule, printable card and family steps in the HTML without JavaScript", async () => {
  vi.stubEnv("NEXT_PUBLIC_CODE_WORD_SHARE", "1");
  const { default: Join } = await import("../../app/code-word/join/page");
  const { CALLBACK_RULE } = await import("../../components/free-tools/CodeWordBuilder");
  const html = renderToStaticMarkup(<Join />);
  expect(html).toContain(CALLBACK_RULE);
  expect(html).toMatch(/make your own word with your family/i);
  expect(html).toMatch(/print.*browser/i);
  expect(html).toContain('href="/code-word"');
  expect(html).not.toMatch(/<form|<input/);
});

it("offers a fixed invitation and an unsaved checklist after the cards", async () => {
  vi.stubEnv("NEXT_PUBLIC_CODE_WORD_SHARE", "1");
  const { default: Builder } = await import("../../app/code-word/page");
  const html = renderToStaticMarkup(<Builder />);
  expect(html).toMatch(/Print both cards.*Send to your family.*Who still needs one\?/s);
  for (const role of ["Parent", "Grandparent", "Partner", "Older child"]) expect(html).toContain(role);
  expect(html.match(/type="checkbox"/g)).toHaveLength(4);
  const src = readFileSync("components/free-tools/ShareToFamily.tsx", "utf8");
  expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon|XMLHttpRequest|track\(|Analytics/);
});

vi.mock("react", async original => {
  const actual = await original<typeof import("react")>();
  return { ...actual, useState: vi.fn(actual.useState), useEffect: vi.fn() };
});

it("shares only the fixed invitation, even with every card field filled and a private URL", async () => {
  vi.stubEnv("NEXT_PUBLIC_CODE_WORD_SHARE", "1");
  const { useState } = await import("react");
  const { CodeWordBuilder } = await import("../../components/free-tools/CodeWordBuilder");
  const { ShareToFamily } = await import("../../components/free-tools/ShareToFamily");
  const contacts = Array.from({ length: 4 }, (_, i) => ({ name: "PRIVATE" + i, number: "0700000000" + i }));
  // The last two: which card to print, and whether printing waited for a contact check (Astra R41).
  for (const value of ["amber zebra", "PRIVATE TITLE", contacts, "PRIVATE BACKUP", null, false]) {
    vi.mocked(useState).mockReturnValueOnce([value, vi.fn()]);
  }
  const block = React.Children.toArray(CodeWordBuilder().props.children)
    .find(child => React.isValidElement(child) && child.type === ShareToFamily) as React.ReactElement;
  expect(block.props).toEqual({});

  const share = vi.fn(), writeText = vi.fn();
  vi.stubGlobal("window", { location: new URL("https://example.invalid/code-word?private=query#fragment") });
  vi.stubGlobal("navigator", { share, clipboard: { writeText } });
  const expected = "Can we agree a family code word face to face? Keep the word out of messages. Here’s our callback rule and a card to print: https://example.invalid/code-word/join";
  vi.mocked(useState).mockReturnValueOnce([true, vi.fn()]).mockReturnValueOnce(["", vi.fn()]);
  const tree = ShareToFamily();
  const html = renderToStaticMarkup(tree);
  expect(html).toContain("https://wa.me/?text=" + encodeURIComponent(expected));
  expect(html).toContain("sms:?body=" + encodeURIComponent(expected));
  expect(share).not.toHaveBeenCalled();
  expect(writeText).not.toHaveBeenCalled();
  async function clickButtons(node: React.ReactNode) {
    for (const child of React.Children.toArray(node)) {
      if (!React.isValidElement(child)) continue;
      if (child.type === "button") await child.props.onClick();
      else await clickButtons(child.props.children);
    }
  }
  await clickButtons(tree);
  expect(share.mock.calls).toEqual([[{ text: expected }]]);
  expect(writeText.mock.calls).toEqual([[expected]]);
});

it("lets the non-release all-routes gate inspect the page without publishing or linking it", async () => {
  vi.stubEnv("NEXT_PUBLIC_CODE_WORD_SHARE", undefined);
  vi.stubEnv("KEEPWISE_RELEASE", "");
  vi.stubEnv("LAUNCH_ALL", "1");
  const { default: Join } = await import("../../app/code-word/join/page");
  const { default: Builder } = await import("../../app/code-word/page");
  const { isLaunchPath } = await import("../../lib/launch");
  expect(isLaunchPath(path)).toBe(false);
  expect(renderToStaticMarkup(<Builder />)).not.toContain("Send to your family");
  expect(renderToStaticMarkup(<Join />)).toContain("Your family callback card");
});
