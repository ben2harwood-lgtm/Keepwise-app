// Runs the Sharing page in a real browser through the child-details prompt and other actions, and checks what the
// screen says after each outcome (/mnt/project-files/dashboard/gemini/child-details-states.md). Fictional data; the
// sharing server is answered in the page. Run: node tests/sync/sharing-agree-browser.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const root = fileURLToPath(new URL("../..", import.meta.url));
const origin = "https://fictional-household.test";
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: "out", entryNames: "agree", external: ["/images/*"],
  loader: { ".module.css": "local-css" },
  define: { "process.env.NODE_ENV": '"production"' },
  // The notice wording approved, as in a build where sharing is open.
  banner: { js: 'var process = { env: { KEEPWISE_DASHBOARD_COPY: "notice,sharing-details" } };' },
  plugins: [{ name: "nav", setup(builder) {
    builder.onResolve({ filter: /^next\/(navigation|link)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
    builder.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ resolveDir: root, contents: a.path === "next/link"
      ? `import React from "react"; export default function Link({ href, children, ...rest }) { return React.createElement("a", { href, ...rest }, children); }`
      : `export const useRouter = () => ({ push: () => {}, replace: () => {} }); export const usePathname = () => location.pathname;` }));
  } }],
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { SharingApp } from "./components/sync/SharingApp";
    import { contents } from "./lib/sync/client";
    import { importHouseholdKey, makeDeviceKeys, makeHouseholdKey, sealRecord } from "./lib/sync/crypto";
    import { setChildRule, splitHousehold, startMap, tagEveryone } from "./lib/household/state";
    const baseSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    const made = startMap({ adults: ["partner"], children: ["11-12"], older: [] }, "2026-12-09");
    const map = { ...made, people: tagEveryone(made).people };
    const child = map.people.find((p) => p.role === "child").id;
    const [plain] = splitHousehold(map);
    const [withSpend] = splitHousehold(setChildRule(map, child, "spend", "ask"));
    const empty = { version: 1, marks: {} };
    const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
    // answers: { put?, rotate?, stateAfterPut?, invites? } each "ok" | "lost" | "none" | "unavailable"
    window.setup = async (answers) => {
      const key = await importHouseholdKey(makeHouseholdKey());
      const keys = await makeDeviceKeys(); const device = crypto.randomUUID();
      const member = { id: device, adultId: "a1", adult: "You", status: "active", publicKey: keys.publicKey, label: "This browser", joined: "2026-12-01", mine: true };
      let version = 2; let sealed = await sealRecord(key, contents({ map: plain, marks: empty }, [{ d: device, k: keys.publicKey }]), { household: "h1", epoch: 1, version });
      if (!answers.noRecord) await new Promise((resolve, reject) => {
        const open = indexedDB.open("keepwise-sync", 1);
        open.onupgradeneeded = () => { open.result.createObjectStore("device"); };
        open.onsuccess = () => {
          const tx = open.result.transaction("device", "readwrite");
          tx.objectStore("device").put({ household: "h1", device, privateKey: keys.privateKey, publicKey: keys.publicKey, epoch: 1, version,
            base: { map: plain, marks: empty }, key, fp: "fp", viewer: null, viewerChosen: true, details: 0 }, "me");
          tx.oncomplete = () => { open.result.close(); resolve(); }; tx.onerror = () => reject(tx.error);
        };
      });
      localStorage.setItem("member:slices:v2", JSON.stringify({ "household-map": answers.plain ? plain : withSpend }));
      window.calls = [];
      let put = false; let looks = 0;
      window.fetch = async (_url, init) => {
        const body = JSON.parse(init.body); window.calls.push(body.action);
        if (body.action === "state") {
          // answers.state applies from the second look on (the page has opened by then).
          const after = put ? answers.stateAfterPut : ++looks > 1 ? answers.state : undefined;
          if (after === "none") return json({ status: "none" });
          if (after === "unavailable") return json({ error: "sync_unavailable" }, 503);
          if (after === "unreadable") return json({ status: "active", household: "h1", epoch: 1, version, iv: sealed.iv, ciphertext: sealed.ct.slice(0, 8),
            wrapped: null, keyEpoch: 1, hasRecovery: false, rotate: false, devices: [member], links: {} });
          return json({ status: "active", household: "h1", epoch: 1, version, iv: sealed.iv, ciphertext: sealed.ct, wrapped: null, keyEpoch: 1,
            hasRecovery: false, rotate: false, devices: [member], links: {} });
        }
        if (body.action === "put") {
          put = true;
          if (answers.put === "lost") throw new TypeError("reply lost");
          version = body.base + 1; sealed = { iv: body.iv, ct: body.ct };
          return json({ ok: true, version });
        }
        if (body.action === "cancel-invites") { put = true; return json({ ok: true }); }
        if (body.action === "create" && answers.create === "ok") { put = true; return json({ ok: true, household: body.household, device: body.device }); }
        if (body.action === "create" && answers.create === "signin") return json({ error: "sign_in_required" }, 401);
        // A 2xx that isn't the server's own answer (a proxy, a captive portal): no ok in it.
        if (body.action === "invite" && answers.invite === "empty") return json({});
        return json({ error: "sync_unavailable" }, 503);
      };
    };
    window.show = () => createRoot(document.querySelector("main")).render(React.createElement(SharingApp, { baseSchema, canStart: true, signedIn: true }));
  ` },
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;
const html = `<!doctype html><html lang="en-GB"><title>Sharing</title><body><main></main><script>${script}</script>`;

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
let failures = 0;
async function state(name, answers, steps) {
  const context = await browser.newContext();
  await context.route("**/*", (route) => route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const text = async () => (await page.locator("main").innerText()).replace(/\s+/g, " ");
  try {
    await page.goto(`${origin}/library/household/sharing`);
    await page.evaluate((a) => window.setup(a), answers);
    await page.evaluate(() => window.show());
    await page.getByRole("button", { name: answers.noRecord ? "Start sharing" : answers.plain ? "Send and get changes now" : "Share these details" }).waitFor({ timeout: 5000 });
    await steps(page, text);
    assert.deepEqual(errors, []);
    console.log(`ok   ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL ${name}\n     ${String(error.message).split("\n").slice(0, 4).join("\n     ")}\n     errors: ${errors.join(" | ").slice(0, 300)}\n     screen: ${(await text().catch(() => "")).slice(0, 700)}`);
  } finally { await context.close(); }
}
const wait = (page, words) => page.getByText(words, { exact: false }).first().waitFor({ timeout: 5000 });
const unconfirmed = "We couldn’t confirm whether the new details reached the shared plan, so they may already be there.";
const press = (page) => page.getByRole("button", { name: "Share these details" }).click();

try {
  await state("S7 agree works, and a refresh that would fail can't replace the message", { stateAfterPut: "unavailable" }, async (page, text) => {
    await press(page);
    await wait(page, "The new details are now on the shared plan.");
    await page.waitForTimeout(300);
    const now = await text();
    assert.ok(!/Nothing was sent|couldn’t reach sharing/i.test(now), "no failure line after a success");
    assert.equal(await page.getByRole("button", { name: "Share these details" }).count(), 0, "the prompt is gone");
  });
  await state("S12b the plan went out, the reply was lost: “couldn’t confirm”, prompt still there", { put: "lost" }, async (page, text) => {
    await press(page);
    await wait(page, unconfirmed);
    assert.ok(!(await text()).includes("Nothing was sent"));
    assert.equal(await page.getByRole("button", { name: "Share these details" }).count(), 1);
  });
  await state("S10 removed from the household meanwhile: removed state and “couldn’t confirm”", { state: "none" }, async (page, text) => {
    await press(page);
    await wait(page, "This browser no longer shares a household plan");
    await wait(page, unconfirmed);
    assert.ok(!(await text()).includes("Nothing was sent"));
  });
  await state("Send and get changes now works: its message stays, and the page uses the status it returned", { plain: true }, async (page, text) => {
    const before = await page.evaluate(() => window.calls.length);
    await page.getByRole("button", { name: "Send and get changes now" }).click();
    await wait(page, "This browser’s plan and the shared plan are now the same.");
    await page.waitForTimeout(300);
    // One look by the sync itself, and no second request after it that could fail and replace the message.
    assert.deepEqual(await page.evaluate((n) => window.calls.slice(n), before), ["state"]);
    assert.ok(!(await text()).includes("Nothing was sent"));
  });
  await state("another action works, then the refresh fails: says it worked, with Check again", { stateAfterPut: "unavailable", plain: true }, async (page, text) => {
    await page.getByRole("button", { name: "Cancel open invites" }).click();
    await wait(page, "That worked, but we couldn’t check sharing again just now. Use Check again.");
    await page.getByRole("button", { name: "Check again" }).first().waitFor({ timeout: 5000 });
    assert.ok(!/Nothing was sent|couldn’t reach sharing/i.test(await text()));
  });
  await state("Check again when sharing can't be reached says so, without “nothing was sent”", { stateAfterPut: "unavailable", plain: true }, async (page, text) => {
    await page.getByRole("button", { name: "Cancel open invites" }).click();
    await wait(page, "That worked, but we couldn’t check sharing again just now.");
    await page.getByRole("button", { name: "Check again" }).first().click();
    await wait(page, "We couldn’t reach sharing just now, so we can’t confirm whether anything changed.");
    assert.ok(!(await text()).includes("Nothing was sent"));
  });
  await state("S3 restoring with a recovery code warns that the household’s plan replaces the one here", { noRecord: true, plain: true }, async (page) => {
    await page.getByText("Lost every browser? Use a recovery code").click();
    await wait(page, "The household’s plan then replaces any household plan in this browser.");
    const link = page.getByRole("link", { name: "Download a copy first" });
    assert.equal(await link.getAttribute("href"), "/library/household");
  });
  await state("F4 the household's plan arrives but can't be opened: “couldn’t confirm” and that it wasn’t used", { state: "unreadable" }, async (page, text) => {
    await press(page);
    await wait(page, `${unconfirmed} The shared plan couldn’t be read here, so this browser didn’t use it.`);
    assert.ok(!/Nothing was sent|couldn’t reach sharing/i.test(await text()));
  });
  await state("F3 Start sharing's reply is lost: the line names Check again, and the button is there", { noRecord: true, plain: true }, async (page) => {
    await page.getByRole("button", { name: "Start sharing" }).click();
    await wait(page, "We couldn’t reach sharing just now, so we can’t confirm whether anything changed. Use Check again");
    await page.getByRole("button", { name: "Check again" }).waitFor({ timeout: 5000 });
  });
  await state("F5 Start sharing works but the look after it fails: no “Sharing is on”, says it worked, and Check again is there",
    { noRecord: true, plain: true, create: "ok", stateAfterPut: "unavailable" }, async (page, text) => {
    await page.getByRole("button", { name: "Start sharing" }).click();
    await wait(page, "That worked, but we couldn’t check sharing again just now. Use Check again.");
    await page.getByRole("button", { name: "Check again" }).waitFor({ timeout: 5000 });
    assert.ok(!(await text()).includes("Sharing is on"), "no success line over a page that can't show the household");
  });
  await state("F6 signed out while not sharing: “sign in again”, never “stop sharing below”", { noRecord: true, plain: true, create: "signin" }, async (page, text) => {
    await page.getByRole("button", { name: "Start sharing" }).click();
    await wait(page, "Please sign in again.");
    assert.ok(!(await text()).includes("stop sharing on this browser below"));
    assert.equal(await page.getByRole("button", { name: /Stop sharing/ }).count(), 0);
  });
  await state("F7 an invite reply without ok: no link, and “couldn’t confirm” with Check again", { plain: true, invite: "empty" }, async (page, text) => {
    await page.getByRole("button", { name: "Invite an adult" }).click();
    await wait(page, "We couldn’t reach sharing just now, so we can’t confirm whether anything changed.");
    assert.ok(!(await text()).includes("#join="), "no link from a reply that isn't the server's");
    await page.getByRole("button", { name: "Check again" }).first().waitFor({ timeout: 5000 });
  });
  await state("F8 before starting, the list of what others see names short codes, the cover date and adults approved later", { noRecord: true, plain: true }, async (page) => {
    await wait(page, "Every adult and browser that has access or is waiting to join, with a partly hidden email, each browser’s short code, and the date they joined or asked to join.");
    await wait(page, "If an adult’s member library access comes from the household, they see the date it runs until, but not whose membership it is.");
    await wait(page, "Adults approved later, by you or by anyone else in the household, will see all of this too.");
  });
} finally { await browser.close(); }
if (failures) { console.log(`${failures} state(s) failed`); process.exit(1); }
console.log("All Sharing page states passed.");
