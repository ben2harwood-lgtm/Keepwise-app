import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import RootLayout from "../../app/layout";
import { serve as middleware } from "../../middleware";
import { isLaunchPath } from "@/lib/launch";
import { isStoreAppBlockedPath } from "@/lib/store-app";
import { affectedRoutes } from "../../scripts/gate/routes.mjs";
import { COURSE_OPEN } from "../helpers/switch-state";

const app = "Mobile KeepWiseApp/1 (ios)";
const web = "Mobile Safari";
const request = (ua: string, path = "/app/learn") => middleware(new NextRequest("https://keepwise.uk" + path,
  { headers: { "user-agent": ua, rsc: "1" } }));

afterEach(() => vi.unstubAllEnvs());

it.each(["r0", "r1"])("keeps Learn app-only and uncached in %s, without releasing other routes", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  for (const ua of [app, web]) {
    const response = request(ua);
    expect(response.status).toBe(ua === app ? 200 : 404);
    expect(response.headers.get("vary")).toContain("User-Agent");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(request(ua, "/app/learn/extra").status).toBe(404);
    // The course opens with its LAUNCH_PENDING line, on r1 only and in the app and on the web alike.
    expect(request(ua, "/course/a-source-can-exist").status).toBe(release === "r1" && COURSE_OPEN ? 200 : 404);
    expect(request(ua, "/research").status).toBe(404);
  }
});

it("allows web preview with indexing off and still blocks purchases in the app", () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect(request(web).status).toBe(200);
  expect(request(web).headers.get("x-robots-tag")).toContain("noindex");
  expect(request(app, "/gift").status).toBe(404);
});

it.each([app, "KeepWiseApp/1 (android)", web])("selects the app shell before paint for %s", userAgent => {
  const html = renderToStaticMarkup(RootLayout({ children: "content" }));
  const script = html.split("<body")[0].match(/<script[^>]*>([^<]*kw-store-app[^<]*)<\/script>/)![1];
  const setAttribute = vi.fn();
  runInNewContext(script, { navigator: { userAgent }, document: { documentElement: { classList: { add: vi.fn() }, setAttribute } } });
  if (userAgent === web) expect(setAttribute).not.toHaveBeenCalled();
  else expect(setAttribute).toHaveBeenCalledWith("data-app", "1");
  const css = readFileSync("app/store-app.css", "utf8");
  expect(css).toMatch(/html\[data-app="1"\] :is\(\.site-header, \.footer[^{}]*\{\s*display: none/);
});

it("keeps launch pages available to the app except for buying routes", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  const { routes, missingSamples } = affectedRoutes("all");
  expect(missingSamples).toEqual([]);
  for (const path of routes.filter(isLaunchPath)) {
    expect(request(app, path).status, path).toBe(isStoreAppBlockedPath(path) ? 404 : 200);
  }
});

it("keeps 44px tap targets in the app, and lifts the minimum only from card links that are always taller", () => {
  const css = readFileSync("app/store-app.css", "utf8");
  // Every link, button, summary, field and control label keeps the 44px minimum.
  expect(css).toMatch(/html\[data-app="1"\] :where\(a\[href\], button, summary, select, input:not\(\[type=hidden\]\), label:has\(input\)\) \{\s*min-height: 44px;\s*min-width: 44px;/);
  // Only these card links lose it (WebKit keeps stale grid rows after the window narrows when grid items that are
  // flex or grid links have a minimum height). Each is far taller than 44px from its own padding and content.
  const lifted = [...css.matchAll(/([^{}]+)\{\s*min-height: auto;\s*\}/g)].map((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim());
  expect(lifted).toEqual(['html[data-app="1"] :is(a.kw-b-door, .app-learn a.learn-row)']);
  const learn = readFileSync("app/app/learn/learn.css", "utf8");
  expect(learn).toMatch(/\.app-learn \.learn-row \{\s*min-height: 56px;\s*padding: 12px 14px;/);
  // The course card is a plain box, and its title link covers all of it, so the box has no link of its own to lift.
  expect(learn).toMatch(/\.app-learn \.learn-course \{\s*position: relative;\s*display: grid;\s*gap: 10px;\s*padding: 18px;/);
  expect(learn).toMatch(/\.learn-course h2 a::after \{\s*content: "";\s*position: absolute;\s*inset: 0;/);
  expect(readFileSync("app/app/learn/Learn.tsx", "utf8")).toContain('<div className="learn-course">');
  expect(readFileSync("app/glass.css", "utf8")).toMatch(/\.kw-b-door \{[^}]*padding: 28px 28px 26px;/);
  const tools = readFileSync("components/free-tools/FreeTools.module.css", "utf8");
  expect(tools).toMatch(/:global\(html\[data-app="1"\]\) \.choice,\s*:global\(html\[data-app="1"\]\) \.field \{\s*min-height: auto;\s*\}/);
  expect(tools).toMatch(/\.choice \{[^}]*padding: var\(--kw-space-3\);/);
});
