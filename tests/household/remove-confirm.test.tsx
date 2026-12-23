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
    const focus = focusable(ask);
    ask.props.onClick();
    const shown = await card(onEdit);
    const key = escape();
    shown.find((n) => n.props.role === "group")!.props.onKeyDown(key);
    // It stops there, so nothing around the question (the editor's own Escape) sees it.
    expect(key.stopPropagation).toHaveBeenCalled();
    const after = await card(onEdit);
    expect(onEdit).not.toHaveBeenCalled();
    expect(button(after, "Done editing")).toBeDefined();
    expect(button(after, "Keep it")).toBeUndefined();
    // The same Remove from the map button that opened the question.
    expect((button(after, "Remove from the map") as unknown as { ref: unknown }).ref).toBe((ask as unknown as { ref: unknown }).ref);
    expect(focus).toHaveBeenCalled();
  });

  it("Escape in the editor, with no question open, closes the editor and puts focus back on the person's Edit button", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,remove-confirm");
    const shown = await card();
    const handlers = shown.filter((n) => n.props.onKeyDown && n.props.role !== "group");
    expect(handlers.length).toBeGreaterThan(0);
    for (const part of handlers) {
      const onEdit = vi.fn();
      const open = await card(onEdit);
      const edit = button(open, "Done editing")!;
      const focus = focusable(edit);
      const key = escape();
      open.filter((n) => n.props.onKeyDown && n.props.role !== "group")[handlers.indexOf(part)].props.onKeyDown(key);
      expect(onEdit).toHaveBeenCalledTimes(1);
      expect(key.preventDefault).toHaveBeenCalled();
      expect(focus).toHaveBeenCalled();
      // The same button, once the editor has closed: "Edit <name>".
      const closed = await card(onEdit, false);
      expect(closed.find((n) => (n as unknown as { ref: unknown }).ref === (edit as unknown as { ref: unknown }).ref)?.props.children).toBe("Edit Your child");
    }
    // Another key does nothing.
    const onEdit = vi.fn();
    (await card(onEdit)).filter((n) => n.props.onKeyDown && n.props.role !== "group")[0].props.onKeyDown({ key: "Enter", preventDefault() {}, stopPropagation() {} });
    expect(onEdit).not.toHaveBeenCalled();
  });
});
