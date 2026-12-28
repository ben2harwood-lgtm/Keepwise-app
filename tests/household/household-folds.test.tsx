/**
 * The household page's folded sections (22 Dec): routines, accounts, the record, the yearly re-check, the first-phone
 * reference, "Keep a copy of your saved plan" and "Clear everything" are closed <details> with a real heading, and the
 * download and restore labels say "your saved plan", not "JSON". Fictional households only.
 * The browser walk (deep links, the restore link on an empty page, the clear dialog, one printed A4 side for the carer
 * brief) is in tests/household/folds-browser.mjs.
 */
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemberHousehold } from "../../components/MemberHousehold";
import { Fold } from "../../components/household/Fold";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { sliceReaders } from "../../features/_shell/generated-state";
import { apps, pairings, steps } from "../../lib/first-phone/facts";
import { markDone, setFamilyTime, startMap, updatePerson } from "../../lib/household/state";
import { getMemberSchema } from "../../lib/member/content";
import { groupRowState, OPEN_GROUPS } from "../helpers/switch-state";

const day = "2026-12-22";
const family = () => {
  let map = startMap({ adults: ["partner"], children: ["5-10", "11-12", "13-14"], older: [] }, day);
  map = updatePerson(map, "p3", { devices: ["iphone"], charge: "kitchen" });
  map = setFamilyTime(map, "school", "20:30");
  return markDone(map, "codeword", 1, day);
};
const page = () => renderToStaticMarkup(<ViewerProvider viewer={null}>
  <MapHome map={family()} today={day} justMade={false} save={() => true} clear={() => {}} />
</ViewerProvider>);
const closedFold = (html: string, id: string) => new RegExp(`<details id="${id}"(?![^>]*\\bopen\\b)[^>]*><summary`).test(html);

beforeEach(() => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  // The folds and their labels wait for Ben (group household-page); closed, the page is as before
  // (tests/household/member-pending-wording.test.tsx).
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,household-page");
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("with household-page closed", () => {
  it("keeps the unfolded sections and the old labels", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    const html = page();
    expect(html).not.toContain("<details id=");
    expect(html).toMatch(/<section[^>]*aria-labelledby="routines"><h2 id="routines" tabindex="-1"[^>]*>Routines<\/h2>/);
    const saved = renderToStaticMarkup(<MemberHousehold schema={{ ...getMemberSchema(), sliceReaders }} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />);
    expect(saved).toContain(">Download household JSON</button>");
    expect(saved).not.toMatch(/Keep a copy of your saved plan|Your account and membership stay/);
  });
});

describe("a fold", () => {
  it("is closed, with a real heading in its summary and its contents still on the page for links", () => {
    const html = renderToStaticMarkup(<Fold id="f" headingId="h" title="Routines" hint="Phone times."><p id="inside">Body</p></Fold>);
    expect(closedFold(html, "f")).toBe(true);
    expect(html).toMatch(/<summary[^>]*><span[^>]*><h2 id="h" tabindex="-1"[^>]*>Routines<\/h2><span[^>]*>Phone times.<\/span>/);
    expect(html).toContain('id="inside"');
    expect(renderToStaticMarkup(<Fold id="g" level={3} title="Steps">x</Fold>)).toMatch(/<h3[^>]*>Steps<\/h3>/);
  });
});

describe("the map page", () => {
  it("folds routines, accounts and the record, and keeps what to do now first and open", () => {
    const html = page();
    for (const id of ["routines-fold", "accounts", "household-record"]) expect(closedFold(html, id), id).toBe(true);
    // The ids other pages already link to are kept, inside their folds.
    expect(html).toMatch(/<details id="routines-fold"[\s\S]*?id="routines"/);
    expect(html).toMatch(/<details id="accounts"[\s\S]*?id="unlocks"/);
    expect(html.indexOf('id="this-week"')).toBeLessThan(html.indexOf('id="routines-fold"'));
    expect(html).not.toMatch(/<details[^>]*id="(this-week|the-map|whole-plan)"/);
    // Approved headings keep their words.
    expect(html).toContain(">Routines</h2>");
    expect(html).toContain(">Which account unlocks which</h2>");
    expect(html).toContain(">Your household record</h2>");
  });
});

describe("Keep a copy and Clear everything", () => {
  const schema = { ...getMemberSchema(), sliceReaders };
  const html = () => renderToStaticMarkup(<MemberHousehold schema={schema} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />);

  it("are two closed folds with plain headings, after the saved records", () => {
    const out = html();
    expect(closedFold(out, "keep-a-copy")).toBe(true);
    expect(closedFold(out, "clear-everything")).toBe(true);
    expect(out).toContain(">Keep a copy of your saved plan</h2>");
    expect(out).toContain(">Clear everything saved in this browser</h2>");
    expect(out.indexOf('id="keep-a-copy"')).toBeLessThan(out.indexOf('id="clear-everything"'));
    // The download and restore block is wrapped whole, its status inside. The fold's own heading names it, so there is
    // no second heading under it (rehearsal 2, B3 item 5), and the fold isn't printed: everything in it is for the screen.
    expect(out).toMatch(/<details id="keep-a-copy"[^>]*class="[^"]*no-print[\s\S]*?type="file"[\s\S]*?<\/details>/);
    expect(out).not.toContain("<h2>Download and restore</h2>");
    // Clear everything opens the same confirmation as before.
    expect(out).toMatch(/<details id="clear-everything"[\s\S]*?aria-haspopup="dialog"[^>]*>Clear everything saved in this browser<\/button>/);
  });

  it("say “your saved plan”, never “JSON”, in the download and restore labels", () => {
    const out = html();
    expect(out).toContain(">Download your saved plan</button>");
    expect(out).toContain(">Restore your saved plan</button>");
    expect(out).toContain("Your saved plan file, to preview");
    expect(out.replace(/<[^>]+>/g, " ")).not.toMatch(/JSON/);
  });
});

describe("links to Keep a copy (testers, 23 Dec)", () => {
  const schema = { ...getMemberSchema(), sliceReaders };
  const saved = () => renderToStaticMarkup(<MemberHousehold schema={schema} facts={{ apps, pairings, steps }} courses={[]} tools={[]} />);

  it("find the download and restore section with the page's groups closed and open, once", () => {
    for (const copy of ["dashboard,times,child", "dashboard,times,child,household-page"]) {
      vi.stubEnv("KEEPWISE_DASHBOARD_COPY", copy);
      const out = saved();
      expect(out.match(/id="keep-a-copy"/g), copy).toHaveLength(1);
      // Unfolded, the section keeps its own heading; folded, the fold's heading names it.
      expect(out, copy).toMatch(copy.includes("household-page")
        ? /id="keep-a-copy"[^>]*><summary[\s\S]*?>Keep a copy of your saved plan<\/h2>/
        : /id="keep-a-copy"[^>]*>(<summary[\s\S]*?)?[\s\S]*?<h2>Download and restore<\/h2>/);
    }
  });

  it("from a lesson and from practice point at that section, not the top of the household page", () => {
    for (const file of ["components/MemberCourse.tsx", "components/MemberPractice.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain('<a href="/library/household#keep-a-copy">Download or restore your choices</a>');
    }
  });
});

describe("the carer brief on paper", () => {
  it("takes the rest of the page out of the print, so it fits one side", () => {
    const css = readFileSync("components/household/household.module.css", "utf8");
    expect(css).toContain(":global(body):has(.brief) *:not(:has(.brief)):not(.brief):not(.brief *) { display: none; }");
    expect(css).toMatch(/\.brief \{ position: static;/);
  });
});

describe("the fold hint \"Due now.\" (CLM-3943)", () => {
  it("lives in its own file, so the register row keeps its source and evidence when a card that shows it goes", async () => {
    const { DUE_NOW } = await import("../../lib/household/fold-words");
    const { claims } = await import("../../content/claims/register.json");
    const row = claims.find((c) => c.id === "CLM-3943")!;
    expect(row).toMatchObject({ wording: DUE_NOW, sources: ["lib/household/fold-words.ts"], owner: "KW-352/household-page",
      status: OPEN_GROUPS.includes("household-page") ? "approved" : "pending-ben" });
    // Waiting while household-page is closed; approved, named and dated once it is open.
    expect(groupRowState(row as never, "household-page")).toBe(true);
    // No source names a card: removing the yearly re-check card (PR 416) leaves the row whole.
    expect(row.sources.join(" ")).not.toMatch(/Recheck/);
    expect(row.evidence).toContain("tests/household/household-folds.test.tsx");
  });
});
