import { readFileSync } from "node:fs";
import React, { type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SiteHeader } from "../components/SiteHeader";
import { SiteMenu } from "../components/SiteMenu";

// The phone "Menu" (testers, 23 Dec): Escape didn't close it, and at 320 x 256 (a laptop at 400% zoom) its lower half,
// Emergency included, sat below the screen with no way to scroll to it.
describe("the phone menu", () => {
  const details = () => SiteMenu({ children: null }) as ReactElement<{ onKeyDown: (e: unknown) => void }>;
  const press = (key: string, open = true) => {
    const focus = vi.fn();
    const menu = { open, querySelector: vi.fn(() => ({ focus })) };
    const event = { key, currentTarget: menu, preventDefault: vi.fn() };
    details().props.onKeyDown(event);
    return { menu, focus, event };
  };

  it("is still one native disclosure with every shared link", () => {
    const html = renderToStaticMarkup(<SiteHeader />);
    expect(html).toMatch(/<details class="site-menu"><summary>Menu<\/summary>[\s\S]*>Emergency<\/a>[\s\S]*<\/details>/);
  });

  it("closes with Escape and puts focus back on Menu", () => {
    const { menu, focus, event } = press("Escape");
    expect(menu.open).toBe(false);
    expect(focus).toHaveBeenCalled();
    expect(event.preventDefault).toHaveBeenCalled();
    expect(press("Enter").menu.open).toBe(true);
    expect(press("Escape", false).event.preventDefault).not.toHaveBeenCalled();
  });

  it("scrolls inside itself when the screen is shorter than its links", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const open = css.match(/\.site-menu\[open\] > \.nav \{[^}]*\}/)?.[0] ?? "";
    expect(open).toMatch(/max-height: calc\(100dvh - 96px\)/);
    expect(open).toMatch(/overflow-y: auto/);
  });
});
