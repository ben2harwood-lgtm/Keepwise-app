import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildRequestCheck, requestPath } from "../../../features/request-check/isolated/build.mjs";

describe("standalone request checker build", () => {
  it("has a single integrity-locked local entry and no fictional or draft release content", async () => {
    const { files, headers } = await buildRequestCheck();
    const html = files.get(requestPath)?.body ?? "";
    const scripts = [...files].filter(([path]) => path.endsWith(".js"));
    expect(scripts).toHaveLength(1);
    expect([...files.keys()]).toEqual(expect.arrayContaining([requestPath, expect.stringMatching(/\/assets\/[a-z\d_-]+\.css$/i)]));
    const [[path, entry]] = scripts;
    const sha256 = "sha256-" + createHash("sha256").update(entry.body).digest("base64");
    expect(html).toContain(`src="./${path.slice(requestPath.length)}" integrity="${sha256}"`);
    expect(headers["Content-Security-Policy"]).toContain(`script-src '${sha256}'`);
    expect(headers["Content-Security-Policy"]).toContain("connect-src 'none'");
    expect(headers["Content-Security-Policy"]).toContain("worker-src blob:");
    expect(headers["Content-Security-Policy"]).not.toMatch(/unsafe-inline|unsafe-eval|report-uri|report-to/);
    expect(headers["Cache-Control"]).toBe("no-store");
    expect(headers["Referrer-Policy"]).toBe("no-referrer");
    expect(html).toContain('content="telephone=no,email=no,address=no"');
    expect(html).not.toMatch(/<(?:iframe|form|img)\b|https?:\/\//);
    expect(String(entry.body)).not.toContain("fixture-code-explanation");
    expect(String(entry.body)).not.toContain("Fictional reviewer");
  }, 20_000);
});
