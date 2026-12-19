import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RootLayout from "../../app/layout";
import { STORE_APP_MARKER } from "../../lib/store-app";

it("marks store WebViews before any offer can paint, even before native onPageLoaded", () => {
  const html = renderToStaticMarkup(RootLayout({ children: "page content" }));
  const script = html.split("<body")[0].match(/<script[^>]*>([^<]*kw-store-app[^<]*)<\/script>/)?.[1];
  expect(script).toBeTruthy();
  for (const userAgent of ["Safari", STORE_APP_MARKER + "1 (android)", STORE_APP_MARKER + "1 (ios)"]) {
    const add = vi.fn();
    runInNewContext(script!, { navigator: { userAgent }, document: { documentElement: { classList: { add } } } });
    if (userAgent === "Safari") expect(add).not.toHaveBeenCalled();
    else expect(add).toHaveBeenCalledWith("kw-store-app");
  }
  expect(readFileSync("app/globals.css", "utf8")).toContain(".kw-store-app [data-kw-buy] { display: none !important; }");
});
