import React, { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BeforeYouBuy, { BeforeYouBuyView } from "../components/BeforeYouBuy";
import {
  compareSyntheticOptions, fixtureAsOf, sampleRequirements, syntheticOptions,
  type Requirements, type SyntheticOption,
} from "../lib/catalogue/chooser";

const alternative = {
  upfront: "medium", recurring: "yes", communication: "off", ecosystem: "android", control: "spending",
} as const;
const first = syntheticOptions[0];
const evidence = first.evidence!;
const assess = (changes: Partial<typeof evidence>, asOf = fixtureAsOf) =>
  compareSyntheticOptions([{ ...first, evidence: { ...evidence, ...changes } }], sampleRequirements, asOf)[0];

describe("synthetic chooser rules", () => {
  it.each([
    ["phone", "contact"], ["watch", "contact"], ["console", "play"], ["app", "play"],
  ] as const)("explains contrasting %s choices in the same neutral order", (category, purpose) => {
    const requirements = { ...sampleRequirements, category, purpose };
    const options = [...syntheticOptions].reverse();
    const firstPass = compareSyntheticOptions(options, requirements, fixtureAsOf);
    const secondPass = compareSyntheticOptions(options, { ...requirements, ...alternative }, fixtureAsOf);
    expect(firstPass.map(({ option, status }) => [option.id, status])).toEqual([
      [`${category}-A`, "match"], [`${category}-B`, "non-match"],
    ]);
    expect(secondPass.map(({ option, status }) => [option.id, status])).toEqual([
      [`${category}-A`, "non-match"], [`${category}-B`, "match"],
    ]);
    for (const match of [firstPass[0], secondPass[1]]) {
      expect(match.observedOn).toBe("2026-11-07");
      expect(match.findings).toHaveLength(6);
      expect(match.findings.every(({ status, detail }) => status === "met" && detail)).toBe(true);
    }
  });

  it.each([
    [{ upfront: "medium" }, "Total required upfront cost"],
    [{ recurring: "required" }, "Required recurring cost"],
    [{ communication: "off" }, "Communication"],
    [{ ecosystem: "android" }, "Adult device ecosystem"],
    [{ control: "spending" }, "Control"],
    [{ prerequisite: "unmet" }, "Setup prerequisites"],
  ] as const)("blocks a match when one evidenced requirement fails", (changes, label) => {
    const result = assess(changes);
    expect(result.status).toBe("non-match");
    expect(result.findings.filter(({ status }) => status === "unmet")).toEqual([
      expect.objectContaining({ label }),
    ]);
  });

  it.each([
    { upfront: "unknown" }, { recurring: "unknown" }, { communication: "unknown" },
    { control: "conflicting" }, { ecosystem: "unsupported" }, { prerequisite: "unknown" },
  ] as const)("keeps %j comparison-only", (changes) => {
    const result = assess(changes);
    expect(result.status).toBe("unconfirmed");
    expect(result.findings).toContainEqual(expect.objectContaining({ status: "unconfirmed" }));
  });

  it("requires known recurrence even when recurring cost is acceptable", () => {
    const option: SyntheticOption = { ...first, evidence: { ...evidence, recurring: "unknown" } };
    expect(compareSyntheticOptions([option], { ...sampleRequirements, recurring: "yes" }, fixtureAsOf)[0].status)
      .toBe("unconfirmed");
  });

  it.each(["category", "purpose", "variant", "os", "account", "region"] as const)(
    "does not borrow facts across a different %s scope", (key) => {
      const result = assess({ scope: { ...evidence.scope, [key]: "different" } });
      expect(result.status).toBe("unconfirmed");
      expect(result.findings[0].detail).toContain("different configuration");
    },
  );

  it("does not coerce an array into an upfront budget band", () => {
    const result = assess({ upfront: ["low"] as unknown as typeof evidence.upfront });
    expect(result.status).toBe("unconfirmed");
    expect(result.findings).toContainEqual(expect.objectContaining({
      label: "Total required upfront cost", status: "unconfirmed",
    }));
  });

  it.each([null, undefined])("fails closed when the evidence scope is %s", (scope) => {
    expect(assess({ scope: scope as unknown as typeof evidence.scope }).status).toBe("unconfirmed");
  });

  it("excludes a row without an option scope from the category and purpose comparison", () => {
    const option = { ...first, scope: undefined } as unknown as SyntheticOption;
    expect(compareSyntheticOptions([option], sampleRequirements, fixtureAsOf)).toEqual([]);
  });

  it.each([
    ["os", 12], ["variant", "  "], ["account", ""], ["region", ["Fixture region"]],
  ])("rejects an invalid %s even when both scopes share its value", (key, value) => {
    const scope = { ...first.scope, [key]: value };
    const option = { ...first, scope, evidence: { ...evidence, scope } };
    expect(compareSyntheticOptions([option], sampleRequirements, fixtureAsOf)[0].status).toBe("unconfirmed");
  });

  it.each([["2026-11-07"], Symbol("invalid date")].map((value) => ({ value })))(
    "rejects a non-string observation date without coercion", ({ value }) => {
      expect(assess({ observedOn: value as unknown as string }).status).toBe("unconfirmed");
    },
  );

  it("requires present, current evidence and observes the explicit validity window", () => {
    const missing = compareSyntheticOptions([{ ...first, evidence: null }], sampleRequirements, fixtureAsOf);
    expect(missing[0].status).toBe("unconfirmed");
    expect(assess({}, evidence.validThrough).status).toBe("match");
    for (const date of ["2026-11-06", "2026-12-01", "2026-11-31"]) {
      expect(assess({}, date).status).toBe("unconfirmed");
      expect(assess({}, date).findings[0].detail).toContain("outside its validity window");
    }
  });
});

function controls(node: ReactNode): React.ReactElement<{
  value: string;
  onChange: (event: { currentTarget: { value: string } }) => void;
}>[] {
  return Children.toArray(node).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    return child.type === "select" ? [child as ReturnType<typeof controls>[number]] : controls(child.props.children);
  });
}

it("composes the local chooser, wires bounded controls and renders no-match reasons", () => {
  const initial = renderToStaticMarkup(<BeforeYouBuy />);
  expect(initial).toContain("Confirmed fixture match");
  expect(initial).toContain('dateTime="2026-11-07"');
  expect(initial.match(/\(internal test data\)/g)).toHaveLength(2);
  expect(initial).not.toMatch(/<a\b|<form\b/);
  let requirements: Requirements = { ...sampleRequirements };
  const view = () => BeforeYouBuyView({ requirements, onChange: (next) => { requirements = next; } });
  expect(controls(view())).toHaveLength(7);
  for (const [index, value] of ["watch", "play", "medium", "yes", "off", "android", "spending"].entries()) {
    controls(view())[index].props.onChange({ currentTarget: { value } });
  }
  controls(view())[0].props.onChange({ currentTarget: { value: "unlisted" } });
  expect(requirements).toEqual({ category: "watch", purpose: "play", ...alternative });
  const gap = renderToStaticMarkup(view());
  expect(gap).toContain("No confirmed match under these requirements.");
  expect(gap).toContain("No fixture covers this category and purpose.");
  expect(gap).not.toContain("<article");
  controls(view())[1].props.onChange({ currentTarget: { value: "contact" } });
  expect(renderToStaticMarkup(view())).toContain("Smartwatch Edition B");
  controls(view())[3].props.onChange({ currentTarget: { value: "no" } });
  const noMatch = renderToStaticMarkup(view());
  expect(noMatch).toContain("No confirmed match under these requirements.");
  expect(noMatch).toContain("Required recurring cost (unmet). Recurring cost required.");
  expect(noMatch).toContain("Confirmed non-match");
});
