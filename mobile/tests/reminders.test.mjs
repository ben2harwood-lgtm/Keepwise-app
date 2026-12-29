import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { setImmediate as settle } from "node:timers/promises";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const reject = async () => { throw new Error("plugin unavailable"); };

function home(saved = "off", overrides = {}, App, Preferences) {
  const events = {}, elements = {};
  const listen = (name, fn) => { events[name] = fn; };
  const radios = ["off", "monthly", "quarterly"].map(value => ({
    value, addEventListener(name, fn) { this[name] = fn; },
  }));
  const pending = new Map([[22, { id: 22 }]]);
  // Like the Android plugin: a reminder that has fired keeps its record, so getPending() still lists it and
  // cancel() can't remove it. getAll({ state: "SCHEDULED" }) lists only the ones still to come, "TRIGGERED" the
  // fired ones. S1: a fired record stays until it is tapped or swiped, through reboots and cancels, so it isn't
  // always showing: getDeliveredNotifications() lists only those in the shade (showing). Scheduling an id replaces
  // its record and dismisses it if it is showing (recorded in dismissed).
  const delivered = new Map();
  const showing = new Set();
  const dismissed = [];
  const plugin = {
    addListener: listen,
    requestPermissions: async () => ({ display: "granted" }),
    checkPermissions: async () => ({ display: "granted" }),
    getPending: async () => ({ notifications: [...pending.values(), ...delivered.values()] }),
    getDeliveredNotifications: async () => ({ notifications: [...showing].map(id => ({ id })) }),
    getAll: async ({ state } = {}) => ({
      notifications: state === "SCHEDULED" ? [...pending.values()] : state === "TRIGGERED" ? [...delivered.values()]
        : [...pending.values(), ...delivered.values()],
    }),
    async cancel({ notifications }) { notifications.forEach(n => pending.delete(n.id)); },
    async schedule({ notifications }) {
      notifications.forEach(n => {
        delivered.delete(n.id);
        if (showing.delete(n.id)) dismissed.push(n.id);
        pending.set(n.id, n);
      });
    },
    ...overrides,
  };
  const context = vm.createContext({
    Capacitor: { Plugins: { LocalNotifications: plugin, App, Preferences } },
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
    context, plugin, pending, delivered, showing, dismissed, events, elements,
    // Our reminders still to come, soonest first.
    ours: () => [...pending.values()].filter(n => n.id !== 22).sort((a, b) => a.schedule.at - b.schedule.at),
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

test("Q03 J01-3: with permission denied the choice is kept, nothing is scheduled, and Settings is explained", async () => {
  const app = home("off", { requestPermissions: async () => ({ display: "denied" }), checkPermissions: async () => ({ display: "denied" }) });
  await settle();
  app.choose("monthly");
  await settle();
  app.check("monthly", 0);
  assert.match(app.status(), /Settings/);
  assert.equal(app.elements["ring-count"].textContent, "", "nothing counts down while nothing is scheduled");
  // Permission comes back (the person turned it on in Settings): the next resume schedules the kept choice,
  // without asking again.
  app.plugin.requestPermissions = reject;
  app.plugin.checkPermissions = async () => ({ display: "granted" });
  app.events.visibilitychange();
  await settle();
  app.check("monthly", 12);
  assert.equal(app.status(), "12 monthly reminders scheduled. Timing can vary.");
});

test("returning after revocation cancels without another permission prompt, and keeps the choice for later", async () => {
  const app = home("quarterly", { requestPermissions: reject });
  await settle();
  app.check("quarterly", 8);
  app.plugin.checkPermissions = async () => ({ display: "denied" });
  app.events.visibilitychange();
  await settle();
  app.check("quarterly", 0);
  assert.match(app.status(), /Settings/);
  app.plugin.checkPermissions = async () => ({ display: "granted" });
  app.events.visibilitychange();
  await settle();
  app.check("quarterly", 8);
});

test("Q03 J01-3: choosing Off with permission denied cancels everything and asks nothing", async () => {
  let asked = 0;
  const app = home("monthly", { requestPermissions: async () => { asked++; return { display: "denied" }; } });
  await settle();
  app.check("monthly", 12);
  app.choose("off");
  await settle();
  app.check("off", 0);
  assert.equal(asked, 0);
  assert.equal(app.status(), "Off.");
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
  // The radio shows what is still in force; the family's Off stays saved, so the next open tries again.
  assert.equal(app.saved(), "off");
  assert.equal(app.pending.size - 1, 12);
  assert.match(app.status(), /try again/i);
  app.plugin.cancel = async () => {};
  app.choose("off");
  await settle();
  assert.equal(app.saved(), "off");
  assert.equal(app.pending.size - 1, 12);
});

test("failed reschedule keeps the old batch and the family's choice, and a retry completes it", async () => {
  const app = home("monthly");
  await settle();
  const schedule = app.plugin.schedule;
  app.plugin.schedule = async ({ notifications }) => {
    await schedule({ notifications: notifications.slice(0, 2) });
    throw new Error("partial schedule");
  };
  app.choose("quarterly");
  await settle();
  // J01-4: nothing was cancelled before the new batch was in place (the 12 monthly ones are all still there), and
  // the choice is still saved for a retry.
  const logic = app.context.KWLogic;
  const monthly = logic.reminderDates("monthly", new Date()).map(logic.reminderId);
  assert.ok(monthly.every(id => app.pending.has(id)));
  assert.equal(app.saved(), "quarterly");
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
    assert.doesNotMatch(JSON.stringify(app.ours()), /library/);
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
  // J01-9: on Android, check-in opens only for a reminder carrying this install's token.
  const openCheckIn = read("android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java").split("public void openCheckIn(")[1].split("\n    }")[0];
  assert.match(openCheckIn, /if \(!ReminderToken\.matches\(prefs\(\), token\) \|\| !ReminderTaps\.take\(\)\) return;[\s\S]*getLocalUrl\(\) \+ "\/check-in\.html"/);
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
  // H10 J01-4: the committed build has no accounts, so the member link stays hidden, online or not.
  assert.equal(ctx.KW_ACCOUNTS, false);
  ctx.navigator.onLine = true;
  events.online();
  assert.equal(link.href, undefined);
  assert.equal(link.hidden, true);
  ctx.KW_ACCOUNTS = true;
  events.online();
  assert.equal(link.hidden, false);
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
  app.check("monthly", 0);
});

test("unverified partial reminders never leave a stored Off, and keep the family's choice", async () => {
  const app = home();
  await settle();
  const schedule = app.plugin.schedule;
  app.plugin.schedule = async ({ notifications }) => schedule({ notifications: notifications.slice(0, 2) });
  app.plugin.cancel = reject;
  app.choose("monthly");
  await settle();
  assert.match(app.status(), /may still arrive/);
  assert.equal(app.saved(), "monthly");
  assert.equal(app.pending.size, 3);
});

test("failed inspection does not claim success and a retry reconciles", async () => {
  const app = home("monthly");
  await settle();
  const getAll = app.plugin.getAll;
  app.plugin.getAll = reject;
  app.choose("off");
  await settle();
  assert.match(app.status(), /may still arrive/);
  app.plugin.getAll = getAll;
  app.choose("off");
  await settle();
  app.check("off", 0);
});

test("resuming with a full batch and unchanged permissions leaves the dates alone", async () => {
  const app = home("monthly");
  await settle();
  const first = app.ours()[0];
  app.events.visibilitychange();
  await settle();
  app.check("monthly", 12);
  assert.equal(app.pending.get(first.id), first);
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
    const date = app.ours()[0].schedule.at;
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

test("J01-4: a reminder that has fired and is still in the shade is never dismissed by the top-up", async () => {
  const app = home("monthly");
  await settle();
  app.check("monthly", 12);
  // The first reminder fires and stays unread: Android keeps its record, outside the scheduled ones.
  const fired = app.ours()[0];
  app.delivered.set(fired.id, fired);
  app.showing.add(fired.id);
  app.pending.delete(fired.id);
  const scheduled = [];
  const schedule = app.plugin.schedule;
  app.plugin.schedule = async args => { scheduled.push(...args.notifications.map(n => n.id)); await schedule(args); };
  app.plugin.cancel = async ({ notifications }) => {
    assert.ok(notifications.every(n => !app.delivered.has(n.id)), "never cancels a delivered reminder");
    notifications.forEach(n => app.pending.delete(n.id));
  };
  // A month later: the next twelve are the eleven still scheduled and one new one, under a new id.
  const later = new Date(fired.schedule.at.getTime() + 60_000);
  const RealDate = vm.runInContext("Date", app.context);
  app.context.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [later.getTime()])); } };
  app.events.visibilitychange();
  await settle();
  app.context.Date = RealDate;
  app.check("monthly", 12);
  assert.equal(scheduled.length, 1, "only the missing reminder is scheduled");
  assert.notEqual(scheduled[0], fired.id);
  assert.deepEqual(app.dismissed, []);
  assert.ok(app.delivered.has(fired.id), "the unread reminder stays where it is");
});

test("S1: an old fired record that is no longer showing doesn't stop its id being used again", async () => {
  const logic = home("off").context.KWLogic;
  const at = logic.reminderDates("monthly", new Date())[0];
  const id = logic.reminderId(at);
  // The plugin still keeps the record of a reminder 36 months earlier under the same id, long since gone from view.
  const old = new Date(at); old.setMonth(old.getMonth() - 36);
  const app = home("monthly");
  app.delivered.set(id, { id, extra: { at: old.getTime() } });
  await settle();
  app.check("monthly", 12);
  assert.equal(app.pending.get(id).extra.at, at.getTime(), "this month's reminder is scheduled under the reused id");
  assert.match(app.status(), /12 monthly reminders scheduled/);
  assert.deepEqual(app.dismissed, []);
});

test("S1: a reminder still showing under that id is left alone, and the full count isn't claimed", async () => {
  const logic = home("off").context.KWLogic;
  const at = logic.reminderDates("monthly", new Date())[0];
  const id = logic.reminderId(at);
  const old = new Date(at); old.setMonth(old.getMonth() - 36);
  const app = home("monthly");
  app.delivered.set(id, { id, extra: { at: old.getTime() } });
  app.showing.add(id);
  await settle();
  app.check("monthly", 11);
  assert.ok(!app.pending.has(id));
  assert.deepEqual(app.dismissed, []);
  assert.doesNotMatch(app.status(), /12 monthly/);
});

test("J01-4: only missing reminders are scheduled; the old ones go only after the new schedule is checked", async () => {
  const app = home("monthly");
  await settle();
  const logic = app.context.KWLogic;
  const now = new Date();
  const monthly = logic.reminderDates("monthly", now).map(logic.reminderId);
  const quarterly = logic.reminderDates("quarterly", now).map(logic.reminderId);
  const calls = [];
  const { schedule, cancel } = app.plugin;
  app.plugin.schedule = async args => { calls.push(["schedule", args.notifications.map(n => n.id)]); await schedule(args); };
  app.plugin.cancel = async args => { calls.push(["cancel", args.notifications.map(n => n.id)]); await cancel(args); };
  app.choose("quarterly");
  await settle();
  app.check("quarterly", 8);
  assert.equal(JSON.stringify(calls), JSON.stringify([
    ["schedule", quarterly.filter(id => !monthly.includes(id))],
    ["cancel", monthly.filter(id => !quarterly.includes(id))],
  ]));
  assert.deepEqual(app.dismissed, []);
});

test("J01-4: switching Off cancels every KeepWise reminder id, whatever the plugin lists", async () => {
  const app = home("monthly");
  await settle();
  let cancelled;
  const cancel = app.plugin.cancel;
  app.plugin.cancel = async args => { cancelled = args.notifications.map(n => n.id); await cancel(args); };
  app.choose("off");
  await settle();
  app.check("off", 0);
  assert.equal(JSON.stringify(cancelled), JSON.stringify(app.context.KWLogic.reminderIds()));
});

test("J01-4: each reminder carries its date, and a changed date is scheduled again", async () => {
  const app = home("monthly");
  await settle();
  const first = app.ours()[0];
  assert.equal(first.extra.at, first.schedule.at.getTime());
  // The record says another date (a time zone change, say): only that one is scheduled again.
  app.pending.set(first.id, { ...first, extra: { at: first.extra.at - 3600_000 } });
  const scheduled = [];
  const schedule = app.plugin.schedule;
  app.plugin.schedule = async args => { scheduled.push(...args.notifications.map(n => n.id)); await schedule(args); };
  app.choose("monthly");
  await settle();
  app.check("monthly", 12);
  assert.deepEqual(scheduled, [first.id]);
});

test("J01-8: a reminder channel switched off in Android settings never reports reminders as set", async () => {
  for (const importance of [0, undefined]) {
    const app = home("monthly", {
      listChannels: async () => ({ channels: importance === undefined ? [] : [{ id: "default", importance }] }),
    });
    app.context.Capacitor.getPlatform = () => "android";
    await settle();
    app.events.visibilitychange();
    await settle();
    // The choice and the reminders are kept, but no count and no "scheduled" line. roll-112 Q02 J01-13: the approved
    // "Notifications are off" line says why, so the status is never silent.
    assert.equal(app.saved(), "monthly");
    assert.equal(app.ours().length, 12);
    assert.equal(app.elements["ring-count"].textContent, "");
    assert.match(app.status(), /^Notifications are off for KeepWise\./);
  }
  const on = home("monthly", { listChannels: async () => ({ channels: [{ id: "default", importance: 3 }] }) });
  on.context.Capacitor.getPlatform = () => "android";
  await settle();
  assert.match(on.status(), /12 monthly reminders scheduled/);
});

test("J01-9: each Android reminder carries this install's token, and old ones without it are scheduled again", async () => {
  const app = home("monthly");
  app.context.Capacitor.Plugins.StoreRules = { reminderToken: async () => ({ token: "a".repeat(32) }) };
  app.events.visibilitychange();
  await settle();
  app.check("monthly", 12);
  assert.ok(app.ours().every(n => n.extra.token === "a".repeat(32)));
});

test("J01-7: every reminder is scheduled as inexact, so Android never opens the exact-alarm settings", async () => {
  for (const choice of ["monthly", "quarterly"]) {
    const app = home(choice);
    await settle();
    const ours = [...app.pending.values()].filter(n => n.id !== 22);
    assert.ok(ours.length > 0);
    for (const n of ours) assert.equal(n.isExactNotification, false);
  }
});

// Q03 J01-4: the choice in native storage (Capacitor Preferences), moved once from localStorage.
function preferences(initial = {}, { failSet = false } = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    get: async ({ key }) => ({ value: store.has(key) ? store.get(key) : null }),
    async set({ key, value }) { if (failSet) throw new Error("write failed"); store.set(key, value); },
    async remove({ key }) { store.delete(key); },
  };
}

test("Q03 J01-4: an older choice in localStorage moves to native storage once, then localStorage is cleared", async () => {
  const prefs = preferences();
  const app = home("monthly", {}, undefined, prefs);
  await settle();
  assert.equal(prefs.store.get("kw.reminder"), "monthly");
  assert.equal(app.saved(), null, "removed from localStorage after the copy was written");
  assert.equal(app.ours().length, 12);
  // Later changes go to native storage only.
  app.choose("quarterly");
  await settle();
  assert.equal(prefs.store.get("kw.reminder"), "quarterly");
  assert.equal(app.saved(), null);
  assert.equal(app.ours().length, 8);
});

test("Q03 J01-4: native storage wins over a stale localStorage value, and a failed move keeps the old copy", async () => {
  const prefs = preferences({ "kw.reminder": "quarterly" });
  const app = home("monthly", {}, undefined, prefs);
  await settle();
  assert.equal(app.ours().length, 8, "the native choice is the one used");
  const failing = preferences({}, { failSet: true });
  const kept = home("monthly", {}, undefined, failing);
  await settle();
  assert.equal(kept.saved(), "monthly", "never removed when the native copy wasn't written");
  assert.equal(failing.store.size, 0);
});

test("Q03 J01-4: pages without the reminder card (account deletion) never touch reminders or widgets", async () => {
  const calls = [];
  const spy = new Proxy({}, { get: (_, name) => (...args) => { calls.push(name); return Promise.resolve({ notifications: [], value: null }); } });
  const context = vm.createContext({
    Capacitor: { Plugins: { LocalNotifications: spy, Preferences: spy, Widgets: spy } },
    navigator: { onLine: true }, location: { hash: "" },
    localStorage: { getItem: () => "monthly", setItem() { calls.push("localStorage.setItem"); }, removeItem() {} },
    addEventListener() {},
    document: {
      addEventListener() {}, visibilityState: "visible",
      getElementById: () => ({ addEventListener() {}, setAttribute() {}, querySelectorAll: () => [] }),
      querySelectorAll: () => [],
    },
  });
  context.window = context;
  vm.runInContext(read("www/logic.js"), context);
  const app = read("www/app.js");
  vm.runInContext(app.slice(app.lastIndexOf("(function () {")), context);
  await settle(); await settle(); await settle();
  assert.deepEqual(calls, []);
  assert.match(read("www/account-deletion.html"), /<script src="app\.js"><\/script>/);
  assert.match(app, /if \(!radios\.length\) return;\s*const prefs = window\.Capacitor\?\.Plugins\?\.Preferences;/);
});

test("Q03 J01-4: the Preferences plugin is installed in both apps", () => {
  assert.match(read("package.json"), /"@capacitor\/preferences": "\^9\./);
  assert.match(read("ios/App/CapApp-SPM/Package.swift"), /\.product\(name: "CapacitorPreferences", package: "CapacitorPreferences"\)/);
  assert.match(read("ios/App/CapApp-SPM/Package.swift"), /platforms: \[\.iOS\(\.v16\)\]/);
  assert.match(read("android/capacitor.settings.gradle"), /include ':capacitor-preferences'/);
  assert.match(read("android/app/capacitor.build.gradle"), /implementation project\(':capacitor-preferences'\)/);
});

test("Q03 J01-4: no choice stored anywhere is unknown, not Off: scheduled reminders are kept", async () => {
  // A complete monthly batch, then both stores emptied (the system cleared the web view, say).
  const first = home("monthly", {}, undefined, preferences());
  await settle();
  const batch = first.ours();
  assert.equal(batch.length, 12);
  for (const prefs of [preferences(), undefined]) {
    const app = home(null, {}, undefined, prefs);
    batch.forEach(n => app.pending.set(n.id, n));
    await settle();
    assert.equal(app.ours().length, 12, "nothing cancelled");
    assert.deepEqual(app.ours().map(n => n.id), batch.map(n => n.id));
    assert.equal(app.status(), "12 monthly reminders scheduled. Timing can vary.");
    assert.equal(prefs ? prefs.store.has("kw.reminder") : app.saved() !== null, false, "nothing written as the choice");
  }
  // Not one complete batch: still kept, and said to be unknown.
  const partial = home(null, {}, undefined, preferences());
  batch.slice(0, 5).forEach(n => partial.pending.set(n.id, n));
  await settle();
  assert.equal(partial.ours().length, 5);
  assert.match(partial.status(), /Could not confirm reminders/);
  // Nothing scheduled and nothing stored (a first start): Off, as before.
  const fresh = home(null, {}, undefined, preferences());
  await settle();
  assert.equal(fresh.ours().length, 0);
  assert.equal(fresh.status(), "Off.");
});

test("roll-86 Q03 J01-8: a schedule found without a saved choice is reported as set only with permission and the channel on", () => {
  const app = read("www/app.js");
  const body = app.slice(app.indexOf("async function unknownChoice"), app.indexOf("async function update("));
  assert.match(body, /if \(!exactly\(list, found, tok\)\) continue;[\s\S]*const permission = await notes\.checkPermissions\(\)\.catch\(\(\) => null\);\s*if \(permission\?\.display !== "granted"\) return \[value, denied, false\];\s*if \(await channelBlocked\(\)\) return \[value, denied, false\];\s*return \[value, describe\(value, list\.length\), true\];/);
});
