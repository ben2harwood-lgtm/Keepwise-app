/** A03 J02-3 and A04 J02-4: which content/ files the build serves, and what each may claim to be. */
import { expect, it } from "vitest";
import { collectMdx, servedDoc } from "../scripts/generate-mdx.mjs";

const published = new Set(["content/playbooks/first-phone.mdx"]);

it("serves a guide only when it is published or has no status", () => {
  expect(servedDoc("content/guides/a.mdx", { type: "guide" }, published)).toBe(true);
  expect(servedDoc("content/guides/a.mdx", { type: "guide", status: "published" }, published)).toBe(true);
  for (const status of ["draft", "held", "review", "", "Published"]) {
    expect(servedDoc("content/guides/a.mdx", { type: "guide", status }, published), status).toBe(false);
  }
});

it("stops the build when a served file's type does not match its folder", () => {
  // A member playbook labelled as a guide would be published whole on the free site.
  expect(() => servedDoc("content/playbooks/first-phone.mdx", { type: "guide" }, published)).toThrow(/does not match its folder/);
  // A guide labelled as anything else would land in the member library.
  for (const type of ["playbook", "platform", undefined]) {
    expect(() => servedDoc("content/guides/a.mdx", { type }, published)).toThrow(/does not match its folder/);
  }
  // A held file is not served, so its frontmatter cannot publish it either way.
  expect(servedDoc("content/playbooks/held.mdx", { type: "guide" }, published)).toBe(false);
  expect(servedDoc("content/guides/a.mdx", { type: "playbook", status: "draft" }, published)).toBe(false);
  expect(servedDoc("content/playbooks/first-phone.mdx", { type: "playbook" }, published)).toBe(true);
});

it("the documents the build serves are all published, and guides only come from content/guides", async () => {
  const { docs } = await collectMdx({ check: true });
  expect(docs.length).toBeGreaterThan(0);
  for (const doc of docs) {
    expect(doc.file.startsWith("content/guides/"), doc.file).toBe(doc.data.type === "guide");
    if (doc.file.startsWith("content/guides/")) expect([undefined, "published"], doc.file).toContain(doc.data.status);
  }
});
