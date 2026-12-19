import { Children, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { Circle } from "../app/circle/Circle";
import { readPlan, type CircleState } from "../lib/circle/plan";
import type { Sealed } from "../lib/sync/crypto";

// Retain the component's state and refs between renders in the Node test runner.
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState(initial: unknown) {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = initial;
    return [hooks.slots[i], (value: unknown) => { hooks.slots[i] = value; }];
  },
  useRef(current: unknown) { return hooks.slots[hooks.cursor++] ??= { current }; },
  useCallback: (callback: unknown) => callback,
  useEffect: vi.fn().mockImplementationOnce(effect => effect()),
}));
afterEach(() => { vi.unstubAllGlobals(); });

it("shows the one-use token and matching key even when focus returns during invite", async () => {
  const location = new URL("https://example.test/circle");
  const browser = Object.assign(new EventTarget(), { location, setInterval: vi.fn() });
  vi.stubGlobal("window", browser);
  vi.stubGlobal("FormData", class { getAll() { return ["callback"]; } });

  const token = "t".repeat(43);
  const pending = { status: "pending", id: "test-plan" } as const;
  const callAction = vi.fn<(request: unknown) => Promise<CircleState>>()
    .mockResolvedValueOnce({ status: "none" })
    .mockImplementationOnce(async () => {
      browser.dispatchEvent(new Event("focus"));
      return { ...pending, token };
    })
    .mockResolvedValue(pending);
  const render = () => {
    hooks.cursor = 0;
    return Circle({ payer: true, callAction });
  };
  render();
  await Promise.resolve();
  const form = Children.toArray(render().props.children).find(child => isValidElement(child) && child.type === "form");
  if (!isValidElement<{ onSubmit: (event: object) => Promise<void> }>(form)) throw Error("Missing invite form");
  await form.props.onSubmit({ preventDefault() {} });

  const html = renderToStaticMarkup(render());
  const links = [...html.matchAll(/value="https:\/\/example\.test\/circle#([^.]+)\.([^"]+)"/g)];
  expect(links).toHaveLength(1);
  expect(links[0][1]).toBe(token);
  const invite = callAction.mock.calls[1][0] as { sealed: Sealed };
  expect(invite).toMatchObject({ action: "invite" });
  expect(await readPlan(invite.sealed, links[0][2])).toEqual(["callback"]);
  const before = callAction.mock.calls.length;
  browser.dispatchEvent(new Event("focus"));
  expect(callAction).toHaveBeenCalledTimes(before + 1);
  expect(callAction).toHaveBeenLastCalledWith({ action: "state" });
});
