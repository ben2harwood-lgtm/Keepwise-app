import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coverage, done, regressions, report } from "../scripts/design-coverage.mjs";

const page = "app/example/page.tsx";
const checked = { [page]: "card" };

function example(source: string, css = "") {
  const files = new Map([[page, source], ["app/example/local.module.css", css]]);
  return coverage([page], (path: string) => files.get(path));
}

describe("Liquid Glass source coverage", () => {
  it("protects every reviewed page in the checkout, including mixed styles", () => {
    expect(Object.keys(done).length).toBeGreaterThan(0);
    expect(regressions(coverage())).toEqual([]);
  });

  it.each(["#abc", "#11223344", "rgb(1 2 3)", "hsl(12 30% 40%)", "oklch(70% .2 40)", "red"])(
    "rejects %s even if the shared class remains",
    (colour) => {
      const rows = example(`<main className="card" style={{ color: "${colour}" }} />`);
      expect(regressions(rows, checked).join(" ")).toContain(colour);
      expect(regressions(rows, {})).toEqual([]);
    },
  );

  it("checks imported CSS and palette utilities too", () => {
    const rows = example(
      'import s from "./local.module.css"; export default () => <main className={`card ${s.main}`} />',
      ".main { background: var(--kw-color-bg, #fafafa) }",
    );
    expect(regressions(rows, checked).join(" ")).toContain("app/example/local.module.css");
    expect(regressions(example('<main className="card hover:bg-blue-500" />'), checked)).toHaveLength(1);
    expect(regressions(example('<main className="card text-[red]" />'), checked)).toHaveLength(1);
  });

  it("keeps legacy aliases separate and excludes print-only CSS", () => {
    const rows = example('import "./local.module.css"; export default () => <main className="card" />',
      ".main { color: var(--ink) } @media print { .main { color: #000 } }");
    expect(regressions(rows, checked)).toEqual([]);
    expect(report(rows)).toContain("Alias `--ink`");
  });

  it("ignores comments and fragments, but fails on missing evidence or a missing page", () => {
    const clean = example('// #abc\n<a className="card" href="#abc" style={{color: "var(--kw-color-text)"}} />');
    expect(regressions(clean, checked)).toEqual([]);
    expect(regressions(example('/* className="card" */ <main className="my-card" />'), checked)).toHaveLength(1);
    expect(regressions([], checked)).toHaveLength(1);
  });

  it("lists pages, nested feature UI and CSS without inferring glass from a wrapper", () => {
    const rows = coverage();
    const markdown = report(rows);
    const expected = ["app", "features"].flatMap(dir =>
      readdirSync(dir, { recursive: true, encoding: "utf8" }).map(file => dir + "/" + file.replace(/\\/g, "/")),
    ).filter(path => /^app\/(?:.*\/)?page\.tsx$|^features\/.*\/ui\/.*\.(?:[jt]sx?|css)$/.test(path));
    const listed = [...markdown.matchAll(/^\| `((?:app|features)\/[^`]+)` \|/gm)].map(match => match[1]);
    expect(listed.sort()).toEqual(expected.sort());
    for (const path of ["app/page.tsx", "app/checkout/[tier]/page.tsx", "features/academy/sim/ui/player.tsx",
      "features/request-check/ui/request-check.module.css"]) {
      expect(markdown).toContain(path);
    }
    expect(markdown).toContain("components/programmes/programmes.module.css");
    expect(example("<Child />")[0].direct).toEqual([]);
    expect(example('<div className="kw-glass" />')[0].direct).toContain("kw-glass");
  });
});
