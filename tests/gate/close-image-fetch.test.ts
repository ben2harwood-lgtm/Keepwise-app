import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { closeImageFetch } from "../../scripts/cloudflare/close-image-fetch.mjs";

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
it("runs in every Cloudflare build", () => {
  expect(JSON.parse(readFileSync("package.json", "utf8")).scripts["build:cloudflare"]).toMatch(/opennextjs-cloudflare build && node scripts\/cloudflare\/close-image-fetch\.mjs$/);
});
