/**
 * KW162 spike, headless Chromium: can the browser set-up check tell a family filter's block from an ordinary failure?
 * Simulates the DNS answers with --host-resolver-rules (no real filter, no internet): run it with
 *   env -u HTTPS_PROXY -u https_proxy node tests/device-checks/spike/spike.mjs   (a system proxy would hide the simulated DNS)
 * It is evidence about browser behaviour only. Real-device runs (filter on, off, broken) are still a release gate.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer as createHttps } from "node:https";
import { createServer as createHttp } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

// Playwright is not a project dependency: use the copy installed on the machine (require honours NODE_PATH).
const { chromium } = createRequire(import.meta.url)("playwright");

const dir = mkdtempSync(join(tmpdir(), "kw-spike-"));
execFileSync("npx", ["esbuild", "tests/device-checks/spike/harness-entry.ts", "--bundle", "--format=iife", `--outfile=${join(dir, "harness.js")}`], { stdio: "inherit" });
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=testcategory.com",
  "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem")], { stdio: "ignore" });

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
const page = `<!doctype html><title>spike</title><script src="/harness.js"></script>`;
const site = createHttp((req, res) => {
  if (req.url.startsWith("/icon.svg")) return res.writeHead(200, { "content-type": "image/svg+xml" }).end(svg);
  if (req.url === "/harness.js") return res.writeHead(200, { "content-type": "text/javascript" }).end(readFileSync(join(dir, "harness.js")));
  res.writeHead(200, { "content-type": "text/html" }).end(page);
}).listen(0);
let testSiteStatus = 200;
const testSite = createHttps({ key: readFileSync(join(dir, "key.pem")), cert: readFileSync(join(dir, "cert.pem")) }, (req, res) => {
  const status = req.headers.host?.includes("testcategory") ? testSiteStatus : 200;
  res.writeHead(status, { "content-type": "image/svg+xml" }).end(status === 200 ? svg : "");
}).listen(0);
await Promise.all([site, testSite].map((s) => new Promise((r) => s.listening ? r() : s.once("listening", r))));
const sitePort = site.address().port;
const testPort = testSite.address().port;

// The neutral other-site image (check.keepwise.online) is served by the same local server unless a scenario blocks it.
const other = () => `MAP check.keepwise.online 127.0.0.1:${testPort}`;
const scenarios = [
  { name: "filter on (DNS answers 0.0.0.0)", rules: "MAP *.testcategory.com 0.0.0.0", reference: "up", expect: "block-observed" },
  { name: "filter off (test site reachable)", rules: `MAP *.testcategory.com 127.0.0.1:${testPort}`, reference: "up", expect: "expected-block-absent" },
  { name: "test site down for everyone (503) + server sees it down", rules: `MAP *.testcategory.com 127.0.0.1:${testPort}`, status: 503, reference: "down", expect: "could-not-verify" },
  { name: "test site down, server reference unavailable", rules: "MAP *.testcategory.com 0.0.0.0", reference: "unknown", expect: "could-not-verify" },
  { name: "address refused at once (no route / firewall reject)", rules: "MAP *.testcategory.com 10.255.255.1", reference: "up", expect: "block-observed", note: "anything on the network that refuses the test site at once is a block on this network; the copy never says which filter did it" },
  { name: "test site never answers (hangs)", rules: `MAP *.testcategory.com 127.0.0.1:${testPort}`, reference: "up", expect: "could-not-verify", hang: true },
  { name: "DNS name not found (NXDOMAIN-style)", rules: "MAP *.testcategory.com ~NOTFOUND", reference: "up", expect: "block-observed", note: "an NXDOMAIN-style block also fails fast; reads as a block only with the server reference up" },
  { name: "blocker stops all other-site images (ad-blocker, school network)", rules: "MAP *.testcategory.com 0.0.0.0", reference: "up", expect: "could-not-verify", blockOtherSites: true },
  { name: "connection lost (control fails too)", rules: "MAP * ~NOTFOUND, EXCLUDE localhost", reference: "up", expect: "could-not-verify", offlineControl: true },
];

const results = [];
for (const scenario of scenarios) {
  testSiteStatus = scenario.status ?? 200;
  const rules = scenario.offlineControl ? scenario.rules : `${scenario.rules}, ${other()}`;
  const browser = await chromium.launch({ args: [`--host-resolver-rules=${rules}`, "--ignore-certificate-errors", "--no-proxy-server"] });
  const tab = await browser.newPage();
  await tab.goto(`http://localhost:${sitePort}/`);
  if (scenario.hang) await tab.route(/testcategory\.com/, () => undefined);
  if (scenario.blockOtherSites) await tab.route(/keepwise\.online/, (route) => route.abort("blockedbyclient"));
  if (scenario.offlineControl) await tab.route("**/icon.svg*", (route) => route.abort("internetdisconnected"));
  const started = Date.now();
  const { decision, observations } = await tab.evaluate((ref) => window.runSpike({ malware: ref, adult: ref }), scenario.reference);
  results.push({ scenario: scenario.name, expected: scenario.expect, got: decision.headline, ok: decision.headline === scenario.expect,
    malware: observations.sites.malware.map((a) => a.result + (a.ms !== undefined ? ` ${a.ms}ms` : "")).join(", "),
    seconds: ((Date.now() - started) / 1000).toFixed(1), note: scenario.note ?? "" });
  await browser.close();
}
site.close();
testSite.close();
console.table(results);
writeFileSync(join(dir, "results.json"), JSON.stringify(results, null, 2));
console.log(`Chromium ${chromium.name()} · results in ${join(dir, "results.json")}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
