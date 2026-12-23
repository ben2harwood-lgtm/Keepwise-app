import React, { type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addPerson, startMap, type HouseholdMap } from "../../lib/household/state";

// Call the real person card's handlers in the Node runner, keeping state between renders (as in add-person-press).
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  return {
    ...real,
    useState(initial: unknown) {
      const i = hooks.cursor++;
      if (!(i in hooks.slots)) hooks.slots[i] = typeof initial === "function" ? initial() : initial;
      return [hooks.slots[i], (value: unknown) => { hooks.slots[i] = typeof value === "function" ? value(hooks.slots[i]) : value; }];
    },
    useRef(initial: unknown) { const i = hooks.cursor++; return hooks.slots[i] ??= { current: initial }; },
    useEffect() { hooks.cursor++; },
    useContext(context: { _currentValue: unknown }) { return context._currentValue; },
  };
});

const day = "2026-12-11";
function nodes(node: ReactNode, into: ReactElement[] = []): ReactElement[] {
  React.Children.forEach(node, (child) => {
    if (!React.isValidElement<{ children?: ReactNode }>(child)) return;
    into.push(child);
    nodes(child.props.children, into);
  });
  return into;
}
const text = (node: ReactNode): string => typeof node === "string" || typeof node === "number" ? String(node)
  : Array.isArray(node) ? node.map(text).join("") : React.isValidElement<{ children?: ReactNode }>(node) ? text(node.props.children) : "";

describe("Remove from the map asks first once remove-confirm is open (flow review, 23 Dec)", () => {
  let map: HouseholdMap;
  const save = vi.fn((next: HouseholdMap | null) => { if (next) map = next; return true; });
  beforeEach(() => {
    hooks.slots = []; save.mockClear();
    vi.stubGlobal("document", { getElementById: () => null });
    vi.stubGlobal("window", { setTimeout: (f: () => void) => f() });
    map = addPerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "adult", day);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  async function card() {
    const { PersonCard } = await import("../../components/household/MapHome");
    const child = map.people.find((p) => p.role === "child")!;
    hooks.cursor = 0;
    return nodes(PersonCard({ map, person: child, open: 0, editing: true, onEdit: () => {}, save, today: day }));
  }
  const button = (all: ReactElement[], label: string) => all.find((n) => n.type === "button" && text(n.props.children) === label);

  it("removes with one press while the group is closed, as before", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    button(await card(), "Remove from the map")!.props.onClick();
    expect(map.people.map((p) => p.role)).toEqual(["you", "adult"]);
  });

  it("asks before removing, keeps the person on Keep it, and removes only on the second press", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,remove-confirm");
    button(await card(), "Remove from the map")!.props.onClick();
    expect(save).not.toHaveBeenCalled();
    let shown = await card();
    expect(shown.map((n) => text(n.props.children))).toContain("Remove Your child from the map? Their done steps and programme progress go too, and anyone who checks with them or gets back in through them goes back to Not answered yet.");
    button(shown, "Keep it")!.props.onClick();
    expect(save).not.toHaveBeenCalled();
    expect(button(await card(), "Keep it")).toBeUndefined();
    button(await card(), "Remove from the map")!.props.onClick();
    shown = await card();
    button(shown, "Remove from the map")!.props.onClick();
    expect(map.people.map((p) => p.role)).toEqual(["you", "adult"]);
  });

  it("closes the question on Escape and keeps the person", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,remove-confirm");
    button(await card(), "Remove from the map")!.props.onClick();
    const group = (await card()).find((n) => n.props.role === "group")!;
    const preventDefault = vi.fn();
    group.props.onKeyDown({ key: "Escape", preventDefault, stopPropagation: () => {} });
    expect(preventDefault).toHaveBeenCalled();
    const after = await card();
    expect(button(after, "Keep it")).toBeUndefined();
    expect(button(after, "Remove from the map")).toBeDefined();
    expect(save).not.toHaveBeenCalled();
  });
});
