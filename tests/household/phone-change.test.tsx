import React, { type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddChild, PhoneChange } from "../../components/household/PersonChanges";
import { startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";

// Call the real controls' handlers in the Node runner, keeping state between renders (as in add-person-press).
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
    useRef(initial: unknown) { return hooks.slots[hooks.cursor++] ??= { current: initial }; },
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
const text = (node: ReactNode): string => typeof node === "string" ? node
  : Array.isArray(node) ? node.map(text).join("") : React.isValidElement<{ children?: ReactNode }>(node) ? text(node.props.children) : "";

describe("Got a new phone? for someone different (flow review, 23 Dec)", () => {
  let map: HouseholdMap;
  const save = vi.fn((next: HouseholdMap) => { map = next; return true; });
  beforeEach(() => {
    hooks.slots = []; save.mockClear();
    map = updatePerson(startMap({ adults: ["partner"], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"] });
  });
  afterEach(() => vi.unstubAllEnvs());
  const render = (id: string) => { hooks.cursor = 0; return nodes(PhoneChange({ map, person: map.people.find((p) => p.id === id)!, today: day, save })); };
  const button = (all: ReactElement[], label: string) => all.find((n) => n.type === "button" && text(n.props.children) === label);
  const choose = (id: string) => {
    button(render(id), "Got a new phone?")!.props.onClick({ detail: 1 });
    render(id).find((n) => n.type === "input" && n.props.type === "radio" && !n.props.checked)!.props.onChange();
    return render(id);
  };

  it("on an adult, offers the map's own add buttons, not only a separate plan for a child", () => {
    const shown = choose("p2");
    expect(shown.some((n) => n.type === AddChild)).toBe(false);
    for (const label of ["Add a child", "Add an adult", "Add an older relative"]) expect(button(shown, label), label).toBeDefined();
    button(shown, "Add an adult")!.props.onClick({ detail: 1 });
    expect(map.people.map((p) => p.role)).toEqual(["you", "adult", "child", "adult"]);
    // Add a child opens the same child form as before.
    const again = choose("p2");
    button(again, "Add a child")!.props.onClick({ detail: 1 });
    expect(render("p2").some((n) => n.type === AddChild)).toBe(true);
  });

  it("hands Add an adult and Add an older relative to the map, which opens the new person, and ignores a double press", () => {
    const onAdd = vi.fn(() => true);
    const render2 = () => { hooks.cursor = 0; return nodes(PhoneChange({ map, person: map.people.find((p) => p.id === "p2")!, today: day, save, onAdd })); };
    button(render2(), "Got a new phone?")!.props.onClick({ detail: 1 });
    render2().find((n) => n.type === "input" && n.props.type === "radio" && !n.props.checked)!.props.onChange();
    const shown = render2();
    button(shown, "Add an older relative")!.props.onClick({ detail: 1 });
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ detail: 1 }), "older");
    expect(save).not.toHaveBeenCalled();
    // The second press of a double press, on the same spot: ignored, and the phone question doesn't open again.
    button(shown, "Add an older relative")!.props.onClick({ detail: 2 });
    button(render2(), "Got a new phone?")!.props.onClick({ detail: 2 });
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(render2().some((n) => n.type === "fieldset")).toBe(false);
  });

  it("on a child, still opens the separate plan for another child, as before", () => {
    const child = map.people.find((p) => p.role === "child")!.id;
    map = updatePerson(map, child, { devices: ["android-phone"] });
    expect(choose(child).some((n) => n.type === AddChild)).toBe(true);
  });
});
