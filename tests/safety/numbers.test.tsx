import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it } from "vitest";
import { metadata } from "../../app/layout";
import { AdultHelp } from "../../components/academy/AdultHelp";
import { ChildHelp } from "../../components/academy/ChildHelp";
import { SomethingReal } from "../../components/academy/SomethingReal";
import { mdxComponents } from "../../components/Mdx";
import { Numbers } from "../../components/safety/Dial";

/** Every full phone number outside a link. */
const loose = (html: string) => html.replace(/<a\b[^>]*>.*?<\/a>/g, "").replace(/<[^>]+>/g, " ").match(/\b0\d{2,4}(?: \d{2,4}){1,3}\b|\b116 123\b/g) ?? [];

it("turns off the iPhone's own number links, which rewrite the page before React starts", () => {
  expect(metadata.formatDetection).toEqual({ telephone: false });
});

it("makes each full number dial, keeping every word, and leaves short numbers and links alone", () => {
  const line = "Call 0300 426 0101 from elsewhere, or 116 123. Not 999, 101 or 159. In May 2026 it cost £0800 11112.";
  const html = render(<Numbers>{line}</Numbers>);
  expect(html).toBe('Call <a href="tel:03004260101">0300 426 0101</a> from elsewhere, or <a href="tel:116123">116 123</a>. Not 999, 101 or 159. In May 2026 it cost £0800 11112.');
  const P = mdxComponents.p;
  const mixed = render(<P><strong>0808 800 5000</strong>, or <a href="tel:08001111">0800 1111</a></P>);
  expect(mixed).toBe('<p><strong><a href="tel:08088005000">0808 800 5000</a></strong>, or <a href="tel:08001111">0800 1111</a></p>');
});

it("leaves no plain number in the academy's help", () => {
  for (const page of [<AdultHelp young />, <ChildHelp />, <ChildHelp younger />, <SomethingReal />]) {
    const html = render(page);
    expect(html).toContain('href="tel:08001111"');
    expect(loose(html)).toEqual([]);
  }
});
