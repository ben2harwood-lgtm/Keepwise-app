import { buildSync } from "esbuild";
import { parse } from "postcss";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HomePage from "../../app/page";
import { getGuide } from "../../lib/guides";
import { servedPath } from "../../lib/release";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { firstClicks, limits, purpose } from "./home";

beforeEach(() => {
  for (const key of ["KEEPWISE_PREVIEW", "LAUNCH_ALL", "KEEPWISE_STUDY"]) vi.stubEnv(key, "");
  vi.stubEnv("BILLING_MODE", "off");
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
});
afterEach(() => vi.unstubAllEnvs());

// Both global sheets, in the order app/layout.tsx loads them. Fonts and pictures are served from public/.
const sheet = buildSync({
  stdin: { contents: '@import "./globals.css";\n@import "./glass.css";', resolveDir: "app", loader: "css" },
  bundle: true, write: false, external: ["/fonts/*", "/images/*"],
}).outputFiles[0].text;

// Conservatively flag explicit hiding in any media rule, including on ancestors.
// Leave the cascade, geometry and actual click targets to browser.ts.
function hiddenSelectors(styles: string) {
  const hidden = ["[hidden]", "[inert]", '[aria-hidden="true"]'];
  parse(styles).walkRules(rule => {
    rule.walkDecls(decl => {
      if ((decl.prop === "display" && decl.value === "none") ||
          (decl.prop === "visibility" && decl.value === "hidden") ||
          (decl.prop === "opacity" && decl.value === "0")) {
        hidden.push(...rule.selectors.filter(selector => !selector.includes("::")));
      }
    });
  });
  return hidden.join(",");
}

function checkPositioning(html: string, styles = sheet) {
  const main = parsePage(html).querySelector("main");
  expect(main.querySelector(".kw-home-hero h1").text).toMatch(/changing in your family/i);
  expect(main.querySelector(".kw-home-hero__copy .kw-home-lede").text).toMatch(purpose);
  expect(main.querySelectorAll(".kw-home-trust p").map((p: { text: string }) => p.text))
    .toContainEqual(expect.stringMatching(limits));
  const links = main.querySelectorAll(".kw-home-hero a");
  expect(links).toHaveLength(firstClicks.length);
  for (const [name, path] of firstClicks) {
    const matches = links.filter((link: { text: string }) => name.test(link.text));
    expect(matches, path).toHaveLength(1);
    expect(matches[0].getAttribute("href"), name.source).toBe(path);
    expect(servedPath(path)).toBe(path);
    if (path.startsWith("/guides/")) expect(getGuide(path.slice("/guides/".length))?.body.trim()).toBeTruthy();
  }
  const urgent = main.querySelector(".kw-home-urgent");
  expect(urgent.text).toMatch(/^\s*Something has happened/);
  expect(urgent.querySelectorAll("a").map((a: { getAttribute(name: string): string }) => a.getAttribute("href")))
    .toEqual(["/emergency#child-threatened", "/first-hour"]);
  expect(main.querySelector('a[href="/emergency"]').text).toMatch(/emergency signpost/i);
  expect(servedPath("/emergency")).toBe("/emergency");
  const hidden = hiddenSelectors(styles);
  const cues = ".kw-home-hero h1, .kw-home-hero a, .kw-home-hero__copy .kw-home-lede, .kw-home-trust p, a[href='/emergency']";
  for (const cue of main.querySelectorAll(cues)) {
    expect(cue.closest(hidden), cue.text).toBeNull();
  }
}

it.each(["r0", "r1"])("keeps the purpose, free first clicks and limits on %s", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  checkPositioning(renderToStaticMarkup(HomePage()));
});

it.each([
  ['href="/first-hour"', 'href="/start"'],
  ["A first phone", "Helping a relative"],
  ["Something has happened", "More information"],
  ["one plan, from a child", "a newsletter, from a child"],
  ["isn&#x27;t monitoring software", "is monitoring software"],
  ['class="kw-home-trust"', 'class="kw-home-trust no-print"'],
  ['class="kw-home-urgent kw-home-urgent--choices"', 'hidden class="kw-home-urgent kw-home-urgent--choices"'],
  ['class="kw-home-doors ', 'aria-hidden="true" class="kw-home-doors '],
])("rejects a misleading home page even when the links still resolve (%s)", (original, replacement) => {
  const html = renderToStaticMarkup(HomePage());
  expect(html).toContain(original);
  expect(() => checkPositioning(html.replace(original, replacement))).toThrow();
});

it.each([
  "@media (max-width: 400px) { .kw-home-urgent { visibility: hidden } }",
  "@media (prefers-color-scheme: dark) { .kw-home-trust { opacity: 0 } }",
  "@media print { .kw-home-hero { display: none !important } }",
])("rejects a stylesheet that hides a cue with %s", rule => {
  const html = renderToStaticMarkup(HomePage());
  expect(() => checkPositioning(html, sheet + rule)).toThrow();
});
