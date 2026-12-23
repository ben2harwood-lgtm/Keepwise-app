import React, { type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MapHome } from "../../components/household/MapHome";
import { AddChild } from "../../components/household/PersonChanges";
import { addPerson, startMap, type HouseholdMap } from "../../lib/household/state";
import { DESIGN_CHANGES } from "../../lib/household/design-changes";

// Call the real map's handlers in the Node runner, keeping state and refs between renders (as in member-household).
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
    useRef(initial: unknown) {
      const i = hooks.cursor++;
      return hooks.slots[i] ??= { current: initial };
    },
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

describe("adding a person with a quick double press (testers, 23 Dec)", () => {
  let map: HouseholdMap;
  const save = vi.fn((next: HouseholdMap | null) => { if (next) map = next; return true; });
  const page = () => { hooks.cursor = 0; return nodes(MapHome({ map, today: day, justMade: false, save, clear: () => {} })); };
  const button = (all: ReactElement[], label: string) => all.find((n) => n.type === "button" && n.props.children === label)!;
  beforeEach(() => {
    hooks.slots = [];
    save.mockClear();
    map = startMap({ adults: [], children: ["11-12"], older: [] }, day);
    vi.useFakeTimers({ now: new Date("2026-12-11T18:00:00Z") });
  });
  afterEach(() => { vi.useRealTimers(); });

  it("adds one child when Add this child is pressed twice: the second press lands on the add buttons that moved under it", () => {
    button(page(), "Add a child").props.onClick({ detail: 1 });
    const form = page().find((n) => n.type === AddChild)!;
    // The child form's own add: it saves the child, then closes.
    form.props.save(addPerson(map, "child", day, "11-12"));
    form.props.close();
    expect(map.people.map((p) => p.role)).toEqual(["you", "child", "child"]);
    vi.advanceTimersByTime(150);
    const after = page();
    // Mouse: the browser counts it as the second click of a double click. Touch: a separate tap moments later.
    button(after, "Add an older relative").props.onClick({ detail: 2 });
    button(after, "Add an adult").props.onClick({ detail: 1 });
    expect(map.people.map((p) => p.role)).toEqual(["you", "child", "child"]);
  });

  it("adds one adult for a double press on Add an adult, and still adds the next person a moment later", () => {
    button(page(), "Add an adult").props.onClick({ detail: 1 });
    expect(map.people.map((p) => p.role)).toEqual(["you", "child", "adult"]);
    button(page(), "Add an adult").props.onClick({ detail: 2 });
    expect(map.people).toHaveLength(3);
    vi.advanceTimersByTime(1500);
    button(page(), "Add an older relative").props.onClick({ detail: 1 });
    expect(map.people.map((p) => p.role)).toEqual(["you", "child", "adult", "older"]);
  });

  it("opens the person added from Got a new phone? for editing, and adds one for a quick double press", async () => {
    map = addPerson(map, "adult", day);
    const { PersonCard } = await import("../../components/household/MapHome");
    const card = (id: string) => page().find((n) => n.type === PersonCard && n.props.person.id === id)!;
    expect(card("p3").props.onAdd({ detail: 1 }, "adult")).toBe(true);
    expect(map.people.map((p) => p.role)).toEqual(["you", "child", "adult", "adult"]);
    const added = map.people.at(-1)!.id;
    expect(card(added).props.editing).toBe(true);
    // A second press moments later (touch) or as a double click: no second person.
    vi.advanceTimersByTime(150);
    expect(card("p3").props.onAdd({ detail: 1 }, "adult")).toBe(false);
    expect(card("p3").props.onAdd({ detail: 2 }, "older")).toBe(false);
    expect(map.people).toHaveLength(4);
  });

  it("leaves AI tools out of the add form while addChildAiTools is off, as approved", () => {
    expect(DESIGN_CHANGES.addChildAiTools).toBe(false);
    const form = () => { hooks.cursor = 0; return nodes(AddChild({ map, today: day, save, close: () => {} })); };
    expect(form().find((n) => n.props.label === "AI tools")).toBeUndefined();
    form().find((n) => n.type === "select")!.props.onChange({ target: { value: "11-12" } });
    button(form(), "Add this child").props.onClick();
    expect(map.people.at(-1)).toMatchObject({ role: "child", ageBand: "11-12", ai: [] });
  });

  it("asks for the new child's AI tools in the add form once addChildAiTools is on, with the editor's own control", () => {
    hooks.cursor = 0;
    const close = vi.fn();
    const design = { ...DESIGN_CHANGES, addChildAiTools: true };
    const form = () => { hooks.cursor = 0; return nodes(AddChild({ map, today: day, save, close, design })); };
    const group = (all: ReactElement[], label: string) => all.find((n) => n.props.label === label)!;
    expect(group(form(), "AI tools")).toBeDefined();
    group(form(), "AI tools").props.onToggle("chatgpt");
    form().find((n) => n.type === "select")!.props.onChange({ target: { value: "11-12" } });
    button(form(), "Add this child").props.onClick();
    expect(close).toHaveBeenCalled();
    expect(map.people.at(-1)).toMatchObject({ role: "child", ageBand: "11-12", ai: ["chatgpt"] });
  });
});
