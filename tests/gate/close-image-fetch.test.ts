import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";
import { closeImageFetch } from "../../scripts/cloudflare/image-handler.mjs";

const template = "node_modules/@opennextjs/cloudflare/dist/cli/templates/worker.js";

it("takes the open image handler out of the worker OpenNext really makes, and nothing else", () => {
  const before = readFileSync(template, "utf8");
  const after = closeImageFetch(before);
  expect(before).toContain("handleCdnCgiImageRequest");
  expect(after).not.toContain("handleCdnCgiImageRequest");
  expect(after).toContain("handleImageRequest(url, request.headers, env)");
  expect(after).toContain("middlewareHandler(request, env, ctx)");
  expect(before.split("\n").length - after.split("\n").length).toBe(3);
});
it("stops the build when the handler has a shape it doesn't know, or was already taken out", () => {
  const before = readFileSync(template, "utf8");
  expect(() => closeImageFetch(before.replace('startsWith("/cdn-cgi/image/")', 'includes("/cdn-cgi/image/")'))).toThrow(/has changed/);
  expect(() => closeImageFetch(closeImageFetch(before))).toThrow(/has changed/);
});
it("does its work when the command itself runs, from a linked path too, and fails the build when it can't", () => {
  const dir = mkdtempSync(join(tmpdir(), "worker-"));
  const worker = join(dir, "worker.js");
  const linked = join(dir, "scripts");
  symlinkSync(resolve("scripts"), linked);
  for (const folder of ["scripts", linked]) {
    writeFileSync(worker, readFileSync(template, "utf8"));
    execFileSync("node", [join(folder, "cloudflare/close-image-fetch.mjs"), worker]);
    expect(readFileSync(worker, "utf8")).not.toContain("handleCdnCgiImageRequest");
  }
  expect(spawnSync("node", ["scripts/cloudflare/close-image-fetch.mjs", worker]).status).not.toBe(0);
  expect(spawnSync("node", ["scripts/cloudflare/close-image-fetch.mjs", join(dir, "missing.js")]).status).not.toBe(0);
});
it("runs in every Cloudflare build", () => {
  expect(JSON.parse(readFileSync("package.json", "utf8")).scripts["build:cloudflare"]).toMatch(/opennextjs-cloudflare build && node scripts\/cloudflare\/close-image-fetch\.mjs$/);
});
