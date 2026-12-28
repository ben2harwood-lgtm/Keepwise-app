import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Every file and print control goes through lib/files/output (brief A8), so the apps can hide or route it.
const files = execSync("git ls-files app components features lib", { encoding: "utf8" })
  .split("\n").filter((f) => /\.(tsx?|jsx?)$/.test(f) && f !== "lib/files/output.ts");

describe("file and print controls use the helper", () => {
  it("no page prints or downloads by itself", () => {
    const direct = files.filter((f) => /window\.print\(|\.download\s*=/.test(readFileSync(f, "utf8")));
    expect(direct).toEqual([]);
  });

  it("every download link is marked and routed for the apps", () => {
    const unmarked: string[] = [];
    for (const f of files) {
      const source = readFileSync(f, "utf8");
      // Each link from "<a" to its "</a>"; the opening tag can hold "=>" so stop at the closing tag instead.
      for (const tag of (source.match(/<a\b[\s\S]*?<\/a>/g) ?? []).filter((link) => /\sdownload=/.test(link))) {
        if (!tag.includes("data-kw-save") || !tag.includes("appSaveClick")) unmarked.push(`${f}: ${tag.slice(0, 60)}`);
      }
    }
    expect(unmarked).toEqual([]);
  });

  it("every link or form to a server download is routed or hidden in the apps", () => {
    const attachments = execSync("git grep -l attachment -- app/api", { encoding: "utf8" }).split("\n").filter(Boolean)
      .map((route) => route.replace(/^app/, "").replace(/\/route\.ts$/, ""));
    expect(attachments).toContain("/api/account/export");
    const loose: string[] = [];
    for (const f of files) {
      readFileSync(f, "utf8").split("\n").forEach((line, i) => {
        if (attachments.some((path) => new RegExp(`(href|action)=["{\`]*${path}["\`/?]`).test(line)) &&
          !/data-kw-(save|web-only|buy)|<AppSaveLink/.test(line)) loose.push(`${f}:${i + 1}`);
      });
    }
    expect(loose).toEqual([]);
  });
});
