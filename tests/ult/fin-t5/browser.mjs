// Private synthetic fixtures dated 2026-12-04. Independent tester only, under host heavy-slot.
// Reuses the repository's esbuild/Playwright harness pattern. No generated/shared files are written.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const origin = "https://fictional-fin-t5.test";
const { outputFiles } = await build({
  absWorkingDir: root, bundle: true, write: false, outfile: "fin-t5.js",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "fin-t5-reader-only", setup(builder) {
    builder.onResolve({ filter: /_shell\/generated-state$/ }, () => ({ path: "fin-t5-readers", namespace: "fin-t5" }));
    builder.onLoad({ filter: /.*/, namespace: "fin-t5" }, () => ({
      resolveDir: root,
      contents: 'import { readSlice } from "./features/real-cost-lab/state"; export const sliceReaders = { "real-cost-lab": readSlice };',
    }));
  } }],
  stdin: { resolveDir: root, contents: `
    import React from "react";
    import { createRoot } from "react-dom/client";
    import { ExitChecklist } from "./features/real-cost-lab/ui/exit-checklist";
    import { PretendShop } from "./features/real-cost-lab/ui/pretend-shop";
    const schema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [] };
    createRoot(document.querySelector("main")).render(React.createElement(React.Fragment, null,
      React.createElement(PretendShop), React.createElement(ExitChecklist, { schema })));
  ` },
});
const script = outputFiles.find((file) => file.path.endsWith(".js")).text;
const css = outputFiles.find((file) => file.path.endsWith(".css"))?.text ?? "";
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const attemptedOutsideHarness = [];
  // Interception supplies every response locally; never contacts the public origin or a biller.
  await context.route("**/*", async (route) => {
    if (route.request().url() === `${origin}/`) {
      await route.fulfill({ contentType: "text/html", body: `<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><main></main><script>${script}</script>` });
    } else {
      attemptedOutsideHarness.push(route.request().url());
      await route.abort();
    }
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(origin);
  const add = page.getByRole("group", { name: "Add a fictional commitment" });
  await add.getByLabel("Amount per bill (£, optional)").fill("4.99");
  await add.getByLabel("Billed by").selectOption("apple");
  await add.getByLabel("Billing interval").selectOption("month");
  assert.equal(await add.getByLabel("Follow-up date (optional)").inputValue(), "");
  await page.getByRole("button", { name: "Add commitment", exact: true }).click();
  const entry = page.getByRole("listitem");
  const progress = entry.getByLabel("Cancellation progress");
  await progress.selectOption("request-made");
  assert.match(await entry.innerText(), /You asked to cancel/);
  await progress.selectOption("confirmation-seen");
  assert.match(await entry.innerText(), /You saw confirmation from the provider/);
  const official = entry.getByRole("link", { name: /Cancellation help from Apple Support/ });
  assert.equal(await official.getAttribute("href"), "https://support.apple.com/en-gb/118428");
  const popupPromise = context.waitForEvent("page");
  await official.click();
  const popup = await popupPromise;
  await popup.waitForLoadState().catch(() => {});
  await popup.close();
  assert.equal(await progress.inputValue(), "confirmation-seen", "Opening help must never update progress");

  await entry.getByText("Edit commitment", { exact: true }).click();
  const edit = entry.getByRole("group", { name: "Edit commitment details" });
  await edit.getByLabel("Follow-up date (optional)").fill("2027-01-10");
  await entry.getByRole("button", { name: "Save commitment details" }).click();
  assert.equal(await progress.inputValue(), "confirmation-seen", "A reminder alone must preserve manual history");
  for (const [label, value, method] of [
    ["Amount per bill (£, optional)", "5.25", "fill"],
    ["Billing interval", "year", "selectOption"],
    ["Category", "audio", "selectOption"],
    ["Billed by", "google", "selectOption"],
  ]) {
    await progress.selectOption("confirmation-seen");
    await edit.getByLabel(label)[method](value);
    await entry.getByRole("button", { name: "Save commitment details" }).click();
    assert.equal(await progress.inputValue(), "uncertain", `${label} change must invalidate the old confirmation`);
  }
  await edit.getByLabel("Amount per bill (£, optional)").fill("1.005");
  await entry.getByRole("button", { name: "Save commitment details" }).click();
  assert.match(await page.getByRole("alert").innerText(), /up to two decimal places/);
  assert.equal(await edit.getByLabel("Amount per bill (£, optional)").evaluate((el) => el === document.activeElement), true);
  assert.match(await entry.innerText(), /£5.25 per bill/);
  await edit.getByLabel("Amount per bill (£, optional)").fill("5.25");

  await page.getByLabel("Credit bundle").selectOption("1");
  assert.match(await page.locator("#cost-shop").locator("..").innerText(), /£6.99/);
  assert.match(await page.locator("#cost-shop").locator("..").innerText(), /The final total is unknown/);
  await page.getByLabel("Fictional subscription").selectOption("2");
  assert.match(await page.locator("#cost-shop").locator("..").innerText(), /The cost of 3 paid periods is unknown/);
  await page.getByLabel("Paid billing periods to model").selectOption("0");
  assert.match(await page.locator("#cost-shop").locator("..").innerText(), /assumes zero renewal charges/);

  // Another tab changes billing facts without a storage event reaching this stale screen.
  await page.evaluate(() => {
    const slices = JSON.parse(localStorage.getItem("member:slices:v2"));
    slices["real-cost-lab"].commitments[0].amount = 601;
    localStorage.setItem("member:slices:v2", JSON.stringify(slices));
  });
  await progress.selectOption("confirmation-seen");
  await page.getByText(/The checklist could not be updated/).waitFor();
  await page.reload();
  await page.getByRole("listitem").waitFor();
  assert.match(await page.getByRole("listitem").innerText(), /£6.01 per bill/);
  assert.equal(await page.getByLabel("Cancellation progress").inputValue(), "uncertain");
  // Codex P2 follow-up: a change in another tab while the editor is closed must show when it is first opened.
  await page.evaluate(() => {
    const slices = JSON.parse(localStorage.getItem("member:slices:v2"));
    slices["real-cost-lab"].commitments[0].interval = "week";
    localStorage.setItem("member:slices:v2", JSON.stringify(slices));
    window.dispatchEvent(new StorageEvent("storage", { key: "member:slices:v2" }));
  });
  await page.getByText("Billed every week.").waitFor();
  await page.getByRole("listitem").getByText("Edit commitment", { exact: true }).click();
  assert.equal(await page.getByRole("group", { name: "Edit commitment details" }).getByLabel("Billing interval").inputValue(), "week",
    "The editor must open with the current record");
  await page.getByRole("listitem").getByText("Edit commitment", { exact: true }).click();
  await page.evaluate(() => { document.body.style.zoom = "2"; });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "375px at 200% must not overflow");
  await page.evaluate(() => { document.body.style.zoom = "1"; });
  const remove = page.getByRole("button", { name: "Remove commitment" });
  await remove.focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#exit-checklist").evaluate((el) => el === document.activeElement), true);
  assert.equal(await page.getByRole("listitem").count(), 0);

  await context.setOffline(true);
  await page.getByLabel("Item").selectOption("1");
  await page.getByLabel("Credit bundle").selectOption("0");
  assert.match(await page.locator("#cost-shop").locator("..").innerText(), /£10.47/);
  await context.setOffline(false);
  await twoTabEdits(context);
  await page.evaluate(() => {
    localStorage.setItem("member:slices:v2", "not-json");
    window.dispatchEvent(new StorageEvent("storage"));
  });
  await page.getByText(/Saved choices could not be read/).waitFor();
  assert.equal(await page.getByRole("button", { name: "Add commitment", exact: true }).isDisabled(), true);
  await page.evaluate(() => {
    localStorage.removeItem("member:slices:v2");
    Object.defineProperty(Storage.prototype, "getItem", { configurable: true, value() { throw new Error("synthetic storage denied"); } });
    window.dispatchEvent(new StorageEvent("storage"));
  });
  await page.getByText(/Saved choices could not be read/).waitFor();
  assert.equal(await page.getByRole("button", { name: "Add commitment", exact: true }).isDisabled(), true);
  assert.deepEqual(errors, []);
  assert(attemptedOutsideHarness.every((url) => url === "https://support.apple.com/en-gb/118428"));
  console.log(JSON.stringify({ fixtureDate: "2026-12-04", mode: "intercepted synthetic component harness",
    origin, pid: process.pid, checkout: root, attemptedOutsideHarness,
    checks: "manual stages, inert help, edits invalidate confirmation, optional reminder, validation/focus, reload, phone375/zoom200, offline arithmetic, malformed/denied storage",
    holds: "actual app route/access, unsupported schema, real screen reader/device/adults, cross-account isolation, provider/source/content approval" }));
  await context.close();
} finally {
  await browser.close();
}


async function twoTabEdits(context) {
  const a = await context.newPage();
  const b = await context.newPage();
  const errors = [];
  for (const tab of [a, b]) tab.on("pageerror", (error) => errors.push(error.message));
  const group = (tab) => tab.getByRole("group", { name: "Edit commitment details" });
  const save = (tab) => tab.getByRole("button", { name: "Save commitment details" }).click();
  const read = () => a.evaluate(() => JSON.parse(localStorage.getItem("member:slices:v2"))["real-cost-lab"].commitments[0]);
  try {
    // Registered before the page's own listeners, so the delayed-delivery step below can hold back storage events.
    await a.addInitScript(() => window.addEventListener("storage", (event) => {
      if (window.__holdStorage) event.stopImmediatePropagation();
    }, { capture: true }));
    await a.goto(origin);
    const add = a.getByRole("group", { name: "Add a fictional commitment" });
    await add.getByLabel("Billed by").selectOption("apple");
    await add.getByLabel("Billing interval").selectOption("month");
    await add.getByLabel("Amount per bill (£, optional)").fill("4.99");
    await a.getByRole("button", { name: "Add commitment", exact: true }).click();
    await a.getByText("Edit commitment", { exact: true }).click();
    await group(a).getByLabel("Follow-up date (optional)").fill("2027-01-10");
    await b.goto(origin);
    await b.getByText("Edit commitment", { exact: true }).click();
    await group(b).getByLabel("Billing interval").selectOption("year");
    await save(b);
    await b.getByLabel("Cancellation progress").selectOption("confirmation-seen");
    // Ordinary native cross-tab storage events; no mocked event or direct storage write.
    await a.getByText(/Billed every year/).waitFor();
    await a.waitForFunction(() => document.querySelector('select[aria-describedby^="stage-"]').value === "confirmation-seen");
    assert.equal(await group(a).getByLabel("Billing interval").inputValue(), "month");
    const latest = await read();
    await save(a);
    assert.deepEqual(await read(), { ...latest, followUp: "2027-01-10" }, "Date-only save must preserve B's annual billing and confirmation");
    assert.equal(await group(a).getByLabel("Billing interval").inputValue(), "year", "A successful save refreshes the form baseline");

    // Independent edits merge, but a material amount change invalidates the latest report.
    await group(a).getByLabel("Amount per bill (£, optional)").fill("5.25");
    await b.reload();
    await b.getByText("Edit commitment", { exact: true }).click();
    await group(b).getByLabel("Follow-up date (optional)").fill("2027-02-10");
    await save(b);
    await a.getByText("2027-02-10", { exact: true }).waitFor();
    await save(a);
    assert.deepEqual(await read(), { ...latest, amount: 525, followUp: "2027-02-10", stage: "uncertain" });

    // Competing edits to the same field are refused; no earlier unchanged field is written.
    await group(a).getByLabel("Amount per bill (£, optional)").fill("5.50");
    await b.reload();
    await b.getByText("Edit commitment", { exact: true }).click();
    await group(b).getByLabel("Amount per bill (£, optional)").fill("6.01");
    await save(b);
    await b.getByLabel("Cancellation progress").selectOption("confirmation-seen");
    await a.getByText(/£6.01 per bill/).waitFor();
    const conflicting = await read();
    await save(a);
    await a.getByText(/The checklist could not be updated/).waitFor();
    assert.deepEqual(await read(), conflicting, "A conflicting amount edit must not overwrite B's latest facts or report");

    await a.reload();
    await a.getByText("Edit commitment", { exact: true }).click();
    await save(a);
    assert.deepEqual(await read(), conflicting, "Unchanged save must preserve the latest confirmation");

    // Delayed storage delivery: B removes the item while A still has a real open form.
    await group(a).getByLabel("Follow-up date (optional)").fill("2027-03-10");
    await a.evaluate(() => { window.__holdStorage = true; });
    await b.getByRole("button", { name: "Remove commitment" }).click();
    await save(a);
    await a.getByText(/The checklist could not be updated/).waitFor();
    assert.equal(await a.evaluate(() => localStorage.getItem("member:slices:v2")), null, "Stale save cannot resurrect a removed item");
    assert.deepEqual(errors, []);
    console.log("FIN-T5 repair1: actual two-tab date-only merge, material change, same-field conflict, refreshed/no-op form, and removed-item rejection passed.");
  } finally {
    await a.close();
    await b.close();
  }
}
