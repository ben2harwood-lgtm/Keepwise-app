import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { setImmediate as settle } from "node:timers/promises";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const reject = async () => { throw new Error("plugin unavailable"); };

function home(saved = "off", overrides = {}, App) {
  const events = {}, elements = {};
  const listen = (name, fn) => { events[name] = fn; };
  const radios = ["off", "monthly", "quarterly"].map(value => ({
    value, addEventListener(name, fn) { this[name] = fn; },
  }));
  const pending = new Map([[22, { id: 22 }]]);
  const plugin = {
    addListener: listen,
    requestPermissions: async () => ({ display: "granted" }),
    checkPermissions: async () => ({ display: "granted" }),
    getPending: async () => ({ notifications: [...pending.values()] }),
    async cancel({ notifications }) { notifications.forEach(n => pending.delete(n.id)); },
    async schedule({ notifications }) { notifications.forEach(n => pending.set(n.id, n)); },
    ...overrides,
  };
  const context = vm.createContext({
    Capacitor: { Plugins: { LocalNotifications: plugin, App } },
    navigator: { onLine: false }, location: { hash: "" },
    localStorage: { getItem: () => saved, setItem(key, value) { saved = value; }, removeItem() { saved = null; } },
    addEventListener: listen,
    document: {
      addEventListener: listen, visibilityState: "visible",
      getElementById(id) { return elements[id] ??= { addEventListener() {}, setAttribute(k, v) { this[k] = v; } }; },
      querySelectorAll(selector) { return selector === "[data-site]" ? [] : radios; },
    },
  });
  context.window = context;
  for (const [, file] of read("www/index.html").matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(read("www/" + file), context);
  }
  return {
    context, plugin, pending, events, elements,
    saved: () => saved,
    status: () => elements["remind-status"].textContent,
    choose(value) {
      radios.forEach(r => { r.checked = r.value === value; });
      radios.find(r => r.checked).change();
    },
    check(value, count) {
      assert.deepEqual(radios.filter(r => r.checked).map(r => r.value), [value]);
      assert.equal(saved, value);
      assert.ok(pending.has(22));
      assert.equal(pending.size - 1, count);
    },
  };
}

test("denied permission restores Off and explains settings", async () => {
  const app = home("off", { requestPermissions: async () => ({ display: "denied" }) });
  await settle();
  app.choose("monthly");
  await settle();
  app.check("off", 0);
  assert.match(app.status(), /Settings/);
});

test("returning after revocation cancels without another permission prompt", async () => {
  const app = home("quarterly", { requestPermissions: reject });
  await settle();
  app.check("quarterly", 8);
  app.plugin.checkPermissions = async () => ({ display: "denied" });
  app.events.visibilitychange();
  await settle();
  app.check("off", 0);
  assert.match(app.status(), /Settings/);
});

test("rapid changes while scheduling are serialised, last choice wins", async () => {
  const app = home();
  await settle();
  const delayed = Promise.withResolvers();
  const schedule = app.plugin.schedule;
  app.plugin.schedule = async args => { await delayed.promise; await schedule(args); };
  app.choose("monthly");
  await settle();
  app.choose("quarterly");
  app.choose("off");
  await settle();
  delayed.resolve();
  await settle();
  app.check("off", 0);
  assert.equal(app.status(), "Off.");
});

test("rejected cancellation cannot report Off over an existing schedule", async () => {
  const app = home("monthly");
  await settle();
  app.plugin.cancel = reject;
  app.choose("off");
  await settle();
  app.check("monthly", 12);
  assert.match(app.status(), /try again/i);
  app.plugin.cancel = async () => {};
  app.choose("off");
  await settle();
  app.check("monthly", 12);
});

test("failed reschedule cleans up partial dates and allows retry", async () => {
  const app = home("monthly");
  await settle();
  const schedule = app.plugin.schedule;
  app.plugin.schedule = async ({ notifications }) => {
    await schedule({ notifications: notifications.slice(0, 2) });
    throw new Error("partial schedule");
  };
  app.choose("quarterly");
  await settle();
  app.check("off", 0);
  assert.match(app.status(), /try again/i);
  app.plugin.schedule = schedule;
  app.choose("quarterly");
  await settle();
  app.check("quarterly", 8);
});

test("orphaned reminders are cleared on load and permission errors recover", async () => {
  const app = home("off", { requestPermissions: reject });
  app.pending.set(1001, { id: 1001 });
  await settle();
  app.check("off", 0);
  app.choose("monthly");
  await settle();
  app.check("off", 0);
  assert.match(app.status(), /try again/i);
});

test("on status describes a finite batch with variable delivery time", async () => {
  for (const [choice, count] of [["monthly", 12], ["quarterly", 8]]) {
    const app = home(choice);
    await settle();
    app.check(choice, count);
    assert.match(app.status(), new RegExp(String(count)));
    assert.match(app.status(), /timing can vary/i);
    assert.doesNotMatch(app.status(), /6pm/);
    assert.doesNotMatch(JSON.stringify(app.pending.get(1001)), /library/);
  }
});

test("offline cold and warm reminder taps only open the bundled check-in, including old reminders", async () => {
  const app = home();
  await settle();
  let opens = 0;
  app.context.Capacitor.Plugins.StoreRules = { openCheckIn() { opens++; } };
  const tap = id => app.events.localNotificationActionPerformed({
    notification: { id, extra: { path: "/library/household" } },
  });
  tap(1001);
  app.context.navigator.onLine = true;
  tap(1012);
  tap(22);
  assert.equal(opens, 2);
  assert.equal(app.context.location.href, undefined);
});

test("the same tap handler runs when browsing away from home", () => {
  const android = read("android/app/src/main/java/uk/keepwise/app/MainActivity.java");
  const ios = read("ios/App/App/KeepWiseBridge.swift");
  assert.match(android, /public\/reminder-tap\.js/);
  assert.match(android, /onPageLoaded[\s\S]*evaluateJavascript\(reminderTap/);
  assert.match(read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java"), /openCheckIn[\s\S]*getLocalUrl\(\).*check-in\.html/);
  assert.match(ios, /"reminder-tap"[\s\S]*\.atDocumentEnd/);
  assert.match(ios, /func openCheckIn[\s\S]*appStartServerURL[\s\S]*"check-in\.html"/);
});

test("check-in activity needs no network, storage or sign-in, with an optional member link", () => {
  const page = read("www/check-in.html");
  assert.match(page, /<h1>Family check-in<\/h1>/);
  assert.ok([...page.matchAll(/<li>[^<]+<\/li>/g)].length >= 2);
  assert.match(page, /href="index.html"/);
  assert.doesNotMatch(page, /(?:href|src)="https?:|<form|<input|<iframe/);
  const link = { setAttribute(k,v) { this[k] = v; }, removeAttribute(k) { delete this[k]; } };
  const events = {};
  const ctx = vm.createContext({
    navigator: { onLine: false }, document: { getElementById: () => link },
    addEventListener(name, fn) { events[name] = fn; },
  });
  ctx.window = ctx;
  for (const [, file] of page.matchAll(/<script src="([^"]+)"/g)) vm.runInContext(read("www/" + file), ctx);
  assert.equal(link.href, undefined);
  ctx.navigator.onLine = true;
  events.online();
  assert.equal(link.href, "https://keepwise.uk/library/household");
  ctx.navigator.onLine = false;
  events.offline();
  assert.equal(link.href, undefined);
});

test("a native resume checks for revocation without relying on browser visibility events", async () => {
  let resume;
  const app = home("monthly", {}, {
    addListener(name, callback) { if (name === "appStateChange") resume = callback; },
  });
  await settle();
  app.check("monthly", 12);
  app.plugin.checkPermissions = async () => ({ display: "denied" });
  resume({ isActive: true });
  await settle();
  app.check("off", 0);
});

test("unverified partial reminders never leave a stored Off after failed cleanup", async () => {
  const app = home();
  await settle();
  const schedule = app.plugin.schedule;
  app.plugin.schedule = async ({ notifications }) => schedule({ notifications: notifications.slice(0, 2) });
  app.plugin.cancel = reject;
  app.choose("monthly");
  await settle();
  assert.match(app.status(), /may still arrive/);
  assert.equal(app.saved(), null);
  assert.equal(app.pending.size, 3);
});

test("failed inspection does not claim success and a retry reconciles", async () => {
  const app = home("monthly");
  await settle();
  const getPending = app.plugin.getPending;
  app.plugin.getPending = reject;
  app.choose("off");
  await settle();
  assert.match(app.status(), /may still arrive/);
  app.plugin.getPending = getPending;
  app.choose("off");
  await settle();
  app.check("off", 0);
});

test("resuming with a full batch and unchanged permissions leaves the dates alone", async () => {
  const app = home("monthly");
  await settle();
  const first = app.pending.get(1001);
  app.events.visibilitychange();
  await settle();
  app.check("monthly", 12);
  assert.equal(app.pending.get(1001), first);
});

test("a retained tap and subsequent taps work in a non-home document with no home state", async () => {
  let opens = 0, registrations = 0, tap;
  const context = vm.createContext({
    location: { hostname: "keepwise.uk", href: "https://keepwise.uk/guides" },
    Capacitor: { Plugins: {
      LocalNotifications: {
        addListener(name, fn) {
          assert.equal(name, "localNotificationActionPerformed");
          registrations++;
          tap = fn;
          fn({ notification: { id: "1001" } });
        },
      },
      StoreRules: { openCheckIn() { opens++; } },
    } },
  });
  context.window = context;
  const source = read("www/reminder-tap.js");
  vm.runInContext(source, context);
  vm.runInContext(source, context);
  await settle();
  assert.equal(registrations, 1);
  assert.equal(opens, 1);
  tap({ notification: { id: 1005 } });
  assert.equal(opens, 2);
});

test("the ring counts calendar days to the first verified reminder and clears on revocation", async () => {
  for (const choice of ["monthly", "quarterly"]) {
    const app = home(choice);
    await settle();
    const date = app.pending.get(1001).schedule.at;
    const day = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const days = (day(date) - day(new Date())) / 86400000;
    assert.equal(app.elements["ring-count"].textContent, String(days));
    assert.equal(app.elements["ring-unit"].textContent, days === 1 ? "day" : "days");
    app.plugin.checkPermissions = async () => ({ display: "denied" });
    app.events.visibilitychange();
    await settle();
    assert.equal(app.elements["ring-count"].textContent, "");
    assert.equal(app.elements["ring-unit"].textContent, "");
  }
});
