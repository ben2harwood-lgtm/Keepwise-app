import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CarerBrief } from "../../components/household/CarerBrief";
import { CARER_SAFETY } from "../../components/household/CarerBrief";
import { GIVER } from "../../lib/household/carer";
import { startMap, updatePerson } from "../../lib/household/state";

// Who goes on tonight's carer brief (Astra B46 J13-B4/B5, B47 J14-B6): the printing adult chooses, on screen only.
// Replays the component's own handlers without mounting a browser, as tests/check-anything/screenshot.test.tsx does.
const hooks = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useEffect: () => {},
  useContext: (context: { _currentValue: unknown }) => context._currentValue,
  useRef: (current: unknown) => hooks.values[hooks.index++] ??= { current },
  useState(initial: unknown) {
    const i = hooks.index++;
    if (!(i in hooks.values)) hooks.values[i] = typeof initial === "function" ? (initial as () => unknown)() : initial;
    return [hooks.values[i], (next: unknown) => {
      hooks.values[i] = typeof next === "function" ? (next as (v: unknown) => unknown)(hooks.values[i]) : next;
    }];
  },
}));

const day = "2026-12-10";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const family = () => {
  const map = startMap({ adults: ["co-parent"], children: ["11-12", "13-14"], older: ["grandparent"] }, day);
  return updatePerson(map, "p3", { devices: ["iphone"], charge: "kitchen" });
};
function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}
function show() {
  hooks.index = 0;
  const tree = CarerBrief({ map: family(), today: day, onClose: () => {} })!;
  const nodes = elements(tree);
  const printed = text(renderToStaticMarkup(tree)).split("Carer brief ·")[1];
  const box = (label: string) => {
    const holder = nodes.find((n) => n.type === "label" && elements(n.props.children).length && text(renderToStaticMarkup(n)).trim() === label)!;
    return elements(holder.props.children).find((n) => (n.props as { type?: string }).type === "checkbox")!.props as { checked: boolean; onChange: () => void };
  };
  return { printed, box };
}

beforeEach(() => { hooks.values = []; vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-carer,carer-safety"); });
afterEach(() => { vi.unstubAllEnvs(); });

it("prints only the printing adult and no child until the adult ticks more", () => {
  const first = show();
  expect(first.box(GIVER).checked).toBe(true);
  expect(first.box("Co-parent").checked).toBe(false);
  expect(first.box("Child 1").checked).toBe(false);
  expect(first.printed).toContain(`Who to ask ${GIVER} Write their name and number here If a child tells you`);
  expect(first.printed).not.toMatch(/Co-parent|Grandparent|Child 1|Child 2|iPhone|kitchen/);
  // No child ticked: a neutral heading, never one saying children are in the carer's care (Astra R40 J01-15).
  expect(first.printed).toContain("Tonight's carer brief");
  expect(first.printed).not.toMatch(/While you're looking after/);

  first.box("Child 1").onChange();
  first.box("Grandparent").onChange();
  const next = show();
  expect(next.printed).toContain("Our child Child 1 · Age 11 to 12 Devices: iPhone Phone stays overnight in the kitchen.");
  // One child ticked of two on the map: the heading follows the ticks (Astra R40 J01-15).
  expect(next.printed).toContain("While you're looking after our child");
  expect(next.printed).not.toContain("While you're looking after the children");
  expect(next.printed).not.toMatch(/charges overnight/);
  expect(next.printed).not.toContain("Child 2");
  expect(next.printed).toContain(`${GIVER} Write their name and number here Grandparent Write their name and number here`);
  expect(next.printed).not.toContain("Co-parent");
});

it("leaves two blank rows when no adult is ticked", () => {
  show().box(GIVER).onChange();
  const none = show();
  expect(none.printed).toContain("Who to ask Call first Write their name and number here Backup adult, if available Write their name and number here");
  expect(none.printed).not.toContain(GIVER);
});

it("says a ticked child has no devices listed when the map has none", () => {
  show().box("Child 2").onChange();
  const two = show();
  expect(two.printed).toContain("Our child Child 2 · Age 13 to 14 " + CARER_SAFETY.noDevices);
});
