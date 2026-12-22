import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { copyBlocks } from "../../scripts/gate/copy-text.mjs";
import { launchFiles, markdownBlocks, registeredBy, sentences, unregistered, withBase } from "../../scripts/gate/unregistered-wording.mjs";

const claim = (wording: string, extra = {}) => ({ id: "CLM-001", status: "pending-ben", wording, ...extra });
const words = (body: string) => copyBlocks("app/x/page.tsx", `export const P = () => <main>${body}</main>;`, { whole: true })
  .flatMap((b: { text: string }) => sentences(b.text));

describe("gate: sentences missing from the claims register", () => {
  it("reads a sentence whole across a link, and keeps separate paragraphs apart", () => {
    expect(words(`<p>Open <Link href="/x">the family settings</Link> on your phone.</p><p>Then choose who can call.</p>`))
      .toEqual(["Open the family settings on your phone.", "Then choose who can call."]);
  });

  it("leaves out labels, buttons and messages only a developer sees", () => {
    expect(words(`<button>Save changes</button><h2>Your account</h2>`)).toEqual([]);
    expect(copyBlocks("lib/x.ts", `if (a) throw new Error("The payment provider did not answer in time."); console.warn("This is only a log message.");`, { whole: true })).toEqual([]);
  });

  it("finds words in props, conditions and data", () => {
    expect(words(`{open ? "Your plan is saved on this phone." : null}<Note text="Nobody else can see this plan." />`))
      .toEqual(["Your plan is saved on this phone.", "Nobody else can see this plan."]);
  });

  it("reads Markdown by block, with the title and summary, without comments or code", () => {
    const found = markdownBlocks(`---\ntitle: "A calm guide to one new phone."\nslug: x\n---\n\n## Start here with your child\n\n- **Turn it on first.** Then sit down\n  together.\n- Agree one rule tonight.\n\n{/* Not shown to any reader. */}\n\`\`\`\nnot shown at all here.\n\`\`\`\n`)
      .flatMap((b: { text: string }) => sentences(b.text));
    expect(found).toEqual(["A calm guide to one new phone.", "Turn it on first.", "Then sit down together.", "Agree one rule tonight."]);
  });

  it("counts a sentence as registered whatever its status, unless the claim is withdrawn", () => {
    expect(registeredBy([claim("Open **Settings**, then choose Family.")])("Open Settings, then choose Family.")).toBe(true);
    expect(registeredBy([claim("Other words here.", { lines: ["Open Settings, then choose Family."] })])("Open Settings, then choose Family.")).toBe(true);
    expect(registeredBy([claim("Open Settings, then choose Family.", { status: "withdrawn" })])("Open Settings, then choose Family.")).toBe(false);
  });

  it("doesn't let a short registered phrase cover a longer sentence", () => {
    const registered = registeredBy([claim("your child is ready"), claim("on their phone")]);
    expect(registered("Buy the biggest phone you can when your child is ready.")).toBe(false);
  });
});

describe("gate: comparing with the main branch", () => {
  let root = "";
  const git = (...args: string[]) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.test", ...args]);
  const page = (text: string) => writeFileSync(join(root, "app/shown/page.tsx"), `import { Note } from "@/components/Note";\nexport default function P() { return <main><p>${text}</p><Note /></main>; }`);
  const register = (...wording: string[]) => writeFileSync(join(root, "content/claims/register.json"), JSON.stringify({ claims: wording.map((w) => claim(w)) }));
  const fresh = async () => {
    const [head, base] = [await unregistered(root), await withBase("HEAD", unregistered, root)];
    return [...head.found].filter(([key]) => !base.found.has(key)).map(([, v]) => v.sentence);
  };
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "kw-wording-"));
    for (const dir of ["app/shown", "app/hidden", "components", "lib", "content/claims", "content/guides"]) mkdirSync(join(root, dir), { recursive: true });
    cpSync("tsconfig.json", join(root, "tsconfig.json"));
    writeFileSync(join(root, "lib/launch.ts"), `export const isLaunchPath = (path: string) => path === "/shown";`);
    writeFileSync(join(root, "components/Note.tsx"), `export const Note = () => <p>An old line nobody registered.</p>;`);
    writeFileSync(join(root, "app/hidden/page.tsx"), `export default function P() { return <p>A closed page nobody can open.</p>; }`);
    writeFileSync(join(root, "content/guides/one.mdx"), "The guide has a registered line.\n");
    register("The guide has a registered line.", "This line is in the register.");
    page("This line is in the register.");
    git("init", "-q"); git("add", "."); git("commit", "-qm", "base");
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("reads launch pages, what they import and the guides, but not closed pages", async () => {
    expect(await launchFiles(root)).toEqual(["app/shown/page.tsx", "components/Note.tsx", "content/guides/one.mdx"]);
    expect([...(await unregistered(root)).found.values()].map((v) => v.sentence)).toEqual(["An old line nobody registered."]);
  });

  it("lets old lines through and stops a new one until it is registered", async () => {
    expect(await fresh()).toEqual([]);
    page("This line is in the register. This new line is not in it.");
    expect(await fresh()).toEqual(["This new line is not in it."]);
    register("The guide has a registered line.", "This line is in the register.", "This new line is not in it.");
    expect(await fresh()).toEqual([]);
  });

  it("stops a line whose claim was taken out of the register", async () => {
    page("This line is in the register.");
    register("The guide has a registered line.");
    expect(await fresh()).toEqual(["This line is in the register."]);
  });
});
