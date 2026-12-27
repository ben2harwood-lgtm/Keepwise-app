import { describe, expect, it } from "vitest";
import { auditPage, parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

const origin = "https://example.invalid";
const pages = new Set(["/guides/test", "/start", "/emergency", "/first-hour"]);
const audit = (html: string, path = "/guides/test") =>
  auditPage(path, parsePage(html), origin, (target: string) => pages.has(target), true);
const heading = "<h1>Help</h1>";

describe("free launch audit", () => {
  it("checks the actual page set, including relative and absolute links inside a free family", () => {
    expect(audit(`${heading}
      <a href="/start/?from=home#plan">Open</a><a href="#help">Help</a>
      <a href="mailto:help@example.org">Email</a><a href="tel:999">Call</a>
      <a href="https://example.org/elsewhere">Official source</a>
      <a href="../pricing">Pricing</a><a href="missing?ref=example#help">Missing</a>
      <a href="${origin}/library">Member area</a>`)).toEqual([
      "/guides/test -> ../pricing",
      "/guides/test -> missing?ref=example#help",
      `/guides/test -> ${origin}/library`,
    ]);
  });

  it.each([["<li>Age-up cards (43_AgeUp_Cards_DRAFT.md)</li>", "43_AgeUp_Cards_DRAFT.md"], ["<p>Source: content/platforms/roblox.mdx</p>", "content/platforms/roblox.mdx"],
    ["<p><b>courses.json</b></p>", "courses.json"]])("rejects our own file name in %s", (html, file) => {
    expect(audit(heading + html)).toEqual([`/guides/test: shows our own file name "${file}"`]);
  });
  it("allows ordinary words and web addresses beside a file-like ending", () => {
    expect(audit(`${heading}<p>Download household JSON from gov.uk. Read more at keepwise.uk/guides.</p>`)).toEqual([]);
  });

  it.each(["<h2>Help</h2>", "<h1> </h1>"])("requires a non-empty h1 in %s", (html) => {
    expect(audit(html)).toEqual(["/guides/test: missing h1"]);
  });

  it.each(["<span>Planned</span>", "<p>Coming <b>next</b></p>", '<span aria-label="COMING NEXT"></span>',
    "<span>Course planned for February</span>", "<strong>New tool — Planned</strong>"])("rejects the label %s", (label) => {
    expect(audit(heading + label).join()).toContain("/guides/test: future label");
  });

  it.each(["/emergency", "/first-hour"])("keeps %s free of sales prompts without flagging urgent advice", (path) => {
    for (const prompt of ['<div data-kw-buy="">More</div>', "<button data-buy>More</button>",
      "<p>Get the <strong>membership</strong></p>", '<a href="/start">Buy now</a>',
      '<button aria-label="Subscribe"></button>', "<p>£79 a year</p>", "<button>Join KeepWise</button>"]) {
      expect(audit(heading + prompt, path), prompt).toEqual([`${path}: sales prompt`]);
    }
    expect(audit(heading + "<p>Nothing to buy. A cash price of £100. Further limits are planned.</p>", path)).toEqual([]);
    expect(audit(heading + "<p>With membership</p>")).toEqual([]);
  });
});
