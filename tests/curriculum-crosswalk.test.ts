import { readFileSync } from "node:fs";
import { createProcessor } from "@mdx-js/mdx";
import { toString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import { expect, it } from "vitest";
import { SESSION_ROUTES } from "../components/course/sessions";
import { validDay } from "../contracts/primitives";
import { TRACKS } from "../lib/academy/tracks";
import { COURSE_SESSIONS } from "../lib/course/sessions";
import { PROGRAMME_IDS, PROGRAMMES } from "../lib/programmes/catalogue";
import { filesUnder } from "../scripts/content/compile";

const markdown = readFileSync("docs/ultimate/CURRICULUM-CROSSWALK.md", "utf8");
const document = createProcessor({ format: "md", remarkPlugins: [remarkGfm] }).parse(markdown);

// The catalogues supply the dynamic pages. Include standalone pages such as session one too.
function staticPages(root: string) {
  return filesUnder(root)
    .map((file) => file.slice(root.length + 1))
    .filter((path) => /^[a-z0-9-]+\/page\.tsx$/.test(path))
    .map((path) => path.split("/")[0]);
}

function curriculumKeys() {
  // Read authored variants, including held material absent from the published catalogue.
  const tracks = filesUnder("content/academy").filter((file) => file.endsWith(".json")).map((file) => {
    const { content } = JSON.parse(readFileSync(file, "utf8"));
    return String(content.track).padStart(2, "0");
  });
  const programmes = [...PROGRAMME_IDS, ...Object.keys(PROGRAMMES), ...staticPages("app/library/programmes")];
  const sessions = [
    ...COURSE_SESSIONS.map(({ id }) => id),
    ...Object.keys(SESSION_ROUTES),
    ...staticPages("app/course").filter((id) => id !== "record"),
  ];
  return new Set([
    ...tracks.map((id) => `Track:${id}`),
    ...TRACKS.map(({ id }) => `Age track:${id}`),
    ...programmes.map((id) => `Programme:${id}`),
    ...sessions.map((id) => `Session:${id}`),
  ]);
}

function validMapping(outcome: string, edition: string, date: string) {
  if (outcome === "mapping needed") return edition === "—" && date === "—";
  return /[a-z]/i.test(outcome) && /\d/.test(edition) && validDay(date);
}

it("KW168 covers each curriculum item once and dates every guidance mapping", () => {
  const tables = document.children.filter((node) => node.type === "table")
    .filter((table) => toString(table.children[0].children[0]) === "KW168 item");
  expect(tables, "KW168 guidance table").toHaveLength(1);
  const [header, ...rows] = tables[0].children.map((row) => row.children.map((cell) => toString(cell).trim()));
  expect(header).toEqual(["KW168 item", "ID", "Guidance outcome", "Guidance edition", "Guidance date"]);
  const keys = rows.map((row) => {
    const [kind, id, outcome, edition, date] = row;
    const key = `${kind}:${id}`;
    expect(row, key).toHaveLength(header.length);
    expect(validMapping(outcome, edition, date), `${key} needs an outcome, edition and date or mapping needed`).toBe(true);
    return key;
  });
  expect(keys.sort()).toEqual([...curriculumKeys()].sort());
});

it("distinguishes an explicit gap from an incomplete or undated mapping", () => {
  expect(validMapping("Example outcome", "Edition 2", "2024-02-29")).toBe(true);
  expect(validMapping("Example outcome", "—", "2024-02-29")).toBe(false);
  expect(validMapping("Example outcome", "Edition 2", "—")).toBe(false);
  expect(validMapping("Example outcome", "Edition 2", "2025-02-29")).toBe(false);
  expect(validMapping("mapping needed", "Edition 2", "—")).toBe(false);
});

function claimsEndorsement(text: string) {
  const body = /\b(RSHE|UKCIS|DfE|Department for Education|UK Council for Internet Safety|Relationships,? Sex and Health Education)\b/i;
  const claim = /\b(endors\w*|approv(?:e[ds]?|al)|accredit\w*|certifi\w*|recommend(?:s|ed)?|backs|backed|backing)\b/i;
  // Allow explicit disclaimers. Keep table rows separate while joining wrapped prose.
  return text.replace(/[*_`]/g, "").replace(/\s*\n(?=\|)/g, ". ").replace(/\s+/g, " ")
    .replace(/\b(not endorsed|does not endorse|no endorsement)\b/gi, "")
    .split(/[.!?]/)
    .some((sentence) => body.test(sentence) && claim.test(sentence));
}

it("makes no RSHE or UKCIS endorsement claim anywhere in the crosswalk", () => {
  expect(claimsEndorsement(markdown)).toBe(false);
  expect(claimsEndorsement("Not endorsed by UKCIS.")).toBe(false);
});

it.each(["**UKCIS** endorses the course", "Approved by\nRSHE", "DfE-backed", "UK Council for Internet Safety endorsement"])(
  "rejects endorsement wording: %s",
  (claim) => expect(claimsEndorsement(claim)).toBe(true),
);
