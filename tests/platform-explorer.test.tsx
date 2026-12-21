import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getPlatformCatalogue } from "../lib/catalogue";
import {
  PlatformExplorer, PlatformExplorerView, emptyExplorerFilters, filterPlatformGuides, type ExplorerFilters,
} from "../components/PlatformExplorer";

const catalogue = getPlatformCatalogue();
const filter = (changes: Partial<ExplorerFilters>) => filterPlatformGuides(catalogue, { ...emptyExplorerFilters, ...changes });
const slugs = (changes: Partial<ExplorerFilters>) => filter(changes).map((entry) => entry.slug).sort();
const markup = (changes: Partial<ExplorerFilters> = {}) => renderToStaticMarkup(
  <PlatformExplorerView catalogue={catalogue} filters={{ ...emptyExplorerFilters, ...changes }} onChange={() => {}} />,
);
function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}

describe("local editorial catalogue filtering", () => {
  it("starts with exactly 50 guides and does not mutate their metadata", () => {
    const before = JSON.stringify(catalogue);
    expect(filter({})).toHaveLength(50);
    expect(renderToStaticMarkup(<PlatformExplorer catalogue={catalogue} indexPage />)).toContain("50 of 50 guides match.");
    filter({ age: "5-10", purpose: "content", control: "spending" });
    expect(JSON.stringify(catalogue)).toBe(before);
  });

  it("keeps the hub to one catalogue link and reserves interactive search for the index", () => {
    const html = renderToStaticMarkup(<PlatformExplorer catalogue={catalogue} />);
    expect(html).toBe('<p><a href="/library/platforms">Browse and search all 50 app guides</a></p>');
    const index = renderToStaticMarkup(<PlatformExplorer catalogue={catalogue} indexPage />);
    expect(index).toContain('role="search"');
    expect(index).toContain("50 of 50 guides match.");
    expect((index.match(/<article\b/g) ?? [])).toHaveLength(50);
  });

  it("searches prepared and existing guides together without inventing age coverage", () => {
    expect(slugs({ query: "Xbox" })).toEqual(["game-consoles", "xbox"]);
    expect(slugs({ query: "Xbox", age: "5-10" })).toEqual(["game-consoles"]);
    expect(slugs({ query: "google-classroom" })).toEqual(["google-classroom"]);
    const html = markup({ query: "google-classroom" });
    expect(html).toContain("1 of 50 guides match.");
    expect(html).toContain('href="/library/platforms/google-classroom"');
    expect(html).toContain("Guide-age coverage: Unknown");
    expect(html).toContain("Source last-updated: Unknown");
    expect(html).toContain('<time dateTime="2026-11-12">2026-11-12</time>');
    expect(html).toContain("Provider help");
    expect(html).toContain("Pointer to the maker’s help");
    expect(html).toContain("Source consulted");
    expect(html).not.toMatch(/Full guide|Device-tested/);
    expect(html).toContain("No review date or test date is recorded");
  });

  it("intersects query, guide-age, purpose and control-topic coverage", () => {
    expect(slugs({ age: "5-10", purpose: "content", control: "spending" })).toEqual(["fortnite", "roblox"]);
    expect(slugs({ query: "  ROBLOX  ", age: "5-10", purpose: "content", control: "spending" })).toEqual(["roblox"]);
    expect(slugs({ query: "roblox", age: "17-18", purpose: "content", control: "spending" })).toEqual([]);
    expect(slugs({ query: "roblox", age: "5-10", purpose: "ai" })).toEqual([]);
    expect(slugs({ query: "roblox", age: "5-10", control: "privacy" })).toEqual([]);
    expect(slugs({ query: "minecraft privacy" })).toEqual(["minecraft"]);
    expect(slugs({ query: " ", purpose: "network", control: "filtering" })).toEqual(["broadband-router"]);
  });

  it.each(["ChatGPT", "Gemini", "My AI"])("finds %s in the existing combined guide", (query) => {
    expect(slugs({ query, purpose: "ai", control: "privacy" })).toEqual(["ai-chatbots"]);
  });

  it.each(["not-a-real-app", "Character.AI", "https://example.test", "<script>private query</script>"])(
    "returns an honest gap for unsupported catalogue text: %s", (query) => {
      expect(filter({ query })).toEqual([]);
      const html = markup({ query });
      expect(html).toContain("0 of 50 guides match.");
      expect(html).toContain("No matching guide — a coverage gap, not a rating.");
      expect(html).toContain("do not cover every game or AI companion");
      expect(html).toContain("cannot verify those facts or recommend an equivalent alternative");
      expect(html).not.toContain("<article");
      expect(html).not.toContain("<script>");
    },
  );
});

describe("rendered native controls and evidence limits", () => {
  it("wires all inputs and reset to the same in-memory model used for results", () => {
    let state = { ...emptyExplorerFilters };
    const tree = () => PlatformExplorerView({ catalogue, filters: state, onChange: (next) => { state = next; } });
    for (const [id, value] of [
      ["platform-query", "ROBLOX"], ["platform-age", "5-10"], ["platform-purpose", "content"], ["platform-control", "spending"],
    ]) {
      const input = elements(tree()).find((element) => element.props.id === id)!;
      input.props.onChange({ target: { value } });
    }
    expect(state).toEqual({ query: "ROBLOX", age: "5-10", purpose: "content", control: "spending" });
    expect(renderToStaticMarkup(tree())).toContain("1 of 50 guides match.");
    const reset = elements(tree()).find((element) => element.type === "button")!;
    expect(reset.props.type).toBe("button");
    reset.props.onClick();
    expect(state).toEqual(emptyExplorerFilters);
    expect(renderToStaticMarkup(tree())).toContain("50 of 50 guides match.");
    expect(elements(tree()).filter((element) => element.type === "input" || element.type === "select")
      .every((element) => element.props.value === "")).toBe(true);
  });

  it("renders labels, fieldset, result status and only metadata-derived options", () => {
    const tree = PlatformExplorerView({ catalogue, filters: emptyExplorerFilters, onChange: () => {} });
    const nodes = elements(tree);
    const controls = nodes.filter((element) => element.type === "input" || element.type === "select");
    expect(controls).toHaveLength(4);
    for (const control of controls) {
      expect(nodes.some((node) => node.type === "label" && node.props.htmlFor === control.props.id)).toBe(true);
      expect(control.props.style.minHeight).toBe(44);
    }
    const html = markup();
    expect(html).toContain('<legend>Filter guide coverage</legend>');
    expect(html).toContain('role="search"');
    expect(html).toContain('role="status" aria-live="polite" aria-atomic="true"');
    const purpose = nodes.find((element) => element.props.id === "platform-purpose")!;
    const options = elements(purpose.props.children).filter((element) => element.type === "option");
    expect(options.map((option) => option.props.value).filter(Boolean)).toEqual(
      [...new Set(catalogue.flatMap((entry) => entry.topicTags))].sort(),
    );
    expect(html).not.toMatch(/<form\b|tabindex=|type="hidden"/);
  });

  it("shows actual source dates, unknown comparison fields and review/test limits for each result", () => {
    const html = markup({ query: "Gemini" });
    expect(html).toContain('href="/library/platforms/ai-chatbots"');
    expect(html).not.toContain('href="/library/platforms/roblox"');
    expect(html).toContain('<time dateTime="2026-12-20">2026-12-20</time>');
    expect(html).toContain("not current verification");
    expect(html).toContain("Full guide");
    expect(markup({ query: "roblox" })).not.toMatch(/Source consulted|Device-tested|Pointer to the maker/);
    expect(html).toContain("Review and device testing are not established from guide metadata");
    expect(html).toContain("Source attributions: OpenAI, Google, Snap, Character.AI");
    expect(html).toContain("Guide-age coverage: 11-12, 13-14, 15-16, 17-18");
    for (const label of ["Provider minimum age", "Content rating", "Contact from others", "Privacy defaults", "Commercial model", "Family controls"]) {
      expect(html).toContain(`<dt>${label}</dt><dd>Unknown`);
    }
    expect(html).toContain("Shared tags do not make platforms equivalent alternatives");
    expect(html).toContain("not a provider minimum age or content rating");
  });

  it("renders missing source dates and attributions as unknown without supplying a new check date", () => {
    const entry = catalogue[0];
    const html = renderToStaticMarkup(<PlatformExplorer catalogue={[{
      ...entry, source: { ...entry.source, declaredUpdatedAt: null, sourceAttributions: [] },
    }]} indexPage />);
    expect(html).toContain("Source last-updated: Unknown");
    expect(html).toContain("Source attributions: Unknown");
    expect(html).toContain("No review date or test date is recorded");
  });

  it("keeps queries out of transport, storage and URLs and preserves guarded library navigation", () => {
    const source = readFileSync("components/PlatformExplorer.tsx", "utf8");
    expect(source).not.toMatch(/\b(?:fetch|track|localStorage|sessionStorage|URLSearchParams|useSearchParams|useRouter|console)\b|window\.|document\.|onSubmit|<form\b/);
    expect(source).toContain('import type { PlatformCatalogueEntry }');
    const page = readFileSync("app/library/page.tsx", "utf8");
    const lockedReturn = 'if (!(await canAccessLibrary())) return <LibraryLocked returned={searchParams?.checkout === "returned"} />;';
    expect(page).toContain(lockedReturn);
    expect(page.indexOf(lockedReturn)).toBeLessThan(page.indexOf("const platforms = getPlatformCatalogue()"));
    expect(page).toContain("<PlatformExplorer catalogue={platforms} />");
    for (const path of ["/library/first-phone", "/library/conversations", "/library/whats-changing", "/library/family-agreement", "/library/start"]) expect(page).toContain(`href="${path}"`);
    expect(page).toContain("AGE_BANDS.map");
    const index = readFileSync("app/library/platforms/page.tsx", "utf8");
    expect(index).toContain("await requireLibraryAccess();");
    expect(index.indexOf("await requireLibraryAccess();")).toBeLessThan(index.indexOf("catalogue={getPlatformCatalogue()}"));
    expect(index).toContain("<PlatformExplorer catalogue={getPlatformCatalogue()} indexPage />");
  });
});
