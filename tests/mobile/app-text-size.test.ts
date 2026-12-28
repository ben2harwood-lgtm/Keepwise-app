import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import postcss from "postcss";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RootLayout from "../../app/layout";
import { STORE_APP_MARKER } from "../../lib/store-app";
const appTextSize = createRequire(import.meta.url)("../../lib/postcss/app-text-size.cjs");

// Helper three (28 Dec): inside the apps the site follows the phone's text size; the website itself is unchanged.

const sheets = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return name === "node_modules" ? [] : sheets(path);
  return name.endsWith(".css") ? [path] : [];
});
const siteSheets = [...sheets("app"), ...sheets("components")];
const APP_ONLY = /^(?::where\(html\[data-app="1"\]\) |(?:html|:root):where\(\[data-app="1"\]\))/;

const withTwins = (css: string, from: string) => postcss([appTextSize()]).process(css, { from }).root;

describe("the app-only text size rules (lib/postcss/app-text-size.cjs)", () => {
  it("leave every site style sheet exactly as it was for the web", () => {
    expect(siteSheets.length).toBeGreaterThan(20);
    let twins = 0;
    for (const file of siteSheets) {
      const css = readFileSync(file, "utf8");
      const root = withTwins(css, file);
      root.walkRules((rule) => {
        if (!rule.selectors.every((selector) => APP_ONLY.test(selector))) return;
        twins++;
        rule.remove();
      });
      // With the app-only twins taken out, the sheet is the same, byte for byte.
      expect(root.toString(), file).toBe(postcss.parse(css, { from: file }).toString());
    }
    expect(twins).toBeGreaterThan(100);
  });

  it("only add rules that need html[data-app=\"1\"], with the same specificity as the rule they follow", () => {
    for (const file of siteSheets) {
      const root = withTwins(readFileSync(file, "utf8"), file);
      root.walkRules((rule) => {
        const previous = rule.prev();
        if (!rule.selectors.some((selector) => selector.includes(':where(html[data-app="1"])') || selector.includes(':where([data-app="1"])'))) return;
        if (!(previous?.type === "rule")) return;
        expect(rule.selectors.every((selector) => APP_ONLY.test(selector)), `${file}: ${rule.selector}`).toBe(true);
        expect(rule.selectors.length).toBe(previous.selectors.length);
        rule.walkDecls((decl) => expect(decl.value, `${file}: ${rule.selector}`).toContain("var(--kw-type-scale, 1)"));
      });
    }
  });

  it("scale text in px, cap large text and leave em, keywords and variables alone", () => {
    const { appValue, appSelector } = appTextSize;
    expect(appValue("font-size", "14px")).toBe("calc(14px * var(--kw-type-scale, 1))");
    expect(appValue("font-size", "0.9375rem")).toBeNull(); // rem already follows the root
    expect(appValue("font-size", "1.2em")).toBeNull();
    expect(appValue("font-size", "var(--kw-text-small)")).toBeNull();
    expect(appValue("font-size", "inherit")).toBeNull();
    expect(appValue("font-size", "30px")).toBe(
      "min(calc(30px * var(--kw-type-scale, 1)), max(calc(calc(30px * var(--kw-type-scale, 1)) / var(--kw-type-scale, 1)), 13vw, 1.0625rem))");
    expect(appValue("--kw-text-title-2", "1.75rem")).toBe("min(1.75rem, max(calc(1.75rem / var(--kw-type-scale, 1)), 13vw, 1.0625rem))");
    expect(appValue("--kw-text-body", "1.0625rem")).toBeNull();
    expect(appValue("font", "650 16px/1 var(--font-sans)")).toBe("650 calc(16px * var(--kw-type-scale, 1))/1 var(--font-sans)");
    expect(appValue("letter-spacing", "2px")).toBeNull();
    // Line heights grow with the scale and are never capped, so a line is never shorter than its text (review, 28 Dec).
    expect(appValue("line-height", "44px")).toBe("calc(44px * var(--kw-type-scale, 1))");
    expect(appValue("line-height", "20px")).toBe("calc(20px * var(--kw-type-scale, 1))");
    expect(appValue("line-height", "1.3")).toBeNull();
    expect(appValue("font", "400 20px/32px Newsreader")).toBe(
      "400 calc(20px * var(--kw-type-scale, 1))/calc(32px * var(--kw-type-scale, 1)) Newsreader");
    expect(appValue("font", "400 30px/40px Newsreader")).toBe(
      "400 min(calc(30px * var(--kw-type-scale, 1)), max(calc(calc(30px * var(--kw-type-scale, 1)) / var(--kw-type-scale, 1)), 13vw, 1.0625rem))/calc(40px * var(--kw-type-scale, 1)) Newsreader");
    expect(appSelector("html")).toBe('html:where([data-app="1"])');
    expect(appSelector(":root")).toBe(':root:where([data-app="1"])');
    expect(appSelector(".a > .b::before")).toBe(':where(html[data-app="1"]) .a > .b::before');
  });

  it("are in the build, with the root, the text tokens, the tab bar, the Learn switch and the inline emergency lede", () => {
    expect(readFileSync("postcss.config.mjs", "utf8")).toContain("./lib/postcss/app-text-size.cjs");
    const brand = withTwins(readFileSync("app/brand.css", "utf8"), "app/brand.css").toString();
    expect(brand).toContain('html:where([data-app="1"]) {\n  font-size: calc(17px * var(--kw-type-scale, 1));');
    const tokens = withTwins(readFileSync("app/tokens.css", "utf8"), "app/tokens.css").toString();
    for (const token of ["hero", "display-xl", "display", "title-1", "title-2"]) {
      expect(tokens).toMatch(new RegExp(`--kw-text-${token}: min\\(`));
    }
    const store = readFileSync("app/store-app.css", "utf8");
    expect(store).toContain('html[data-app="1"] .app-tabs a {\n  font-size: calc(.7rem / var(--kw-type-scale, 1));');
    expect(store).toContain('html[data-app="1"] .page-lede[style*="font-size"] {\n  font-size: calc(19px * var(--kw-type-scale, 1)) !important;');
    expect(store).toContain('html[data-app="1"] {\n  overflow-x: clip;');
    // Android sets --kw-type-scale natively (TextSize.java), so nothing measures the WebView's own zoom any more,
    // and the home page's picture keeps the web's rem sizes (none set here, so iPad text isn't made smaller).
    expect(store).not.toContain("--kw-text-zoom");
    expect(store).not.toMatch(/kw-home-phone__frame[^{]*\{[^}]*font-size/);
    expect(store).toContain('html[data-app="1"] .kw-home-phone__time {\n  white-space: nowrap;');
    expect(readFileSync("app/app/learn/learn.css", "utf8")).toContain(
      'html[data-app="1"] .learn-switch button {\n  font-size: calc(.875rem / var(--kw-type-scale, 1));');
  });
});

describe("the first paint script measures the phone's text size in the iPhone app only, and keeps a native value", () => {
  const html = renderToStaticMarkup(RootLayout({ children: "page content" }));
  const script = html.split("<body")[0].match(/<script[^>]*>([^<]*kw-store-app[^<]*)<\/script>/)?.[1];

  function run(userAgent: string, body: string | null, native?: string) {
    const set: Record<string, string> = native === undefined ? {} : { "--kw-type-scale": native };
    const listeners: string[] = [];
    const root = {
      classList: { add() {} }, setAttribute() {}, appendChild() {},
      style: {
        setProperty: (name: string, value: string) => { set[name] = value; },
        getPropertyValue: (name: string) => set[name] ?? "",
      },
    };
    runInNewContext(script!, {
      navigator: { userAgent },
      document: {
        documentElement: root,
        createElement: () => ({ style: {}, remove() {} }),
        addEventListener: (name: string) => listeners.push(name),
      },
      addEventListener: (name: string) => listeners.push(name),
      getComputedStyle: () => ({ fontSize: body }),
      ...(body === null ? {} : { CSS: { supports: (property: string, value: string) => property === "font" && value === "-apple-system-body" } }),
    });
    return { set, listeners };
  }

  it("is part of the app-only branch", () => {
    expect(script).toContain("-apple-system-body");
    expect(script!.indexOf("-apple-system-body")).toBeGreaterThan(script!.indexOf("navigator.userAgent.includes"));
  });

  it("sets nothing on the web", () => {
    expect(run("Mozilla/5.0 Safari", "17px").set).toEqual({});
  });

  it("sets the scale from -apple-system-body in the iPhone app, and reads it again when the page comes back", () => {
    expect(run(`${STORE_APP_MARKER}1 (ios)`, "17px").set).toEqual({ "--kw-type-scale": "1" });
    const largest = run(`${STORE_APP_MARKER}1 (ios)`, "53px");
    expect(largest.set).toEqual({ "--kw-type-scale": "3.118" });
    expect(largest.listeners).toEqual(["pageshow", "visibilitychange"]);
    expect(run(`${STORE_APP_MARKER}1 (ios)`, "14px").set).toEqual({ "--kw-type-scale": "0.824" });
  });

  it("keeps the value the Android app sets natively, and never measures there", () => {
    expect(run(`${STORE_APP_MARKER}1 (android)`, null, "2")).toEqual({ set: { "--kw-type-scale": "2" }, listeners: [] });
    expect(run(`${STORE_APP_MARKER}1 (android)`, null)).toEqual({ set: {}, listeners: [] });
  });

  it("keeps a value set natively before it ran, even where it could measure", () => {
    expect(run(`${STORE_APP_MARKER}1 (ios)`, "53px", "1.5")).toEqual({ set: { "--kw-type-scale": "1.5" }, listeners: [] });
  });

  it("on Android touches nothing but the app markers", () => {
    const add = vi.fn();
    expect(() => runInNewContext(script!, {
      navigator: { userAgent: `${STORE_APP_MARKER}1 (android)` },
      document: { documentElement: { classList: { add } } }, addEventListener() {},
    })).not.toThrow();
    expect(add).toHaveBeenCalledWith("kw-store-app");
  });
});
