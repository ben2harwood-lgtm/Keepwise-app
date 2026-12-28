import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lintCopy } from "../../scripts/gate/claims-lint.mjs";
import { check, inventory } from "../../scripts/gate/privacy-guard.mjs";
import { analytics } from "../../scripts/gate/privacy-allow.json";
import { affectedRoutes, CONFIG, darkRouteErrors, globToRe, routeFromPageFile } from "../../scripts/gate/routes.mjs";
import { copyBlocks } from "../../scripts/gate/copy-text.mjs";
import { isLaunchPath } from "../../lib/launch";

type Problem = { rule: string; label: string; match: string };

const page = (body: string) => `export default function P() { return <main className="w-[100%] safe-area">${body}</main>; }`;
const lint = (body: string, register?: unknown): Problem[] => lintCopy("app/x/page.tsx", page(body), { register, allow: [] });

describe("gate: claims lint", () => {
  it("flags claims KeepWise never makes", () => {
    const found = lint(`<p>It keeps your family safe.</p><p>Make your home AI-proof.</p><p>We detect deepfakes.</p><p>Fully protected.</p><p>Results guaranteed.</p>`);
    expect(found.map((p) => p.label)).toEqual(expect.arrayContaining([
      "\"safe\" as an outcome", "\"-proof\"", "detects deepfakes or scams", "\"protected\"", "\"guarantee\"",
    ]));
  });

  it("clears a claim negated earlier in the same sentence", () => {
    expect(lint(`<p>We never say it keeps anyone safe.</p><p>None of it is a guarantee.</p>`)).toEqual([]);
  });

  it("flags fake urgency", () => {
    const found = lint(`<p>Hurry, only 3 left!</p><p>Offer ends tonight.</p>`);
    expect(found.filter((p) => p.rule === "fake-urgency").length).toBeGreaterThanOrEqual(3);
  });

  it("ignores class names, styles and URLs", () => {
    expect(lint(`<div style={{ width: "100%" }} className="safe-area w-[50%]"><a href="/safe">Read the plan</a></div>`)).toEqual([]);
  });

  it("needs figures to be in the claims register for this file", () => {
    expect(lint(`<p>Scam losses rose 19% last year.</p>`).map((p) => p.rule)).toEqual(["unregistered-figure"]);
    const register = { claims: [{ status: "pending-ben", sources: ["app/x/page.tsx"], wording: "Scam losses rose 19% last year." }] };
    expect(lint(`<p>Scam losses rose 19% last year.</p>`, register)).toEqual([]);
    const elsewhere = { claims: [{ status: "approved", sources: ["app/other.tsx"], wording: "Scam losses rose 19% last year." }] };
    expect(lint(`<p>Scam losses rose 19% last year.</p>`, elsewhere)).toHaveLength(1);
  });

  it("reads JSX text, prose strings and alt text, not imports", () => {
    const blocks = copyBlocks("app/x/page.tsx", `import a from "some module here"; const t = "Plain words here"; export const P = () => <img alt="Alt words here" src="/x y.png" />;`);
    expect(blocks.map((b: { text: string }) => b.text)).toEqual(["Plain words here", "Alt words here"]);
  });
});

describe("gate: privacy guard", () => {
  const items = inventory();

  it("finds storage keys through their constants, cookies, network calls and events", () => {
    const has = (kind: string, value: string) => items.some((i: { kind: string; value: string }) => i.kind === kind && i.value === value);
    expect(has("localStorage", "first-phone:choices:v1")).toBe(true);
    expect(has("sessionStorage", "bsid")).toBe(true);
    expect(has("cookie", "kw_adult_session-${…}")).toBe(true);
    expect(has("network", "/api/events")).toBe(true);
    expect(has("network", "https://api.stripe.com${…}")).toBe(true);
    expect(has("network", "https://plausible.io")).toBe(true);
    expect(has("analytics", "visit")).toBe(true);
    expect(has("analytics", "view_code_word")).toBe(true);
    expect(has("analytics", "share_checklist")).toBe(true);
    expect(has("analytics-field", "sessionId")).toBe(true);
  });

  it("rejects an unlisted trackTool name and accepts a listed one", () => {
    const root = mkdtempSync(join(tmpdir(), "gate-privacy-tool-"));
    try {
      writeFileSync(join(root, "tsconfig.json"), "{}");
      mkdirSync(join(root, "lib"));
      writeFileSync(join(root, "lib", "probe.ts"), 'trackTool("not-listed"); trackTool("card_printed");');
      const { unapproved } = check(inventory(root), { analytics });
      expect(unapproved).toEqual([
        expect.objectContaining({ kind: "analytics", value: "not-listed", what: "trackTool" }),
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("catches the paths Codex found: aliases, dynamic src, form posts, Supabase destination and context", () => {
    const root = mkdtempSync(join(tmpdir(), "gate-privacy-"));
    copyFileSync(join(process.cwd(), "tsconfig.json"), join(root, "tsconfig.json"));
    symlinkSync(join(process.cwd(), "node_modules"), join(root, "node_modules"));
    writeFileSync(join(root, "next-env.d.ts"), '/// <reference types="next" />\n');
    mkdirSync(join(root, "components"));
    writeFileSync(join(root, "components", "Probe.tsx"), `"use client";
import { createClient } from "@supabase/supabase-js";
export function Probe({ endpoint }: { endpoint: string }) {
  const storage = window.localStorage;
  storage.setItem("unapproved", "secret");
  const entries: [string, string][] = [["probe:extra:v1", "x"]];
  for (const [k, v] of entries) storage.setItem(k, v);
  createClient("https://unapproved.example", "k");
  async function act() { "use server"; }
  return <div><script src={endpoint} /><script src={\`\${endpoint}/script.js\`} /><form action="https://evil.example/post" /><img src="///jsx-triple.example/p.gif" /><form action={act} /></div>;
}
`);
    const found = inventory(root).map((i: { kind: string; value: string }) => `${i.kind} ${i.value}`);
    expect(found).toContain("localStorage unapproved");
    expect(found).toContain("network supabase https://unapproved.example (browser)");
    expect(found).toContain("network https://evil.example");
    expect(found).toContain("network https://jsx-triple.example");
    expect(found.some((f: string) => f.startsWith("network <dynamic <script src> endpoint>"))).toBe(true);
    expect(found.some((f: string) => f.startsWith("network <dynamic <script src> `${endpoint}/script.js`>"))).toBe(true);
    expect(found.some((f: string) => f.startsWith("localStorage <dynamic k>") && f.includes("probe:extra:v1"))).toBe(true);
    expect(found.filter((f: string) => f.includes("act"))).toEqual([]); // a server action is not a URL
  });

  it("catches images, scripts and media loaded in code, not just in JSX (exact list)", () => {
    const root = mkdtempSync(join(tmpdir(), "gate-privacy-dom-"));
    try {
      copyFileSync(join(process.cwd(), "tsconfig.json"), join(root, "tsconfig.json"));
      symlinkSync(join(process.cwd(), "node_modules"), join(root, "node_modules"));
      writeFileSync(join(root, "next-env.d.ts"), '/// <reference types="next" />\n');
      mkdirSync(join(root, "lib"));
      writeFileSync(join(root, "lib", "loads.ts"), `export function loads(url: string, attrVar: string, tagVar: string) {
  const image = new Image();
  image.src = "https://a-plain.example/p.gif";
  image.src = url;
  image.src = "";
  image["src"] = "https://b-bracket.example/p.gif";
  image.src += "https://c-append.example/p.gif";
  image.src ||= "https://d-or.example/p.gif";
  image.setAttribute("SRC", "https://e-upper.example/p.gif");
  image.setAttribute(attrVar, "https://f-attrvar.example/p.gif");
  const attr = "src";
  image.setAttribute(attr, "https://g-attrconst.example/p.gif");
  image.setAttributeNS(null, "src", "https://h-ns.example/p.gif");
  Object.assign(new Image(), { src: "https://i-assign.example/p.gif", alt: "https://not-a-load.example/" });
  (image as any).src = "https://j-any.example/p.gif";
  image.srcset = "/icon.svg 1x, https://k-srcset.example/p.png 2x";
  image.src = " https://l-space.example/p.gif";
  image.src = "/\\\\m-backslash.example/p.gif";
  image.src = "ht\\ttps://n-tab.example/p.gif";
  const seg = "/o-template.example";
  image.src = \`/\${seg}/p.gif\`;
  document.querySelector("img")?.setAttribute("src", "https://p-nullable.example/p.gif");
  function either(el: HTMLImageElement | HTMLScriptElement) { el.src = "https://q-union.example/x"; }
  class Tracked extends Image {}
  new Tracked().src = "https://r-subclass.example/p.gif";
  document.createElement("script").src = "https://s-script.example/x.js";
  document.createElement("iframe").setAttribute("src", "https://t-frame.example/");
  const link = document.createElement("link");
  link.href = "https://u-link.example/x.css";
  const video = document.createElement("video");
  video.poster = "https://v-poster.example/p.png";
  new Audio("https://w-audio.example/a.mp3");
  document.createElement(tagVar).setAttribute("src", "https://x-tagvar.example/p.gif");
  image.src = "///y-triple.example/p.gif";
  image.src = "//z-double.example/p.gif";
  const local = new Image();
  local.src = "/icon.svg";
  local.srcset = "small.png 1x, big.png 2x";
  const plain = { src: "https://not-an-element.example/" };
  plain.src = "https://still-not.example/";
  const anchor = document.querySelector(".docs-link");
  if (anchor) anchor.setAttribute("href", "https://navigation-only.example/");
  document.createElement("a").href = "https://anchor-only.example/";
  return either;
}
`);
      const found = inventory(root).filter((i: { kind: string }) => i.kind === "network").map((i: { value: string }) => i.value).sort();
      expect(found).toEqual([
        "<dynamic <img src> (DOM) \"https://c-append.example/p.gif\"> in lib/loads.ts",
        "<dynamic <img src> (DOM) url> in lib/loads.ts",
        "<dynamic <img <dynamic>> (DOM) \"https://f-attrvar.example/p.gif\"> in lib/loads.ts",
        "https://a-plain.example",
        "https://b-bracket.example",
        "https://d-or.example",
        "https://e-upper.example",
        "https://g-attrconst.example",
        "https://h-ns.example",
        "https://i-assign.example",
        "https://j-any.example",
        "https://k-srcset.example",
        "https://l-space.example",
        "https://m-backslash.example",
        "https://n-tab.example",
        "https://o-template.example",
        "https://p-nullable.example",
        "https://q-union.example",
        "https://r-subclass.example",
        "https://s-script.example",
        "https://t-frame.example",
        "https://u-link.example",
        "https://v-poster.example",
        "https://w-audio.example",
        "https://x-tagvar.example",
        "https://y-triple.example",
        "https://z-double.example",
      ].sort());
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("fails anything not on the approved list and spots unused approvals", () => {
    const result = check(
      [{ kind: "localStorage", value: "new-key", what: "setItem", at: "x:1" }, { kind: "network", value: "/api/events", what: "fetch", at: "y:1" }],
      { network: { "/api/events": "ok", "/api/gone": "old" } },
    );
    expect(result.unapproved.map((i: { value: string }) => i.value)).toEqual(["new-key"]);
    expect(result.unused).toEqual(["network: /api/gone"]);
  });
});

describe("gate: routes a change touches", () => {
  it("maps page files to routes", () => {
    expect(routeFromPageFile("app/page.tsx")).toBe("/");
    expect(routeFromPageFile("app/(marketing)/pricing/page.tsx")).toBe("/pricing");
    expect(routeFromPageFile("app/_private/page.tsx")).toBeNull();
  });

  it("matches globs", () => {
    expect(globToRe("app/**/*.css").test("app/library/dashboard.module.css")).toBe(true);
    expect(globToRe("content/**").test("content/a/b.mdx")).toBe(true);
    expect(globToRe("middleware.ts").test("lib/middleware.ts")).toBe(false);
  });

  it("follows imports from a page and leaves unrelated files alone", () => {
    expect(affectedRoutes(["app/terms/page.tsx"]).routes).toEqual(["/terms"]);
    expect(affectedRoutes(["docs/LANES.md"]).routes).toEqual([]);
    expect(affectedRoutes(["app/globals.css"]).routes).toContain("/pricing");
    expect(affectedRoutes(["lib/pricing.ts"]).routes).toContain("/pricing");
  });
});

describe("gate: no worse than the base branch", () => {
  it("lets old problems through and stops new or worse ones", async () => {
    // @ts-ignore plain .mjs gate script
    const { isWorse } = await import("../../scripts/gate/browser.mjs");
    const base = ["Lighthouse performance 94 (needs 95)", "375-light: axe serious color-contrast (2x) Contrast at .chip", "TBT 250 ms (needs under 200; lab stand-in for INP)"];
    expect(isWorse("Lighthouse performance 93 (needs 95)", base)).toBe(false); // within noise
    expect(isWorse("Lighthouse performance 88 (needs 95)", base)).toBe(true);
    expect(isWorse("Lighthouse seo 90 (needs 100)", base)).toBe(true); // new
    expect(isWorse("375-light: axe serious color-contrast (2x) Contrast at .chip", base)).toBe(false);
    expect(isWorse("375-light: axe serious color-contrast (5x) Contrast at .chip", base)).toBe(true);
    expect(isWorse("TBT 290 ms (needs under 200; lab stand-in for INP)", base)).toBe(false);
    expect(isWorse("TBT 400 ms (needs under 200; lab stand-in for INP)", base)).toBe(true);
  });
});

describe("gate: member pages", () => {
  it("checks /account and /library pages as the test member, with a sample for every dynamic member route", async () => {
    // @ts-ignore plain .mjs gate script
    const { isMemberRoute } = await import("../../scripts/gate/browser.mjs");
    expect(isMemberRoute("/account")).toBe(true);
    expect(isMemberRoute("/account/receipt")).toBe(true);
    expect(isMemberRoute("/library")).toBe(true);
    expect(isMemberRoute("/library/courses/their-first-phone")).toBe(true);
    expect(isMemberRoute("/librarything")).toBe(false);
    expect(isMemberRoute("/pricing")).toBe(false);
    const result = affectedRoutes("all");
    expect(result.missingSamples).toEqual([]);
    expect(result.notYetGated.map((n) => n.route).filter((r) => r !== null && isMemberRoute(r))).toEqual([]);
    // A member route may skip the full bar only as a dark route (must answer 404), and never once it is launched.
    expect(result.dark.filter((d: { route: string }) => isLaunchPath(d.route))).toEqual([]);
    expect(result.routes).toContain("/account");
    expect(result.routes).toContain("/library/tools/gaming-spending");
    const self = affectedRoutes(["scripts/gate/member.mjs"]);
    expect(self.routes).toEqual(expect.arrayContaining(["/", "/account", "/library"]));
    expect(self.indirect).toEqual(expect.arrayContaining(["/", "/account", "/library"]));
  });
});

describe("gate: dark routes (built behind a default-off flag, 404 until released)", async () => {
  // @ts-ignore plain .mjs gate script
  const { isMemberRoute, statusProblems } = await import("../../scripts/gate/browser.mjs");
  const reason = "Built dark behind a default-off flag until Ben releases it.";
  const withDark = (darkRoutes: Record<string, string>) => ({ ...CONFIG, darkRoutes });
  const views = (...statuses: number[]) => statuses.map((status, i) => ({ view: `v${i}`, status, landed: "/" }));
  const off = () => false;

  it("lets a listed dark route that answers 404 everywhere through, with its reason as a note", () => {
    const config = withDark({ "/library/app-cards": reason, "/library/advanced/": reason });
    for (const route of ["/library/app-cards", "/library/app-cards/x", "/library/advanced/one"]) {
      const result = statusProblems(route, views(404, 404, 404), config, off);
      expect(result.problems).toEqual([]);
      expect(result.dark).toBe(true);
      expect(result.warnings.join(" ")).toContain(reason);
    }
    expect(darkRouteErrors(config, off)).toEqual([]);
    // It is still crawled (so the 404 is checked), never moved to notYetGated.
    const all = affectedRoutes("all", undefined, withDark({ "/library/academy/": reason }));
    expect(all.routes).toContain("/library/academy/8-10");
    expect(all.dark.map((d: { route: string }) => d.route)).toContain("/library/academy/8-10");
    expect(all.notYetGated.map((n) => n.route).filter((r) => r !== null && isMemberRoute(r))).toEqual([]);
  });

  it("still fails a released route that answers 404, including near-miss names", () => {
    const config = withDark({ "/library/app-cards": reason, "/library/advanced/": reason });
    for (const route of ["/library/courses/their-first-phone", "/library/app-cardsx", "/library/advanced"]) {
      const result = statusProblems(route, views(404, 200), config, off);
      expect(result.dark).toBe(false);
      expect(result.problems).toEqual(["v0: HTTP 404"]);
    }
  });

  it("fails a route listed as dark once it is released (on the launch list, or serving a page)", () => {
    const launched = withDark({ "/library/courses/": reason });
    expect(darkRouteErrors(launched)).toEqual([expect.stringContaining("launch list")]);
    expect(statusProblems("/library/courses/their-first-phone", views(404), launched).problems)
      .toEqual(expect.arrayContaining([expect.stringContaining("launch list")]));
    const serving = statusProblems("/library/app-cards", views(200, 404), withDark({ "/library/app-cards": reason }), off);
    expect(serving.problems).toEqual([expect.stringContaining("answered HTTP 200")]);
  });

  it("needs a reason for every dark route", () => {
    const config = withDark({ "/library/app-cards": "  " });
    expect(darkRouteErrors(config, off)).toEqual([expect.stringContaining("reason")]);
    expect(statusProblems("/library/app-cards", views(404), config, off).problems).toEqual([expect.stringContaining("reason")]);
  });

  it("has a valid darkRoutes list in config.json", () => {
    expect(darkRouteErrors()).toEqual([]);
  });
});
