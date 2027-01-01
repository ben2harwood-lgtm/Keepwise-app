import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate as tick } from "node:timers/promises";
import vm from "node:vm";

function link(path, plan = false) {
  return {
    getAttribute: () => path,
    hasAttribute: name => plan && name === "data-offline-plan",
    addEventListener(type, fn) { if (type === "click") this.click = fn; },
    setAttribute(k, v) { this[k] = v; },
    removeAttribute(k) { delete this[k]; },
    check(live) {
      assert.equal(this.href, live ? "https://keepwise.uk" + path : undefined, path);
      let prevented = false;
      this.click({ preventDefault() { prevented = true; } });
      assert.equal(prevented, !live, path);
    },
  };
}

function home() {
  const plan = link("/library/household", true);
  const privacy = link("/privacy");
  const events = {};
  const reads = [];
  const rules = {
    planSaved() { return new Promise((resolve, reject) => reads.push({ resolve, reject })); },
  };
  const plugins = { StoreRules: rules };
  const navigator = { onLine: false };
  const context = vm.createContext({
    navigator, Promise, scrollTo() {}, Capacitor: { Plugins: plugins },
    addEventListener(name, fn) { events[name] = fn; },
    document: {
      getElementById: id => id === "checker-soon-note" ? null : {},
      querySelectorAll: selector => selector === "[data-site]" ? [plan, privacy] : [],
    },
  });
  context.window = context;
  function run(file) {
    vm.runInContext(readFileSync(new URL("../www/" + file, import.meta.url), "utf8"), context, { filename: file });
  }
  run("site.js");
  Object.assign(context, { KW_ACCOUNTS: true, KW_PLAN_OFFLINE: true });
  run("logic.js");
  run("app.js");
  return { plan, privacy, events, reads, plugins, navigator };
}

test("offline Plan closes immediately on return and stays closed while the read is pending", async () => {
  const { plan, privacy, events, reads } = home();
  plan.check(false);
  await tick();
  reads[0].resolve({ saved: true });
  await tick();
  plan.check(true);
  privacy.check(false);
  events.pageshow();
  plan.check(false);
  await tick();
  assert.equal(reads.length, 2);
  plan.check(false);
  privacy.check(false);
});

for (const [older, newest] of [["true", false], ["false", true], ["reject", true]]) {
  test(`newest saved=${newest} survives older ${older}`, async () => {
    const { plan, privacy, events, reads } = home();
    await tick();
    events.pageshow();
    await tick();
    reads[1].resolve({ saved: newest });
    await tick();
    plan.check(newest);
    if (older === "reject") reads[0].reject(new Error("late failure"));
    else reads[0].resolve({ saved: older === "true" });
    await tick();
    plan.check(newest);
    privacy.check(false);
  });
}

test("rejection, synchronous throw and missing bridge fail closed and allow recovery", async () => {
  const { plan, plugins, reads, events } = home();
  await tick();
  reads[0].resolve({ saved: true });
  await tick();
  plan.check(true);
  for (const bridge of [
    { planSaved: async () => { throw new Error("rejected"); } },
    { planSaved() { throw new Error("unavailable"); } },
    undefined,
  ]) {
    plugins.StoreRules = bridge;
    events.pageshow();
    await tick();
    plan.check(false);
    plugins.StoreRules = { planSaved: async () => ({ saved: true }) };
    events.pageshow();
    await tick();
    plan.check(true);
  }
});

test("a pending return read keeps online links usable but revokes the old offline answer", async () => {
  const { plan, privacy, events, reads, navigator } = home();
  await tick();
  reads[0].resolve({ saved: true });
  await tick();
  plan.check(true);
  navigator.onLine = true;
  events.online();
  events.pageshow();
  plan.check(true);
  privacy.check(true);
  await tick();
  navigator.onLine = false;
  events.offline();
  plan.check(false);
  privacy.check(false);
  reads[1].resolve({ saved: true });
  await tick();
  plan.check(true);
  privacy.check(false);
});
