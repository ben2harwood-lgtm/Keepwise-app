import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RootLayout from "../../app/layout";
import { STORE_APP_MARKER } from "../../lib/store-app";

// Dry run 28 Dec: in the iPhone app the site's pages sat under the status bar, because the site's viewport didn't
// cover the safe areas, so store-app.css's env(safe-area-inset-top) padding was always 0. The app's own bundled pages
// say viewport-fit=cover. The site says it only inside the app, so browsers keep the viewport they have now.
// The server's viewport tag is in the head before the early script runs, but on hydration Next renders the viewport
// tag again and React adds it as a new, later tag (seen on the simulator), and the last tag wins. So every viewport
// tag the page gets, then or later, covers the safe areas.
type Meta = { name: string; content: string; setAttribute(name: string, value: string): void };
function meta(name: string, content: string): Meta {
  return { name, content, setAttribute(attribute, value) { if (attribute === "content") this.content = value; } };
}

function run(userAgent: string, content = "width=device-width, initial-scale=1") {
  const html = renderToStaticMarkup(RootLayout({ children: "page content" }));
  const script = html.split("<body")[0].match(/<script[^>]*>([^<]*kw-store-app[^<]*)<\/script>/)?.[1];
  expect(script).toBeTruthy();
  const head = [meta("viewport", content), meta("description", "width=device-width")];
  let observer: ((changes: { addedNodes: Meta[] }[]) => void) | undefined;
  const documentElement = { classList: { add() {} }, setAttribute() {}, style: { getPropertyValue: () => "" } };
  const document = {
    documentElement,
    head: {},
    querySelector: (selector: string) => selector === 'meta[name="viewport"]' ? head[0] : null,
    querySelectorAll: (selector: string) => selector === 'meta[name="viewport"]' ? head.filter((m) => m.name === "viewport") : [],
  };
  class MutationObserver {
    constructor(callback: typeof observer) { observer = callback; }
    observe(target: unknown, options: { childList?: boolean }) { expect(target).toBe(document.head); expect(options.childList).toBe(true); }
  }
  runInNewContext(script!, { navigator: { userAgent }, document, MutationObserver });
  // Hydration: React adds the viewport tag again, after the first.
  const later = meta("viewport", "width=device-width, initial-scale=1");
  head.push(later);
  observer?.([{ addedNodes: [later] }]);
  return { first: head[0].content, later: later.content, other: head[1].content };
}

it("covers the safe areas in the iPhone and Android apps, so the status bar never sits over a site page", () => {
  for (const app of [STORE_APP_MARKER + "1 (ios)", STORE_APP_MARKER + "1 (android)"]) {
    const cover = "width=device-width, initial-scale=1, viewport-fit=cover";
    expect(run(app)).toEqual({ first: cover, later: cover, other: "width=device-width" });
    // Never twice.
    expect(run(app, cover).first).toBe(cover);
  }
});

it("leaves the viewport alone in a browser", () => {
  expect(run("Mozilla/5.0 Safari")).toEqual({
    first: "width=device-width, initial-scale=1", later: "width=device-width, initial-scale=1", other: "width=device-width",
  });
});
