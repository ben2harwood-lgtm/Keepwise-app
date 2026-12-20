import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { SharePageButton } from "../../components/free-tools/SharePageButton";
import { ShareToFamily } from "../../components/free-tools/ShareToFamily";
import * as launch from "../../lib/launch";

vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => [initial === false ? true : initial, vi.fn()],
  useEffect: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function findAction(tree: React.ReactNode, label: string): React.ReactElement | undefined {
  for (const child of React.Children.toArray(tree)) {
    if (!React.isValidElement(child)) continue;
    if (child.props.children === label) return child;
    const action = findAction(child.props.children, label);
    if (action) return action;
  }
}

it.each([
  ["Share message", "/code-word", "share_code_word", "share"],
  ["Copy text", "/code-word", "share_code_word", "copy"],
  ["WhatsApp", "/code-word", "share_code_word", "link"],
  ["SMS", "/code-word", "share_code_word", "link"],
  ["Share this page link", "/sample", "share_sample", "share"],
  ["Share this page link", "/sample", "share_sample", "fallback"],
] as const)("counts one tap on %s at %s as %s (%s)", async (label, path, type, mode) => {
  const listed = launch.isLaunchPath;
  vi.spyOn(launch, "isLaunchPath").mockImplementation(p => p === "/api/events" || listed(p));
  vi.stubEnv("NEXT_PUBLIC_FUNNEL_COUNTS", "1");
  vi.stubGlobal("window", { location: new URL(`https://example.invalid${path}?private=query#word`) });
  const fetch = vi.fn(), share = vi.fn(), writeText = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("navigator", { share: mode === "fallback" ? undefined : share, clipboard: { writeText } });

  const tree = path === "/code-word" ? ShareToFamily() : SharePageButton({ path });
  const action = findAction(tree, label);
  expect(fetch).not.toHaveBeenCalled();
  await action!.props.onClick();
  expect(fetch.mock.calls).toEqual([["/api/events", expect.objectContaining({
    method: "POST", body: JSON.stringify({ type }), credentials: "omit", referrerPolicy: "no-referrer",
  })]]);
  if (mode === "share" || mode === "copy") {
    const send = mode === "share" ? share : writeText;
    expect(fetch.mock.invocationCallOrder[0]).toBeLessThan(send.mock.invocationCallOrder[0]);
  }
});
