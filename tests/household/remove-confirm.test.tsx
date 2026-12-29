import React, { type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addPerson, startMap, type HouseholdMap } from "../../lib/household/state";

// Call the real person card's handlers in the Node runner, keeping state between renders (as in add-person-press).
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, effects: [] as (() => void)[] }));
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
    // Kept for the tests that run them after a render, as React does once the new elements are in the page.
    useEffect(effect: () => void) { hooks.cursor++; hooks.effects.push(effect); },
    useContext(context: { _currentValue: unknown }) { return context._currentValue; },
  };
});

// The page flags, so a test can say this browser shares the plan.
const flags = vi.hoisted(() => ({ current: { syncOn: false, shared: false, corrections: false } as Record<string, boolean> }));
vi.mock("../../components/household/viewer", async (original) => ({
  ...await original<typeof import("../../components/household/viewer")>(), usePageFlags: () => flags.current,
}));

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
    hooks.slots = []; hooks.effects = []; save.mockClear();
    vi.stubGlobal("document", { getElementById: () => null });
    vi.stubGlobal("window", { setTimeout: (f: () => void) => f() });
    map = addPerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "adult", day);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  async function card(onEdit: () => void = () => {}, editing = true) {
    const { PersonCard } = await import("../../components/household/MapHome");
    const child = map.people.find((p) => p.role === "child")!;
    hooks.cursor = 0;
    return nodes(PersonCard({ map, person: child, open: 0, editing, onEdit, save, today: day }));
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
    expect(shown.map((n) => text(n.props.children))).toContain("Remove Your child from the map? Their completed steps and programme progress will be deleted. Any ‘Checks with’ or ‘Who can get them back in’ answers naming them will reset to ‘Not answered yet’.");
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

  // Ben's Mac (23 Dec): Escape on the question closed the whole editor and focus fell to the top of the page.
  const escape = () => ({ key: "Escape", preventDefault: vi.fn(), stopPropagation: vi.fn() });
  const focusable = (node: ReactElement) => {
    const focus = vi.fn();
    (node as unknown as { ref: { current: unknown } }).ref.current = { focus };
    return focus;
  };

  it("Escape on the question closes only the question: the editor stays open and focus goes back to Remove from the map", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,remove-confirm");
    const onEdit = vi.fn();
    const ask = button(await card(onEdit), "Remove from the map")!;
    const ref = (ask as unknown as { ref: { current: unknown } }).ref;
    const focus = vi.fn();
    ask.props.onClick();
    // Ben's Mac (23 Dec): the question replaces the button, so React has already cleared its ref when Escape comes.
    ref.current = null;
    const shown = await card(onEdit);
    const key = escape();
    shown.find((n) => n.props.role === "group")!.props.onKeyDown(key);
    expect(key.preventDefault).toHaveBeenCalled();
    expect(key.stopPropagation).toHaveBeenCalled();
    // The timer may run before React has put the button back (window.setTimeout runs at once here): focus must still
    // reach the button once it is in the page again, not fall to the page body.
    hooks.effects = [];
    const after = await card(onEdit);
    const again = button(after, "Remove from the map")!;
    // The same Remove from the map button that opened the question, now back in the page.
    expect((again as unknown as { ref: unknown }).ref).toBe(ref);
    ref.current = { focus };
    for (const effect of hooks.effects) effect();
    expect(focus).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
    expect(button(after, "Done editing")).toBeDefined();
    expect(button(after, "Keep it")).toBeUndefined();
    expect(save).not.toHaveBeenCalled();
    // A later render doesn't move focus again.
    hooks.effects = [];
    await card(onEdit);
    for (const effect of hooks.effects) effect();
    expect(focus).toHaveBeenCalledTimes(1);
  });
});

describe("Remove from the map while sharing says it isn't removing access (Astra roll-93 Q03 J01-5)", () => {
  let map: HouseholdMap;
  const save = vi.fn((next: HouseholdMap | null) => { if (next) map = next; return true; });
  beforeEach(() => {
    hooks.slots = []; hooks.effects = []; save.mockClear();
    vi.stubGlobal("document", { getElementById: () => null });
    vi.stubGlobal("window", { setTimeout: (f: () => void) => f() });
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,remove-confirm");
    map = addPerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "adult", day);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); flags.current = { syncOn: false, shared: false, corrections: false }; });
  const line = "This only changes the map. It doesn’t take away anyone’s access to the shared plan. To do that, remove their browsers on the Sharing page. The other adults may see this change on the map.";
  async function asked() {
    const { PersonCard } = await import("../../components/household/MapHome");
    const child = map.people.find((p) => p.role === "child")!;
    const render = () => { hooks.cursor = 0; return nodes(PersonCard({ map, person: child, open: 0, editing: true, onEdit: () => {}, save, today: day })); };
    render().find((n) => n.type === "button" && text(n.props.children) === "Remove from the map")!.props.onClick();
    return render().map((n) => text(n.props.children));
  }
  it.each(["shared", "pausedHere", "unknownHere", "clearedHere"])("says so when %s", async (flag) => {
    flags.current = { syncOn: true, shared: false, corrections: false, [flag]: true };
    expect((await asked()).some((t) => t.startsWith(line))).toBe(true);
  });
  it("says nothing of the kind on a plan kept only here", async () => {
    expect((await asked()).some((t) => t.includes(line))).toBe(false);
  });
  // Astra roll-109 Q01 J01-14: the warning can't be skipped where the plan is shared, even with the general question off.
  it.each(["shared", "pausedHere", "unknownHere", "clearedHere"])("asks first when %s, even with remove-confirm closed", async (flag) => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    flags.current = { syncOn: true, shared: false, corrections: false, [flag]: true };
    const shown = await asked();
    expect(save).not.toHaveBeenCalled();
    expect(shown.some((t) => t.startsWith(line))).toBe(true);
  });
});
