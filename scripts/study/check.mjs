/**
 * Deployed-site check for the family testing study site (protocol: "Deployed-site check").
 *   node scripts/study/check.mjs [https://keepwise-study.ben2harwood.workers.dev]
 * Signed-out checks only: noindex, switched-off routes, no analytics or event calls in the pages' HTML.
 * Sign-in, test checkout and member pages: run the hosted rehearsal afterwards (docs/study/STUDY-DEPLOY.md, step 6).
 * Reads public pages only; sends no form and stores nothing.
 */
const base = (process.argv[2] ?? "https://keepwise-study.ben2harwood.workers.dev").replace(/\/+$/, "");
let fails = 0;
const say = (ok, what) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}`); };
const get = (path) => fetch(base + path, { redirect: "manual" });

for (const path of ["/", "/course", "/course/the-voice-and-the-ask", "/library", "/sign-in", "/guides"]) {
  const res = await get(path);
  const robots = res.headers.get("x-robots-tag") ?? "";
  say(res.status < 400 && /noindex/.test(robots), `${path}: ${res.status}, X-Robots-Tag "${robots}"`);
  if (res.status === 200 && (res.headers.get("content-type") ?? "").includes("html")) {
    const html = await res.text();
    say(!/plausible\.io/.test(html), `${path}: no analytics script`);
  }
}
for (const path of ["/api/events", "/concierge", "/api/concierge", "/for-schools", "/admin", "/library/x/photo-cleaner",
  "/library/x/ai-companion-boundaries", "/checkout/stay-current", "/quiz"]) {
  const res = await get(path);
  say(res.status === 404, `${path}: ${res.status} (expected 404)`);
}
const ev = await fetch(base + "/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
say(ev.status === 404, `POST /api/events: ${ev.status} (expected 404)`);
console.log(fails ? `\n${fails} check(s) failed.` : "\nAll signed-out checks passed. Next: the hosted rehearsal (step 6).");
process.exitCode = fails ? 1 : 0;
