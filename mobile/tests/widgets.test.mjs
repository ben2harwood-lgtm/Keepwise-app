// A5 Home Screen widgets (Android first): what the widgets may hold, where a tap goes, and the home's hand-over.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { setImmediate as settle } from "node:timers/promises";
import { createRequire } from "node:module";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
/** The page scripts/build-offline-emergency.mjs makes; in the apps only once the help switches come off. */
const rebuilt = page => page.includes("scripts/build-offline-emergency.mjs");
const java = name => read(`android/app/src/main/java/uk/keepwise/app/${name}.java`);
const res = path => read(`android/app/src/main/res/${path}`);
const logic = createRequire(import.meta.url)("../www/logic.js");

function home(saved, Widgets, extra = {}) {
  const pending = new Map();
  const elements = {};
  const radios = ["off", "monthly", "quarterly"].map(value => ({ value, addEventListener(name, fn) { this[name] = fn; } }));
  const notes = {
    addListener() {},
    requestPermissions: async () => ({ display: "granted" }),
    checkPermissions: async () => ({ display: "granted" }),
    getPending: async () => ({ notifications: [...pending.values()] }),
    getAll: async ({ state } = {}) => ({ notifications: state === "TRIGGERED" ? [] : [...pending.values()] }),
    getDeliveredNotifications: async () => ({ notifications: [] }),
    async cancel({ notifications }) { notifications.forEach(n => pending.delete(n.id)); },
    async schedule({ notifications }) { notifications.forEach(n => pending.set(n.id, n)); },
  };
  const context = vm.createContext({
    ...extra,
    Capacitor: { Plugins: { LocalNotifications: notes, Widgets } },
    navigator: { onLine: false }, location: { hash: "" },
    localStorage: { getItem: () => saved, setItem(key, value) { saved = value; }, removeItem() { saved = null; } },
    addEventListener() {},
    document: {
      addEventListener() {}, visibilityState: "visible",
      getElementById(id) { return elements[id] ??= { addEventListener() {}, setAttribute(k, v) { this[k] = v; } }; },
      querySelectorAll(selector) { return selector === "[data-site]" ? [] : radios; },
    },
  });
  context.window = context;
  for (const file of ["logic.js", "app.js"]) vm.runInContext(read("www/" + file), context);
  return {
    choose(value) {
      radios.forEach(r => { r.checked = r.value === value; });
      radios.find(r => r.checked).change();
    },
  };
}

test("the home hands the widgets only the reminder choice, once it is confirmed, and when its schedule ends", async () => {
  const sent = [];
  const app = home("off", { update: async data => { sent.push(JSON.stringify(data)); } });
  await settle();
  assert.deepEqual(sent, ['{"checkIn":"off"}']);
  app.choose("quarterly");
  await settle();
  // J09-8: the last of the 8 quarterly reminders just scheduled.
  const until = logic.reminderDates("quarterly", new Date()).at(-1).getTime();
  assert.equal(sent.at(-1), JSON.stringify({ checkIn: "quarterly", until }));
  app.choose("off");
  await settle();
  assert.equal(sent.at(-1), '{"checkIn":"off"}');
});

test("a failed hand-over to the widgets is tried again, but never over a newer one (J09-8)", async () => {
  const sent = [];
  let failures = 2;
  const timers = [];
  home("off", { update: async data => {
    sent.push(JSON.stringify(data));
    if (failures-- > 0) throw new Error("not now");
  } }, { setTimeout: (fn, ms) => { timers.push(ms); fn(); } });
  for (let i = 0; i < 10; i++) await settle();
  // Switching reminders off reaches the widget even after two failures: three tries in all, a second apart.
  assert.deepEqual(sent, ['{"checkIn":"off"}', '{"checkIn":"off"}', '{"checkIn":"off"}']);
  assert.deepEqual(timers, [1000, 1000]);
  // It gives up after three tries.
  const gaveUp = [];
  home("off", { update: async data => { gaveUp.push(data); throw new Error("refused"); } }, { setTimeout: (fn) => fn() });
  for (let i = 0; i < 10; i++) await settle();
  assert.equal(gaveUp.length, 3);
});

test("without the widget bridge (iPhone, a browser) or when it fails, the home carries on", async () => {
  home("monthly", undefined);
  home("monthly", { update: async () => { throw new Error("refused"); } });
  home("monthly", { update() { throw new Error("refused"); } });
  await settle();
});

test("Java counts the same days as the home ring (logic.js reminderProgress)", () => {
  const test = read("android/app/src/test/java/uk/keepwise/app/WidgetDataTest.java");
  const cases = [...test.matchAll(/assertEquals\((\d+), WidgetData\.daysUntil\("(\w+)", at\((\d+), (\d+), (\d+), (\d+), (\d+)\)\)\)/g)];
  assert.ok(cases.length >= 10);
  for (const [, days, choice, y, m, d, h, min] of cases) {
    const now = new Date(+y, +m - 1, +d, +h, +min);
    assert.equal(logic.reminderProgress(choice, now).days, +days, `${choice} ${now}`);
  }
});

test("taps are explicit, immutable and go to fixed bundled pages", () => {
  const widgets = java("Widgets");
  // J09-5: taps go to the private (not exported) WidgetTapActivity, which hands the fixed page over in the process.
  assert.match(widgets, /new Intent\(context, WidgetTapActivity\.class\)/);
  assert.match(widgets, /PendingIntent\.FLAG_IMMUTABLE/);
  assert.doesNotMatch(widgets, /FLAG_MUTABLE|ACTION_CALL|tel:|http/);
  assert.match(java("WidgetData"), /"emergency\.html"[\s\S]*"check-in\.html"[\s\S]*"lock\.html#card"/);
  const tap = java("WidgetTapActivity");
  assert.match(tap, /WidgetData\.page\(getIntent\(\)\.getStringExtra\(WidgetData\.EXTRA\)\)/);
  assert.match(tap, /Widgets\.handOff\(page\);/);
  // J01-1: Who to contact opens its own offline screen straight away, never through the hand-off or the main web view.
  assert.match(tap, /if \(WidgetData\.CONTACT_PAGE\.equals\(page\)\) \{[\s\S]*?startActivity\(EmergencyActivity\.intent\(this\)\)[\s\S]*?\} else if \(page != null\) \{\s*Widgets\.handOff\(page\);/);
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /android:name="\.WidgetTapActivity"[^>]*android:exported="false"/);
  // MainActivity is exported (the launcher): there the action alone opens nothing and no extra chooses a page.
  const take = widgets.split("static String take(Intent intent) {")[1].split("\n    }")[0];
  assert.match(take, /return takeHandOff\(\);/);
  assert.doesNotMatch(take, /getStringExtra|WidgetData\.page/);
  // The receivers aren't exported either: only the system delivers their updates and clock broadcasts.
  for (const name of ["ContactWidget", "CheckInWidget", "CodeWordWidget"]) {
    assert.match(manifest, new RegExp(`<receiver android:name="\\.${name}"[^>]*android:exported="false">`), name);
  }
  assert.match(java("MainActivity"), /setIntent\(intent\);\s*openShared\(intent\);\s*openWidget\(intent\);/);
  // J09-9: a waiting or still-reading shared picture (or its failure note) can't replace the widget's page later.
  assert.match(java("MainActivity").split("private void openWidget(Intent intent) {")[1].split("\n    }")[0],
    /pending\.cancel\(\);\s*reads\.replace\([^;]*\);\s*rules\.openFromWidget\(page\);/);
  // J09-1: the page about to load decides the lock (CLM-8810). The tap's page is tracked until it arrives; until then
  // the page being left stays covered, any queued lock screen is dropped, and no new one is queued.
  const plugin = java("StoreRulesPlugin");
  const open = plugin.split("void openFromWidget(String page) {")[1].split("\n    }")[0];
  assert.match(open, /widgetPage = target;/);
  assert.match(open, /supersedeQueuedLock\(\);/);
  assert.match(open, /view\(\)\.setVisibility\(View\.INVISIBLE\);/);
  assert.match(open, /view\(\)\.post\(\(\) -> \{ if \(tap == widgetTap && target\.equals\(widgetPage\)\) view\(\)\.loadUrl\(target\); \}\);/);
  assert.match(open, /checkWidgetPage\(tap, target, 1\);/);
  assert.doesNotMatch(open, /openingShare/);
  const intercept = plugin.split("private boolean intercept(String target) {")[1].split("\n    }")[0];
  assert.match(intercept, /if \(!HouseholdLock\.requiresUnlock\(target\) \|\| session\.unlocked \|\| !enabled\(\)\) return false;\s*(\/\/[^\n]*\n\s*)*if \(widgetPage != null( \|\| coveredUntilDrawn)?\) return true;/);
  // It is shown only once it has arrived, and if it never does, Home opens (never the lock screen).
  // J09-4: shown once drawn (pageCommitVisible) or by its own check, never by the page-loaded path.
  assert.match(plugin.split("void pageLoaded(WebView web) {")[1], /^[\s\S]*?if \(widgetPage != null \|\| awaitingLockPage\) return;\s*intercept\(web\.getUrl\(\)\);\s*\}/);
  // J01-15: a newer widget tap retires a share's cover and its timer, keeping its own.
  assert.match(open, /widgetFrom = drawnDocument;\s*(\/\/[^\n]*\n\s*)*coveredUntilDrawn = false;\s*drawWait\+\+;/);
  assert.match(plugin.split("void pageCommitVisible(String url) {")[1], /^\s*(\/\/[^\n]*\n\s*)*if \(StoreRules\.isBlocked\(url\)\) \{\s*view\(\)\.setVisibility\(View\.INVISIBLE\);\s*leaveBlockedPage\(\);\s*return;\s*\}\s*(\/\/[^\n]*\n\s*)*drawnDocument = url;[\s\S]*?if \(widgetPageArrived\(url\)\) return;/);
  const wait = plugin.split("private void checkWidgetPage(")[1].split("\n    }")[0];
  // J01-2: if it never arrives, the bundled Home, covered until drawn (openSafeHome). Without a draw signal only a
  // #fragment change within the page already on screen counts as arrived.
  assert.match(wait, /default:\s*openSafeHome\(\);/);
  assert.match(wait, /target\.equals\(view\(\)\.getUrl\(\)\) && HouseholdLock\.sameDocument\(widgetFrom, target\)/);
});

test("the check-in widget redraws when the date, time or time zone changes, with no new permission", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  const receiver = manifest.split('android:name=".CheckInWidget"')[1].split("</receiver>")[0];
  // Intent.ACTION_TIME_CHANGED is the "android.intent.action.TIME_SET" broadcast.
  for (const [action, constant] of [["DATE_CHANGED", "DATE_CHANGED"], ["TIME_SET", "TIME_CHANGED"], ["TIMEZONE_CHANGED", "TIMEZONE_CHANGED"]]) {
    assert.match(receiver, new RegExp(`android\\.intent\\.action\\.${action}"`));
    assert.match(java("CheckInWidget"), new RegExp(`Intent\\.ACTION_${constant}\\b`));
  }
  assert.match(java("CheckInWidget"), /Widgets\.refresh\(context\);/);
});

test("widgets stay on the Home Screen, read no network and add no permissions", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  const permissions = [...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(permissions.sort(), [
    "android.permission.ACCESS_NETWORK_STATE", "android.permission.INTERNET", "android.permission.POST_NOTIFICATIONS",
    "android.permission.SCHEDULE_EXACT_ALARM", "android.permission.USE_BIOMETRIC",
  ]);
  for (const name of ["ContactWidget", "CheckInWidget", "CodeWordWidget"]) assert.match(manifest, new RegExp(`android:name="\\.${name}"`));
  const infos = readdirSync(new URL("../android/app/src/main/res/xml/", import.meta.url)).filter(f => f.startsWith("widget_"));
  assert.deepEqual(infos.sort(), ["widget_check_in.xml", "widget_code_word.xml", "widget_contact.xml"]);
  for (const info of infos) {
    // Older Android: Home Screen is the only category, with nothing about the lock screen.
    assert.match(res("xml/" + info), /android:widgetCategory="home_screen"/);
    assert.doesNotMatch(res("xml/" + info), /keyguard/);
    // J09-2: from API 36, home_screen alone no longer keeps a widget off the lock screen; not_keyguard does.
    const v36 = res("xml-v36/" + info);
    const category = v36.match(/android:widgetCategory="([^"]+)"/)?.[1].split("|");
    assert.deepEqual(category?.sort(), ["home_screen", "not_keyguard"], info);
    // Otherwise the same widget as on older Android.
    const attributes = (xml) => xml.replace(/<!--[\s\S]*?-->/g, "").replace(/android:widgetCategory="[^"]+"/, "");
    assert.equal(attributes(v36), attributes(res("xml/" + info)), info);
  }
  const v36 = readdirSync(new URL("../android/app/src/main/res/xml-v36/", import.meta.url)).filter(f => f.startsWith("widget_"));
  assert.deepEqual(v36.sort(), infos.sort());
  for (const name of ["Widgets", "WidgetData", "WidgetsPlugin", "ContactWidget", "CheckInWidget", "CodeWordWidget"]) {
    assert.doesNotMatch(java(name), /java\.net|HttpURLConnection|URL\(|WebView\b(?!\(\))|loadUrl/, name);
  }
});

test("widgets are big enough for their words and count at larger text sizes (J09-10)", () => {
  const dp = (xml, name) => Number(xml.match(new RegExp(`android:${name}="(\\d+)dp"`))[1]);
  for (const dir of ["xml", "xml-v36"]) {
    // Label: 12dp padding each side, a 28dp icon and 10dp gap leave room for the title (was 48dp at 110dp wide).
    for (const info of ["widget_contact.xml", "widget_code_word.xml"]) {
      assert.ok(dp(res(`${dir}/${info}`), "minWidth") - 12 * 2 - 28 - 10 >= 110, `${dir}/${info}`);
      // J01-12: two lines of the 16sp title at 200% text (1.2 line height), inside 12dp padding top and bottom.
      assert.ok(dp(res(`${dir}/${info}`), "minHeight") - 12 * 2 >= 2 * 16 * 2 * 1.2, `${dir}/${info}`);
    }
    // Check-in: two title lines and the large count, with padding, at 1.3 times the text size.
    assert.ok(dp(res(`${dir}/widget_check_in.xml`), "minHeight") >= 110, dir);
  }
});

test("the code word widget has no word to show, and Who to contact shows no names or numbers", () => {
  assert.match(java("CodeWordWidget"), /R\.string\.widget_code_word/);
  assert.match(java("ContactWidget"), /R\.string\.widget_contact/);
  // The label layout's only text is the fixed title from strings.xml.
  const label = res("layout/widget_label.xml");
  assert.equal([...label.matchAll(/<TextView/g)].length, 1);
  assert.doesNotMatch(java("Widgets").split("static RemoteViews label")[1].split("static RemoteViews checkInViews")[0],
    /getString\((?!text\))|prefs|checkIn/);
  // The plugin takes one checked value and only from the bundled pages.
  const plugin = java("WidgetsPlugin");
  assert.match(plugin, /WidgetData\.checkIn\(keys, data\.opt\(WidgetData\.KEY\), data\.opt\(WidgetData\.UNTIL\)\)/);
  assert.match(plugin, /url\.startsWith\(getBridge\(\)\.getLocalUrl\(\) \+ "\/"\)/);
  // J09-6: main frame only (no JavascriptInterface bridge), and never a call left over from a page that has gone.
  assert.match(plugin, /WebViewFeature\.WEB_MESSAGE_LISTENER/);
  assert.match(plugin, /isUsingLegacyBridge\(\)/);
  // J01-10: the page is the one open when the call arrived through the main-frame listener (on the main thread);
  // a call with no such record (the any-frame fallback bridge) is refused.
  assert.match(plugin, /Integer page = received\.remove\(call\.getCallbackId\(\)\);\s*if \(page == null\) \{\s*call\.reject\("Not available here"\);\s*return;/);
  assert.match(plugin, /if \(!mainFrameOnlyBridge\(\) \|\| page != pages\)/);
  assert.match(plugin, /if \(Looper\.myLooper\(\) != Looper\.getMainLooper\(\) \|\| !"Widgets"\.equals\(message\.getString\("pluginId"\)\)\) return;\s*String id = message\.getString\("callbackId"\);\s*if \(id != null\) received\.put\(id, pages\);/);
  assert.match(java("MainActivity"), /bridge\.registerInterceptor\("message", message -> \{\s*WidgetsPlugin\.received\(message\);\s*(StoreRulesPlugin\.received\(message\);\s*)?calls\.intercept\(message\);/);
  assert.match(java("MainActivity"), /super\.onPageStarted\(view, url, icon\);\s*WidgetsPlugin\.pageStarted\(\);/);
});

test("widget lines are the home screen's own, with their claims", () => {
  const { claims } = JSON.parse(read("../content/claims/register.json"));
  const strings = res("values/strings.xml");
  const wording = name => strings.match(new RegExp(`name="${name}">([^<]+)<`))[1];
  for (const [name, id] of [["widget_check_in", "CLM-4170"], ["widget_code_word", "CLM-8805"]]) {
    const claim = claims.find(c => c.id === id);
    assert.equal(claim.wording, wording(name), id);
    assert.ok(claim.sources.includes("mobile/android/app/src/main/res/values/strings.xml"), id);
  }
  const index = read("www/index.html");
  assert.match(index, /<a class="button--urgent" href="emergency\.html">Who to contact<\/a>/);
  assert.equal(wording("widget_contact"), "Who to contact");
  for (const name of ["widget_check_in", "widget_code_word", "widget_day", "widget_days"]) {
    assert.ok((index + read("www/lock-settings.js") + read("www/app.js")).includes(wording(name)), name);
  }
});

test("J01-1: Who to contact opens the bundled offline help page in its own screen, with nothing to wait for", () => {
  const screen = java("EmergencyActivity");
  // The approved offline copy of the website's /emergency page, from the app's own files; no new wording.
  assert.match(screen, /PAGE = "https:\/\/" \+ HOST \+ "\/assets\/public\/emergency\.html"/);
  // The held page's heading until the help switches come off; then the rebuilt page, the same file as mobile/held.
  const page = read("www/emergency.html");
  if (rebuilt(page)) assert.equal(page, read("held/emergency.html"));
  else assert.ok(page.includes("Who to contact <span>right now</span>"));
  assert.match(screen, /new WebViewAssetLoader\.AssetsPathHandler\(this\)/);
  assert.match(screen, /setJavaScriptEnabled\(false\)/);
  assert.match(screen, /setAllowFileAccess\(false\)/);
  assert.match(screen, /setAllowContentAccess\(false\)/);
  // Only the app's own files load; never the network. Links leave the view: numbers to the dialer to confirm.
  assert.match(screen, /return file != null \? file : new WebResourceResponse\("text\/plain", "utf-8", null\);/);
  assert.match(screen, /shouldOverrideUrlLoading[\s\S]*open\(request\.getUrl\(\)\);\s*return true;/);
  assert.match(screen, /"tel"\.equals\(scheme\)\) \{\s*intent = new Intent\(Intent\.ACTION_DIAL, url\);/);
  assert.doesNotMatch(screen, /ACTION_CALL|Widgets\.handOff|HAND_OFF|StoreRules|getBridge/);
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /<activity\s+android:name="\.EmergencyActivity"[^>]*android:exported="false" \/>/);
});

test("J01-3: any link to the bundled emergency page opens its own screen and drops a waiting picture", () => {
  const main = java("MainActivity");
  const plugin = java("StoreRulesPlugin");
  const screen = main.split("void openEmergencyScreen(String section) {")[1].split("\n    }")[0];
  assert.match(screen, /pending\.cancel\(\);\s*reads\.replace\([^;]*\);\s*startActivity\(EmergencyActivity\.intent\(this, section\)\);/);
  const override = plugin.split("public Boolean shouldOverrideLoad(Uri url) {")[1].split("\n    }")[0];
  assert.match(override, /if \(HouseholdLock\.sameDocument\(local\("emergency\.html"\), stripQuery\(target\)\)\) \{\s*\(\(MainActivity\) getActivity\(\)\)\.openEmergencyScreen\(\);\s*return Boolean\.TRUE;/);
  // Home's own Who to contact button is such a link.
  assert.match(read("www/index.html"), /href="emergency\.html"/);
});

test("J01-9: a reminder action opens check-in only with this install's token; a forged launcher intent does nothing", async () => {
  const main = java("MainActivity");
  const plugin = java("StoreRulesPlugin");
  // MainActivity cancels nothing for an intent that only claims to be a notification action. S2: only a reminder with
  // this install's token takes a turn; any other loses the plugin's extras before Capacitor passes the intent on.
  const reminder = main.split("private void openReminder(Intent intent) {")[1].split("\n    }")[0];
  assert.match(reminder, /if \(ReminderToken\.screen\(getSharedPreferences\(StoreRulesPlugin\.PREFS, MODE_PRIVATE\), intent\)\) \{\s*ReminderTaps\.tapped\(\);/);
  assert.doesNotMatch(reminder, /cancel|replace|loadUrl/);
  const newIntent = main.split("protected void onNewIntent(Intent intent) {")[1].split("\n    }")[0];
  assert.match(newIntent, /openReminder\(intent\);\s*super\.onNewIntent\(intent\);/);
  assert.match(java("StoreRulesPlugin"), /static final String PREFS = "keepwise_app";/);
  // Only after the token is verified is a waiting picture dropped and check-in opened.
  const open = plugin.split("public void openCheckIn(PluginCall call) {")[1].split("\n    }")[0];
  assert.match(open, /call\.resolve\(\);[\s\S]*if \(!ReminderToken\.matches\(prefs\(\), token\) \|\| !ReminderTaps\.take\(\)\) return;\s*\(\(MainActivity\) getActivity\(\)\)\.dropWaitingPicture\(\);/);
  const token = java("ReminderToken");
  assert.match(token, /new SecureRandom\(\)\.nextBytes\(bytes\)/);
  // The plugin's own extras ("Notfication" is its spelling); a forged one has all three removed.
  assert.match(token, /ID_EXTRA = "LocalNotificationId";\s*static final String OBJECT_EXTRA = "LocalNotficationObject";\s*static final String ACTION_EXTRA = "LocalNotificationUserAction";/);
  const screen = token.split("static boolean screen(SharedPreferences prefs, Intent intent) {")[1].split("\n    }")[0];
  assert.match(screen, /if \(matches\(prefs, tokenIn\(notification\)\)\) return Intent\.ACTION_MAIN\.equals\(intent\.getAction\(\)\);\s*try \{\s*intent\.removeExtra\(ID_EXTRA\);\s*intent\.removeExtra\(OBJECT_EXTRA\);\s*intent\.removeExtra\(ACTION_EXTRA\);/);
  assert.match(read("android/app/src/test/java/uk/keepwise/app/WidgetsTest.java"), /aForgedReminderIntentLosesThePluginsExtrasBeforeThePluginSeesIt/);
  assert.match(token, /MessageDigest\.isEqual/);
  assert.match(plugin.split("public void reminderToken(PluginCall call) {")[1].split("\n    }")[0],
    /if \(page == null \|\| !page\.startsWith\(getBridge\(\)\.getLocalUrl\(\) \+ "\/"\)\) \{\s*call\.reject/);
  // The page hands on only the token from the reminder's own extra. A forged launcher intent (another app's notification
  // data, no token) sends none, and an id outside KeepWise's reminders sends nothing at all.
  const sent = [];
  let tap;
  const context = vm.createContext({
    location: { hostname: "localhost" },
    Capacitor: { Plugins: {
      LocalNotifications: { addListener(name, fn) { tap = fn; } },
      StoreRules: { async openCheckIn(args) { sent.push(args.token); } },
    } },
  });
  context.window = context;
  vm.runInContext(read("www/reminder-tap.js"), context);
  await settle();
  tap({ notification: { id: 1001, extra: { token: "b".repeat(32), at: 1 } } });
  tap({ notification: { id: 1001, extra: { path: "/library/household" } } });
  tap({ notification: { id: 1005 } });
  tap({ notification: { id: 4242, extra: { token: "b".repeat(32) } } });
  await settle();
  assert.deepEqual(sent, ["b".repeat(32), "", ""]);
});

test("J01-11: the check-in count shows only where the widget certainly isn't on a lock screen or hub", () => {
  const data = java("WidgetData");
  const safe = data.split("static boolean countSafe(int sdk, int smallestWidthDp, int hostCategory) {")[1].split("\n    }")[0];
  assert.match(safe, /boolean home = hostCategory >= 0 && \(hostCategory & HOME_SCREEN\) != 0 && \(hostCategory & KEYGUARD\) == 0;\s*if \(!home\) return false;/);
  assert.match(safe, /if \(sdk >= 36\) return true;\s*if \(sdk >= 34\) return smallestWidthDp > 0 && smallestWidthDp < 600;/);
  // The JVM constants are Android's own values.
  assert.match(data, /static final int HOME_SCREEN = 1;\s*static final int KEYGUARD = 2;/);
  // Android 16 and later: not_keyguard in the v36 info.
  assert.match(res("xml-v36/widget_check_in.xml"), /android:widgetCategory="home_screen\|not_keyguard"/);
  const widgets = java("Widgets");
  assert.match(widgets, /WidgetData\.countSafe\(Build\.VERSION\.SDK_INT, smallest, category\)/);
  assert.match(widgets, /int days = showCount \? WidgetData\.daysUntil\([^;]*\) : -1;/);
  assert.match(java("CheckInWidget"), /onAppWidgetOptionsChanged[\s\S]*Widgets\.onHomeScreen\(context, options\)/);
});

test("J01-1: if the emergency page's renderer dies, the view goes and the call buttons show", () => {
  const screen = java("EmergencyActivity");
  assert.match(screen, /public boolean onRenderProcessGone\(WebView v, RenderProcessGoneDetail detail\) \{[\s\S]*?removeView\(v\);\s*v\.destroy\(\);\s*page = null;\s*waitingForTop = false;\s*waitingLink = null;\s*showCalls\(\);\s*return true;\s*\}/);
});

test("J01-1: with no working WebView, Who to contact shows the bundled page's own numbers as call buttons", () => {
  const screen = java("EmergencyActivity");
  assert.match(screen, /try \{\s*view = new WebView\(this\);\s*\} catch \(RuntimeException noWebView\) \{\s*(\/\/[^\n]*\n\s*)*showCalls\(\);\s*return;/);
  assert.match(screen, /getAssets\(\)\.open\("public\/emergency\.html"\)/);
  const calls = java("EmergencyCalls");
  const code = calls.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  // No wording of its own beyond the page's 999 label (used only if the page can't be read).
  const quoted = [...code.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map(m => m[1]).filter(w => w.includes(" ") && !w.includes("<"));
  assert.deepEqual(quoted, ["999 emergency services"]);
  const page = read("www/emergency.html");
  assert.match(page, /aria-label="999 emergency services"/);
  // Same reading as EmergencyCalls: title, the 999 line, then each number once.
  const band = /<p class="band"><a [^>]*>([^<]+)<\/a><\/p>/;
  assert.equal(band.exec(page)[1], rebuilt(page)
    ? "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened."
    : "If a child is in immediate danger, call 999 now.");
  assert.match(calls, /Pattern\.compile\("<p class=\\"band\\"><a \[\^>\]\*>\(\[\^<\]\+\)<\/a><\/p>"\)/);
  const labels = new Set([...page.replace(band, "").matchAll(/<a href="(?:tel|sms):[^"]+" aria-label="([^"]+)">/g)].map(m => m[1]));
  // 11 since the blackmail card gained the Revenge Porn Helpline (from main, merged with the Apple subscriptions).
  // The rebuilt page (off hold) names 20 services, each once.
  assert.equal(labels.size, rebuilt(page) ? 20 : 11);
  assert.ok(labels.has("999 emergency services") && labels.has("116 123 Samaritans") && labels.has("0345 6000 459 Revenge Porn Helpline"));
  assert.match(read("android/app/src/main/AndroidManifest.xml"), /android:name="\.EmergencyActivity"[^>]*android:launchMode="singleTop"/);
});

test("J01-1: the emergency screen always has the page's 999 line and native call buttons on top, the page below", () => {
  const screen = java("EmergencyActivity");
  const create = screen.split("protected void onCreate(Bundle savedInstanceState) {")[1].split("\n    }\n")[0];
  assert.match(create, /setContentView\(callScreen\(readPage\(\), false, view\)\);/);
  assert.match(screen, /setContentView\(callScreen\(readPage\(\), true, null\)\);/);
  const layout = screen.split("private View callScreen(String html, boolean alone, View page) {")[1].split("\n    }")[0];
  // S3: the 999 line and the 999 button sit in a fixed header sized to its content; the other numbers and the page
  // share the rest, so 999 never scrolls out of sight.
  assert.match(layout, /if \(EmergencyCalls\.EMERGENCY\.uri\.equals\(call\.uri\)\) \{ first = call; break; \}/);
  assert.match(layout, /NativeScreen header = new NativeScreen\(this, false\);\s*EmergencyCalls\.Call call999 = first;\s*header\.button\(call999\.label[^\n]*\n\s*header\.text\(EmergencyCalls\.band\(html\), 18\);/);
  assert.match(layout, /header\.button\(call999\.label,/);
  assert.match(layout, /if \(alone\) rest\.text\(EmergencyCalls\.title\(html\), 24\);/);
  assert.match(layout, /if \(call != first\) rest\.button\(call\.label,/);
  assert.match(layout, /root\.addView\(header\.view\(\), new LinearLayout\.LayoutParams\(\s*LinearLayout\.LayoutParams\.MATCH_PARENT, LinearLayout\.LayoutParams\.WRAP_CONTENT\)\);\s*root\.addView\(rest\.view\(\), new LinearLayout\.LayoutParams\(LinearLayout\.LayoutParams\.MATCH_PARENT, 0, 1\)\);\s*if \(page != null\) root\.addView\(page, new LinearLayout\.LayoutParams\(LinearLayout\.LayoutParams\.MATCH_PARENT, 0, 1\)\);/);
  assert.doesNotMatch(layout, /\.text\("|\.button\("/);
  // The header doesn't scroll.
  assert.match(java("NativeScreen"), /if \(scrolls\) \{[\s\S]*root = scroll;\s*\} else \{\s*root = list;/);
});

test("S4: the emergency screen runs in its own task, so a launcher intent never closes it", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  const activity = /<activity\s+android:name="\.EmergencyActivity"[^>]*\/>/.exec(manifest)[0];
  assert.match(activity, /android:taskAffinity="\$\{applicationId\}\.emergency"/);
  assert.match(activity, /android:excludeFromRecents="false"/);
  assert.match(java("EmergencyActivity"), /static Intent intent\(android\.content\.Context from\) \{\s*return intent\(from, null\);/);
  assert.match(java("EmergencyActivity"), /static Intent intent\(android\.content\.Context from, String section\) \{\s*Intent intent = new Intent\(from, EmergencyActivity\.class\)\.addFlags\(Intent\.FLAG_ACTIVITY_NEW_TASK\);\s*String open = EmergencyCalls\.emergencySection\(section\);/);
  // Every way in uses it (a new task is what applies the affinity).
  const sources = ["MainActivity", "StoreRulesPlugin", "WidgetTapActivity", "EmergencyActivity"].map(name => java(name)).join("\n");
  assert.equal((sources.match(/EmergencyActivity\.class/g) || []).length, 1);
  // Three as before, plus roll-86 Q03 J01-1's two: no WebView at start, and a renderer that died.
  assert.equal((sources.match(/EmergencyActivity\.intent\(/g) || []).length, 5);
  assert.match(manifest, /<activity\s+android:configChanges="[^"]*"\s+android:name="\.MainActivity"[^>]*android:launchMode="singleTask"/);
});

test("H11 J01-1, H10 J01-2: in Recents the emergency screen is only \"KeepWise\", with no picture, and comes back at the top", () => {
  const screen = java("EmergencyActivity");
  assert.match(screen, /setTaskDescription\(new ActivityManager\.TaskDescription\("KeepWise"\)\);/);
  assert.match(screen, /if \(Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.TIRAMISU\) setRecentsScreenshotEnabled\(false\);\s*else getWindow\(\)\.addFlags\(WindowManager\.LayoutParams\.FLAG_SECURE\);/);
  assert.match(screen, /protected void onPause\(\) \{\s*\/\/[^\n]*\n\s*if \(Build\.VERSION\.SDK_INT < Build\.VERSION_CODES\.TIRAMISU && screen != null && !isInMultiWindowMode\(\)\) \{\s*screen\.setVisibility\(View\.INVISIBLE\);/);
  assert.match(screen, /protected void onResume\(\) \{\s*super\.onResume\(\);\s*if \(screen != null\) screen\.setVisibility\(View\.VISIBLE\);/);
  // Roll-115 Q01 J01-3, roll-122 Q02 J01-1: back at the top; the native call buttons show at once and the old page stays
  // hidden until the neutral top itself has drawn. No timer uncovers it.
  assert.match(screen, /protected void onRestart\(\) \{\s*super\.onRestart\(\);\s*setIntent\(intent\(this\)\);\s*if \(page != null\) \{[\s\S]*?waitingForTop = true;\s*page\.setVisibility\(View\.INVISIBLE\);\s*page\.loadUrl\(PAGE\);\s*\}/);
  assert.match(screen, /public void onPageCommitVisible\(WebView v, String url\) \{\s*(\/\/[^\n]*\n\s*)?if \(waitingForTop && PAGE\.equals\(url\)\) topDrawn\(\);/);
  assert.match(screen, /private void topDrawn\(\) \{\s*waitingForTop = false;\s*if \(page == null\) return;\s*page\.setVisibility\(View\.VISIBLE\);\s*String link = waitingLink;\s*waitingLink = null;\s*if \(link != null && !PAGE\.equals\(link\)\) page\.loadUrl\(link\);/);
  // Roll-132: an abandoned waiting link never reopens a section later.
  assert.match(screen, /protected void onStop\(\) \{\s*waitingLink = null;\s*super\.onStop\(\);/);
  // Roll-127 Q01 J01-1: a second link while the neutral top loads waits for it, then opens.
  const again = screen.split("protected void onNewIntent(Intent intent) {")[1].split("\n    }")[0];
  assert.match(again, /if \(waitingForTop\) waitingLink = pageFor\(intent\);\s*else page\.loadUrl\(pageFor\(intent\)\);/);
  assert.doesNotMatch(screen, /postDelayed/);
  // Roll-115 Q01 J01-2: rebuilt after the process ended, or opened from Recents: the top, never the old section.
  assert.match(screen, /boolean fromHistory = savedInstanceState != null\s*\|\| \(getIntent\(\)\.getFlags\(\) & Intent\.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY\) != 0;\s*view\.loadUrl\(fromHistory \? PAGE : pageFor\(getIntent\(\)\)\);/);
  // The way out: only with the page's own approved words, and it takes the screen out of Recents.
  assert.match(screen, /if \(leave != null && !leave\.isEmpty\(\)\) header\.button\(leave, this::finishAndRemoveTask\);/);
  assert.doesNotMatch(screen, /"Leave this page now"/);
});

test("H10 J01-3: an emergency link's section opens on Android, only from the fixed list", () => {
  assert.match(java("StoreRulesPlugin"), /String section = EmergencyCalls\.emergencySection\(call\.getString\("section"\)\);[\s\S]*openEmergencyScreen\(section\);/);
  assert.match(java("MainActivity"), /startActivity\(EmergencyActivity\.intent\(this, section\)\);/);
  const screen = java("EmergencyActivity");
  assert.match(screen, /String open = intent == null \? null : EmergencyCalls\.emergencySection\(intent\.getStringExtra\(SECTION\)\);\s*return open == null \? PAGE : PAGE \+ "#" \+ open;/);
  assert.match(screen, /view\.loadUrl\(fromHistory \? PAGE : pageFor\(getIntent\(\)\)\);/);
  assert.match(java("EmergencyCalls"), /static String emergencySection\(String asked\) \{\s*return asked != null && EMERGENCY_SECTIONS\.contains\(asked\) \? asked : null;/);
});

test("J01-11: a foldable opening or closing redraws the check-in count", () => {
  const main = java("MainActivity");
  assert.match(main, /public void onConfigurationChanged\(Configuration config\) \{\s*super\.onConfigurationChanged\(config\);\s*if \(config\.smallestScreenWidthDp != smallestWidth\) \{\s*smallestWidth = config\.smallestScreenWidthDp;\s*Widgets\.refresh\(this\);/);
});

test("N5: iPhone widgets match Android's: three fixed pages, the approved words, the App Group, Home Screen only", () => {
  const wording = name => res("values/strings.xml").match(new RegExp(`name="${name}">([^<]+)<`))[1];
  const swift = path => read(`ios/App/${path}`);
  const data = swift("Widgets/WidgetData.swift");
  const widgets = swift("Widgets/KeepWiseWidgets.swift");
  // The Android widgets' approved words, exactly.
  for (const [name, constant] of [["widget_contact", "contactTitle"], ["widget_check_in", "checkInTitle"],
    ["widget_code_word", "codeWordTitle"], ["widget_day", "day"], ["widget_days", "days"]]) {
    assert.match(data, new RegExp(`static let ${constant} = "${wording(name)}"`), name);
  }
  // No other words of their own in the widgets.
  const quoted = [...widgets.replace(/\/\/[^\n]*/g, "").matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map(m => m[1]);
  assert.deepEqual(quoted.filter(w => !/^(uk\.keepwise\.app\.widget\.\w+|phone|calendar|lock)$/.test(w)),
    ["\\(WidgetData.checkInTitle), \\(entry.days) \\(WidgetData.unit(entry.days))"]);
  // Three fixed pages; Who to contact opens the app's emergency screen and never dials (no tel: link, no Link).
  assert.match(data, /case contact: return "emergency\.html"\s*case checkIn: return "check-in\.html"\s*case codeWord: return "lock\.html#card"/);
  assert.doesNotMatch(widgets + data, /tel:|Link\(|openURL/);
  assert.match(data, /static let appGroup = "group\.uk\.keepwise\.app"/);
  assert.match(swift("Widgets/Widgets.entitlements"), /<string>group\.uk\.keepwise\.app<\/string>/);
  // Home Screen only: small Home Screen widgets, not offered for the (iPad) Lock Screen or StandBy; the code word card shows nothing when
  // the phone is locked, and the check-in count hides then too.
  assert.equal((widgets.match(/\.supportedFamilies\(\[\.systemSmall\]\)/g) || []).length, 3);
  assert.equal((widgets.match(/\.disfavoredLocations\(\[\.lockScreen, \.standBy, \.iPhoneWidgetsOnMac\], for: \[\.systemSmall\]\)/g) || []).length, 3);
  assert.doesNotMatch(widgets, /accessory/);
  assert.match(widgets, /if redaction\.contains\(\.privacy\) \{\s*Color\.clear\s*\} else \{\s*LabelView\(title: WidgetData\.codeWordTitle, symbol: "lock", widget: WidgetData\.codeWord\)\.privacySensitive\(\)/);
  assert.match(widgets, /let showCount = entry\.days >= 0 && !redaction\.contains\(\.privacy\)/);
  // The app: taps open only the fixed page; the home's Widgets.update is checked and from the bundled pages only.
  assert.match(swift("App/App.swift"), /if KeepWiseBridgeViewController\.openWidget\(url\) \{ return \}/);
  const bridge = swift("App/KeepWiseBridge.swift");
  assert.match(bridge, /guard case \.widget\(let widget\)\? = KeepWiseLink\.route\(url, checkerLive: false\), let page = WidgetData\.page\(widget\) else \{\s*return false\s*\}/);
  assert.match(bridge, /bridge\?\.registerPluginInstance\(WidgetsPlugin\(\)\)/);
  assert.match(bridge, /guard let checked = WidgetData\.checkIn\(\(call\.options as\? \[String: Any\]\) \?\? \[:\]\) else \{\s*call\.reject\("Invalid widget data"\)/);
  assert.match(bridge, /url\.scheme == home\.scheme, url\.host == home\.host, url\.port == home\.port else \{\s*call\.reject\("Not available here"\)/);
  // In the project: its own target, always embedded (not the checker's switchable phase), and unit-tested.
  const pbx = read("ios/App/App.xcodeproj/project.pbxproj");
  assert.match(pbx, /PRODUCT_BUNDLE_IDENTIFIER = uk\.keepwise\.app\.Widgets;/);
  const app = pbx.match(/\/\* App \*\/ = \{\s*isa = PBXNativeTarget;[\s\S]*?name = App;/)[0];
  assert.match(app, /^\s*\w{24} \/\* Embed Widget Extension \*\/,$/m);
  assert.match(pbx, /Widgets\.appex in Embed Widget Extension/);
  assert.match(pbx, /WidgetDataTests\.swift in Sources/);
  assert.match(pbx, /WidgetData\.swift in Sources/);
  assert.match(swift("Widgets/Info.plist"), /<string>com\.apple\.widgetkit-extension<\/string>/);
  assert.match(swift("Widgets/PrivacyInfo.xcprivacy"), /NSPrivacyAccessedAPICategoryUserDefaults[\s\S]*?<string>1C8F\.1<\/string>/);
  assert.match(swift("App/PrivacyInfo.xcprivacy"), /<string>1C8F\.1<\/string>/);
});

test("PR 418 review: the iOS widget words are registered to the widget source, and the count redraws after the reminder", () => {
  const { claims } = JSON.parse(read("../content/claims/register.json"));
  for (const id of ["CLM-4170", "CLM-8805"]) {
    const claim = claims.find(c => c.id === id);
    assert.ok(claim.sources.includes("mobile/ios/App/Widgets/WidgetData.swift"), id);
    assert.ok(claim.surfaces.includes("iPhone Home Screen widget"), id);
    assert.ok(read("ios/App/Widgets/WidgetData.swift").includes(`"${claim.wording}"`), id);
  }
  assert.match(read("ios/App/Widgets/KeepWiseWidgets.swift"), /policy: \.after\(WidgetData\.nextRefresh\(now: now\)\)/);
  assert.match(read("ios/App/Widgets/WidgetData.swift"), /return min\(midnight, due\)/);
});

// Item 2 (28 Dec): at large text sizes the titles wrap, then shrink, and nothing is cut off. There is no emulator on
// the build Mac, so this checks the layout by arithmetic on the smallest widget sizes: text sizes in sp grow with the
// phone's font scale (1.0 to 2.0); a character is at most 0.6 em wide (bold) and a line 1.2 em high; words wrap
// whole. A size fits if every line fits the width and the lines fit the height and maxLines. Autosize picks the
// largest step that fits, so it is enough that the smallest allowed size fits.
test("widget titles wrap, then shrink, and fit at font scales 1.0 to 2.0 (layout arithmetic, no emulator)", () => {
  const info = (name) => res(`xml/${name}.xml`);
  const size = (xml, name, unit = "dp") => Number(xml.match(new RegExp(`android:${name}="(\\d+)${unit}"`))[1]);
  const strings = res("values/strings.xml");
  const string = (name) => strings.match(new RegExp(`<string name="${name}">([^<]+)</string>`))[1];
  const view = (layout, id) => layout.split(`android:id="@+id/${id}"`)[1].split("/>")[0];
  const lines = (text, width, em) => {
    let count = 0, line = "";
    for (const word of text.split(" ")) {
      if (word.length * 0.6 * em > width) return Infinity;
      const next = line ? `${line} ${word}` : word;
      if (next.length * 0.6 * em <= width) line = next; else { count += 1; line = word; }
    }
    return count + (line ? 1 : 0);
  };
  const fits = (text, width, height, minSp, scale, maxLines) => {
    const em = minSp * scale;
    const n = lines(text, width, em);
    return n <= maxLines && n * 1.2 * em <= height;
  };
  const autosized = (attrs) => {
    assert.match(attrs, /android:autoSizeTextType="uniform"/);
    assert.doesNotMatch(attrs, /android:layout_height="wrap_content"/, "autosize needs a fixed height");
    assert.doesNotMatch(attrs, /android:layout_width="wrap_content"/, "autosize needs a fixed width");
    return { min: size(attrs, "autoSizeMinTextSize", "sp"), max: size(attrs, "autoSizeMaxTextSize", "sp"),
      maxLines: Number(attrs.match(/android:maxLines="(\d+)"/)[1]) };
  };
  const scales = [1.0, 1.15, 1.3, 1.5, 1.8, 2.0];

  // Label widgets (Who to contact, code word card): 12dp padding, 28dp icon and 10dp gap beside the title.
  const label = res("layout/widget_label.xml");
  const title = autosized(view(label, "widget_title"));
  assert.equal(title.max, 16);
  for (const [name, text] of [["widget_contact", string("widget_contact")], ["widget_code_word", string("widget_code_word")]]) {
    const width = size(info(name), "minWidth") - 12 * 2 - 28 - 10;
    const height = size(info(name), "minHeight") - 12 * 2;
    for (const scale of scales) assert.ok(fits(text, width, height, title.min, scale, title.maxLines), `${name} at ${scale}`);
  }

  // Check-in: the title and the count row share the height; the count and its unit share the row's width.
  const checkIn = res("layout/widget_check_in.xml");
  const heading = autosized(view(checkIn, "widget_title"));
  const count = autosized(view(checkIn, "widget_count"));
  const unit = autosized(view(checkIn, "widget_unit"));
  assert.equal(heading.max, 14);
  assert.equal(count.max, 28);
  const width = size(info("widget_check_in"), "minWidth") - 12 * 2;
  const half = (size(info("widget_check_in"), "minHeight") - 12 * 2) / 2;
  for (const scale of scales) {
    assert.ok(fits(string("widget_check_in"), width, half, heading.min, scale, heading.maxLines), `check-in title at ${scale}`);
    // A quarterly reminder is at most 92 days away (WidgetData.nextDue), so two digits.
    assert.ok(fits("92", width / 2 - 6, half, count.min, scale, count.maxLines), `count at ${scale}`);
    for (const word of [string("widget_day"), string("widget_days")]) {
      assert.ok(fits(word, width / 2, half, unit.min, scale, unit.maxLines), `${word} at ${scale}`);
    }
  }
});
