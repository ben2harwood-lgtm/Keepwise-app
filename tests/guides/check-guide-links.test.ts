import { expect, it } from "vitest";
import { parseGuideLinks } from "../../scripts/content/check-guide-links.mjs";

it("reads only sourceLinks URLs from guide frontmatter, preserving queries and fragments", () => {
  const guide = `---
title: "An example guide"
url: https://example.org/other
sourceLinks:
  - title: "First: a source"
    url: "https://example.org/article?lang=en&view=full#section"
  - { url: 'https://example.org/help', title: Help }
---
[Another link](https://example.org/body)
url: "https://example.org/also-in-body"
`;
  expect(parseGuideLinks(guide)).toEqual([
    "https://example.org/article?lang=en&view=full#section",
    "https://example.org/help",
  ]);
});

it("reports missing or malformed source lists instead of silently omitting a guide", () => {
  expect(() => parseGuideLinks("---\ntitle: Example\n---")).toThrow(/sourceLinks/);
  expect(() => parseGuideLinks("---\nsourceLinks: [{ title: Example }]\n---")).toThrow(/sourceLinks/);
});
