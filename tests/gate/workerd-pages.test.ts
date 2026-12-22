// The workerd gate (scripts/gate/workerd-pages.mjs) runs on the Worker bundle in the Cloudflare bundle workflow.
// These check its page list, its member text and its leak check without a build.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { leaks, memberPages, memberText } from "../../scripts/gate/workerd-pages.mjs";
import contentDocs from "../../lib/content.generated.mjs";

describe("workerd gate", () => {
  it("has member text from every kind of legacy library article", async () => {
    const text = await memberText();
    for (const type of ["platform", "ageband", "playbook", "module", "conversation", "currency"]) {
      const docs = contentDocs.filter((doc) => doc.data.type === type);
      expect(docs.length, type).toBeGreaterThan(0);
      for (const doc of docs) {
        const plain = doc.body.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\*\*|__|`|\*/g, "");
        expect(text.some((line: string) => plain.includes(line.slice(0, 30))), doc.file).toBe(true);
      }
    }
  });

  it("lists the off-list article pages only when the build serves them", async () => {
    const pages = await memberPages();
    expect([...pages.keys()].filter((path) => /^\/library\/(?:age|playbooks|conversations)\b/.test(path))).toEqual([]);
    for (const [path, page] of pages) if (/^\/library\/(?:courses|tools|practice|platforms)\/./.test(path)) expect(page.marker, path).toBeTruthy();
  });

  it("finds member text in a non-member's response however it ends", () => {
    const markers = ["A line of member text that nobody else may see."];
    const body = (end: string) => `<main><p>A line of member text that nobody else may see.</p></main><script>${end}</script>`;
    const redirect = { html: body('$RX("B:0","NEXT_REDIRECT;replace;/library;307;")'), heading: "" };
    const notFound = { html: body('$RX("B:0","NEXT_HTTP_ERROR_FALLBACK;404")'), heading: "" };
    const payload = { html: '<script>self.__next_f.push([1,"{\\"children\\":\\"A line of member text that nobody else may see.\\"}"])</script>', heading: "" };
    for (const page of [redirect, notFound, payload]) expect(leaks(page, { markers })).toEqual([expect.stringContaining("shows member text")]);
    expect(leaks({ html: "<p>Sign in</p>", heading: "Your family dashboard" }, { markers })).toEqual(["shows the member dashboard"]);
    expect(leaks({ html: "<p>Sign in</p>", heading: "Sign in" }, { markers })).toEqual([]);
  });

  it("runs the leak check on every non-member response, not only those answering 200", () => {
    const source = readFileSync("scripts/gate/workerd-pages.mjs", "utf8");
    const call = source.indexOf("for (const problem of leaks(page");
    expect(call).toBeGreaterThan(0);
    const branch = source.slice(source.lastIndexOf("} else", call), call);
    expect(branch).toMatch(/^\} else \{/);
    expect(branch).not.toMatch(/outcome/);
  });
});
