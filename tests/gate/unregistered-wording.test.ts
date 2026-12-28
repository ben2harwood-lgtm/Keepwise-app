import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { copyBlocks } from "../../scripts/gate/copy-text.mjs";
import { compare, launchFiles, markdownBlocks, registeredBy, sentences, unregistered } from "../../scripts/gate/unregistered-wording.mjs";

const claim = (wording: string, extra = {}) => ({ id: "CLM-001", status: "pending-ben", wording, ...extra });
const words = (body: string) => copyBlocks("app/x/page.tsx", `export const P = () => <main>${body}</main>;`, { whole: true })
  .flatMap((b: { text: string }) => sentences(b.text));

describe("gate: sentences missing from the claims register", () => {
  it("reads a sentence whole across a link, and keeps separate paragraphs apart", () => {
    expect(words(`<p>Open <Link href="/x">the family settings</Link> on your phone.</p><p>Then choose who can call.</p>`))
      .toEqual(["Open the family settings on your phone.", "Then choose who can call."]);
  });

  it("reads a sentence whole across a phone link, in the page and in the register", () => {
    const line = 'If anyone is in danger or being threatened,\n  call <Tel n="999" /> now.';
    expect(words(`<p>${line}</p><p>Call <Tel n={number} /> for help with money today.</p>`))
      .toEqual(["If anyone is in danger or being threatened, call 999 now.", "Call … for help with money today."]);
    const sentence = "If anyone is in danger or being threatened, call 999 now.";
    expect(registeredBy([{ status: "approved", wording: line }])(sentence)).toBe(true);
    expect(registeredBy([{ status: "withdrawn", wording: line }])(sentence)).toBe(false);
  });
  it("leaves out labels, buttons and messages only a developer sees", () => {
    expect(words(`<button>Save changes</button><h2>Your account</h2>`)).toEqual([]);
    expect(copyBlocks("lib/x.ts", `if (a) throw new Error("The payment provider did not answer in time."); console.warn("This is only a log message."); db.query("SELECT id FROM purchases WHERE status = 'paid' AND intent = $1"); s.replace("you have a gift for your own family now", "");`, { whole: true })).toEqual([]);
  });

  it("reads eight words or more without a full stop, joined text and components among words", () => {
    expect(words(`<li>Ask who can see the photos before you post them</li>`)).toHaveLength(1);
    expect(words(`<p>We never store <Term>your messages</Term> on our servers.</p>`)).toEqual(["We never store your messages on our servers."]);
    const blocks = copyBlocks("lib/x.ts", `const a = "We never sell your " + "family data to " + who + ".";\nconst b = ["Nothing here is ever sent.", "It stays on this phone."].join(" ");`, { whole: true });
    expect(blocks.map((b: { text: string }) => b.text)).toEqual(["We never sell your family data to  … .", "Nothing here is ever sent.", "It stays on this phone."]);
  });

  it("finds words in props, conditions and data", () => {
    expect(words(`{open ? "Your plan is saved on this phone." : null}<Note text="Nobody else can see this plan." />`))
      .toEqual(["Your plan is saved on this phone.", "Nobody else can see this plan."]);
  });

  it("leaves out code that a script tag runs, but still reads real wording in the same file and in the script itself", () => {
    const text = (source: string) => copyBlocks("components/Leave.tsx", source, { whole: true }).map((b: { text: string }) => b.text.trim());
    const code = "window.leave=function(e){\nif(e.button||!e.target.closest)return;\nvar a=e.target.closest('a[href^=\"#\"],a[data-leave]');\nif(!a||e.metaKey||e.altKey)return;\nlocation.replace(a?\"/\":${JSON.stringify(TO)});\n};";
    const tag = "<script dangerouslySetInnerHTML={{ __html: script }} />";
    const page = (script: string, use = tag) => `const script = \`${script}\`;\nexport const Leave = () => <>${use}<p>This page leaves nothing in your history.</p></>;`;
    const shown = "This page leaves nothing in your history.";
    expect(text(page(code))).toEqual([shown]);
    expect(text(`export const Leave = () => <><script dangerouslySetInnerHTML={{ __html: \`${code}\` }} /><p>${shown}</p></>;`)).toEqual([shown]);
    // A message that the script shows is wording, and keeps its line.
    const blocks = copyBlocks("components/Leave.tsx", page(`${code}\nalert("Your plan was not saved on this phone.");`), { whole: true });
    expect(blocks[0]).toEqual({ text: "Your plan was not saved on this phone.", line: 7 });
    expect(blocks).toHaveLength(2);
    // The same const shown anywhere else, sent out of the file, or used as data for search engines is still read.
    const words = "Nobody else can see the plan you make here";
    for (const source of [page(words, `${tag}<p>{script}</p>`), `export ${page(words)}`, page(words).replace("const script", "let script"), page(words, "<div dangerouslySetInnerHTML={{ __html: script }} />"),
      page(words, `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: script }} />`), page(words, `${tag}<Note text={script} />`), page(words, "")]) expect(text(source)).toContain(words);
  });

  it("leaves out hidden search words, but not a sentence kept under the same name", () => {
    const text = (source: string) => copyBlocks("lib/x.ts", source, { whole: true }).map((b: { text: string }) => b.text);
    expect(text(`const a = { words: "wifi broadband internet filter block websites bt sky" };`)).toEqual([]);
    expect(text(`const a = { words: "Turn on the filter for every phone at home", intro: "ask who can see the photos before you post them" };`))
      .toEqual(["Turn on the filter for every phone at home", "ask who can see the photos before you post them"]);
  });

  it("reads Markdown by block, with the title and summary, without comments or code", () => {
    const found = markdownBlocks(`---\ntitle: "A calm guide to one new phone."\nslug: x\n---\n\n## Start here with your child\n\n- **Turn it on first.** Then sit down\n  together.\n- Agree one rule tonight.\n\n<Callout\n  title="Do this part before bed."\n/>\n\n{/* Not shown to any reader. */}\n\`\`\`\nnot shown at all here.\n\`\`\`\n`)
      .flatMap((b: { text: string }) => sentences(b.text));
    expect(found).toEqual(["A calm guide to one new phone.", "Do this part before bed.", "Turn it on first.", "Then sit down together.", "Agree one rule tonight."]);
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
  const fresh = async () => (await compare("HEAD", root)).fresh.map((v: { sentence: string }) => v.sentence);
  const run = () => spawnSync(process.execPath, ["scripts/gate/unregistered-wording.mjs", "--base", "HEAD", "--root", root], { encoding: "utf8" });
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "kw-wording-"));
    for (const dir of ["app/shown", "app/hidden", "components", "lib", "content/claims", "content/guides", "content/playbooks", "content/evidence"]) mkdirSync(join(root, dir), { recursive: true });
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
    expect([...unregistered(await launchFiles(root), root).found.values()].map((v) => v.sentence)).toEqual(["An old line nobody registered."]);
  });

  it("lets old lines through and stops a new one until it is registered", async () => {
    expect(await fresh()).toEqual([]);
    page("This line is in the register. This new line is not in it.");
    expect(await fresh()).toEqual(["This new line is not in it."]);
    register("The guide has a registered line.", "This line is in the register.", "This new line is not in it.");
    expect(await fresh()).toEqual([]);
  });

  it("fails the command, not just the count", () => {
    register("The guide has a registered line.", "This line is in the register.");
    page("This line is in the register.");
    expect(run().status).toBe(0);
    page("This new line is not in it.");
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toContain('app/shown/page.tsx:2 "This new line is not in it."');
  });

  it("reads every folder that pages load by name", async () => {
    page("This line is in the register.");
    const extra = [["content/playbooks/two.mdx", "This playbook line is brand new.\n"], ["content/evidence/a.json", `{"unknowns": ["Nobody has measured this yet.", "A second gap we found."]}`]];
    for (const [file, text] of extra) writeFileSync(join(root, file), text);
    expect((await fresh()).sort()).toEqual(["A second gap we found.", "Nobody has measured this yet.", "This playbook line is brand new."]);
    for (const [file] of extra) rmSync(join(root, file));
  });

  it("lets code move and a word become a value, but not a closed page open", async () => {
    writeFileSync(join(root, "app/shown/page.tsx"), `import P2 from "../hidden/page";\nconst n = "nobody";\nexport default function P() { return <main><P2 /><p>An old line {n} registered.</p></main>; }`);
    expect(await fresh()).toEqual([]);
    page("This line is in the register.");
    writeFileSync(join(root, "lib/launch.ts"), `// opened\nexport const isLaunchPath = (path: string) => path === "/shown" || path === "/hidden";`);
    writeFileSync(join(root, "app/hidden/page.tsx"), `export default function P() { return <p>A closed page nobody can open.</p>; }\n`);
    // Modules are cached by path in this process, so ask the command.
    expect(run().stderr).toContain("A closed page nobody can open.");
    git("checkout", "-q", "--", "lib/launch.ts", "app/hidden/page.tsx");
  });

  it("reads the research library only once the research page is open, and then all of it", () => {
    const launch = readFileSync(join(root, "lib/launch.ts"), "utf8");
    page("This line is in the register.");
    mkdirSync(join(root, "content/research/library"), { recursive: true });
    mkdirSync(join(root, "content/research/briefs"), { recursive: true });
    writeFileSync(join(root, "content/research/briefs/b.json"), `{"summary": "This short brief was closed to every reader."}`);
    writeFileSync(join(root, "content/research/library/a.json"), `{"method": "Researchers asked two hundred parents about phones."}`);
    git("add", "."); git("commit", "-qm", "research, closed");
    expect(run().status).toBe(0);
    writeFileSync(join(root, "lib/launch.ts"), `export const isLaunchPath = (path: string) => ["/shown", "/research/topics/x"].includes(path);`);
    mkdirSync(join(root, "app/research/topics/[topic]"), { recursive: true });
    writeFileSync(join(root, "app/research/topics/[topic]/page.tsx"), `export default function P() { return <p>Topic</p>; }`);
    const { stderr } = run();
    expect(stderr).toContain("Researchers asked two hundred parents about phones.");
    expect(stderr).toContain("This short brief was closed to every reader.");
    rmSync(join(root, "app/research"), { recursive: true });
    writeFileSync(join(root, "lib/launch.ts"), launch);
  });

  it("reads a feature page once it is switched on, though its index isn't committed", () => {
    page("This line is in the register.");
    const manifest = (status: string, release: string) => {
      mkdirSync(join(root, "features/lost-phone/ui"), { recursive: true });
      writeFileSync(join(root, "features/lost-phone/manifest.ts"), `export const manifest = { slug: "lost-phone", reviewStatus: "${status}", release: "${release}", limitations: ["We can't ring the phone for you."] };`);
    };
    const index = join(root, "features/_shell/generated-index.ts");
    mkdirSync(join(root, "features/_shell"), { recursive: true });
    writeFileSync(join(root, "features/_shell/.gitignore"), "/generated-index.ts\n/generated-state.ts\n/generated-screens.ts\n");
    manifest("draft", "dark");
    writeFileSync(join(root, "features/lost-phone/ui/index.tsx"), `import { FIRST } from "../words";\nexport default function S() { return <p>{FIRST}</p>; }`);
    writeFileSync(join(root, "features/lost-phone/words.ts"), `export const FIRST = "Lock the phone from another one first.";`);
    git("add", "."); git("commit", "-qm", "a feature, switched off");
    expect(run().status).toBe(0); // Nobody can see it yet.

    manifest("published", "enabled");
    rmSync(index, { force: true }); // As on a fresh checkout.
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toContain("Lock the phone from another one first.");
    expect(stderr).toContain("We can't ring the phone for you.");

    git("add", "."); git("commit", "-qm", "switched on");
    expect(run().status).toBe(0); // Already open on the base.
    writeFileSync(join(root, "features/lost-phone/words.ts"), `export const FIRST = "Then tell your bank about it today.";`);
    rmSync(index, { force: true });
    expect(run().stderr).toContain("Then tell your bank about it today.");
    rmSync(join(root, "features"), { recursive: true });
  });

  it("stops a line whose claim was taken out of the register", async () => {
    page("This line is in the register.");
    register("The guide has a registered line.");
    expect(await fresh()).toEqual(["This line is in the register."]);
  });

  it("stops a line that two claims held between them once one is taken out", async () => {
    page("Open the settings on their phone and then turn on family pairing tonight.");
    register("Open the settings on their phone", "and then turn on family pairing");
    git("add", "."); git("commit", "-qm", "two claims");
    expect(await fresh()).toEqual([]);
    register("Open the settings on their phone");
    expect(await fresh()).toEqual(["Open the settings on their phone and then turn on family pairing tonight."]);
  });
});
