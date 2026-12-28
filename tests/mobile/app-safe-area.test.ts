import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RootLayout from "../../app/layout";
import { STORE_APP_MARKER } from "../../lib/store-app";

// Dry run 28 Dec: in the iPhone app the site's pages sat under the status bar, because the site's viewport didn't
// cover the safe areas, so store-app.css's env(safe-area-inset-top) padding was always 0. The app's own bundled pages
// say viewport-fit=cover. The site says it only inside the app, so browsers keep the viewport they have now. WebKit
// ignores a viewport-fit change to the existing tag (seen on the simulator), so the tag is replaced with a new one.
function run(userAgent: string, content = "width=device-width, initial-scale=1") {
  const html = renderToStaticMarkup(RootLayout({ children: "page content" }));
  const script = html.split("<body")[0].match(/<script[^>]*>([^<]*kw-store-app[^<]*)<\/script>/)?.[1];
  expect(script).toBeTruthy();
  let shown = { content };
  const meta = { content, cloneNode: () => ({ content }), replaceWith(next: { content: string }) { shown = next; } };
  const documentElement = { classList: { add() {} }, setAttribute() {} };
  const document = { documentElement, querySelector: (selector: string) => selector === 'meta[name="viewport"]' ? meta : null };
  runInNewContext(script!, { navigator: { userAgent }, document });
  return shown.content;
}

it("covers the safe areas in the iPhone and Android apps, so the status bar never sits over a site page", () => {
  for (const app of [STORE_APP_MARKER + "1 (ios)", STORE_APP_MARKER + "1 (android)"]) {
    expect(run(app)).toBe("width=device-width, initial-scale=1, viewport-fit=cover");
    // Never twice.
    expect(run(app, "width=device-width, initial-scale=1, viewport-fit=cover")).toBe("width=device-width, initial-scale=1, viewport-fit=cover");
  }
});

it("leaves the viewport alone in a browser", () => {
  expect(run("Mozilla/5.0 Safari")).toBe("width=device-width, initial-scale=1");
});
