/** A04 J02-5: what our MDX may hold, checked before any of it runs and again in the finished tree. */
import { expect, it } from "vitest";
import { compileMdxBody, mdxTree } from "../scripts/generate-mdx.mjs";

const tree = async (source: string) => mdxTree(await compileMdxBody(source));

it("accepts the Markdown and JSX our content uses", async () => {
  const source = "## Heading\n\nSome **bold** and *em* text with [a link](/guides/tablets), [another](https://example.org/) and [mail](mailto:help@example.org).\n\n- one\n- two\n\n> quote\n\n| A | B |\n| - | - |\n| c | d |\n\nUpdated <time dateTime=\"2026-12-01\">1 December</time>.\n";
  await expect(tree(source)).resolves.toBeTruthy();
});

it.each([
  ["an expression", "Hello {1 + 1}"],
  ["an expression that runs code", "{globalThis.ran = true}"],
  ["a JSX attribute expression", '<time dateTime={"2026"}>x</time>'],
  ["a spread attribute", "<time {...{ dateTime: 'x' }}>x</time>"],
  ["a JSX element we do not use", "<script>alert(1)</script>"],
  ["a component", "<Callout>Hi</Callout>"],
  ["an event attribute", '<time onClick="alert(1)">x</time>'],
  ["a style attribute", '<abbr style="color:red" title="x">x</abbr>'],
  ["a javascript: link", "[x](javascript:alert(1))"],
  ["a plain http link", "[x](http://example.org/)"],
  ["a protocol-relative link", "[x](//example.org/)"],
  ["a data: image", "![x](data:image/png;base64,AAAA)"],
])("refuses %s", async (_, source) => {
  (globalThis as { ran?: boolean }).ran = false;
  await expect(tree(source)).rejects.toThrow();
  expect((globalThis as { ran?: boolean }).ran).toBe(false);
});
