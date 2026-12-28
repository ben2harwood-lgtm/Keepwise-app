// Run with node tests/something-happened/browser-opening.mjs (set PLAYWRIGHT_CHROMIUM_EXECUTABLE if needed). The version
// members get first: nothing kept, one plan at a time, no day worked out (features/something-happened/switches.ts).
import { b, choose, ok, out, P, world } from "./browser-world.mjs";

const body = (p) => p.locator("body").innerText();
const press = (p, name) => p.getByRole("button", { name }).and(p.locator(":visible")).first().click();
const bank = async (p, ref = "AB 123") => { await p.locator("#money-bank input[type=text]").fill(ref); await press(p, "I've called the bank"); };
const stored = (p) => p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
const shot = (p, name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const run = (name, test) => test().catch((error) => ok(`${name} threw`, false, error.message.slice(0, 400)));

await Promise.all([
  run("nothing kept", async () => {
    const w = await world();
    const p = await w.open();
    const before = await stored(p);
    await bank(p);
    ok("a call is added", (await body(p)).includes("AB 123"));
    ok("nothing is written to the device", await stored(p) === before && !before.includes("AB"));
    ok("no way to keep it", !/Keep this on this device|saved record/.test(await body(p)));
    ok("offers to print or clear", (await p.locator("#keep-money").innerText()).startsWith("Print or clear this"));
    await shot(p, "opening-money");
    await p.emulateMedia({ media: "print" });
    ok("prints the facts", /AB 123/.test(await body(p)) && !/Hang up/.test(await body(p)));
    await p.emulateMedia({ media: "screen" });
    await p.goto("http://localhost/library");
    await p.goBack();
    await p.locator("h2", { hasText: "What happened?" }).waitFor();
    ok("coming back with Back finds it clear", !(await body(p)).includes("AB 123") && !(await body(p)).includes("still open"));
    await p.reload();
    ok("a reload clears it", !(await body(p)).includes("AB 123"));
    ok("nothing sent, no errors", !w.sent.length && !w.errs.length, w.errs.join("|").slice(0, 300));
    await w.c.close();
  }),
  run("held page", async () => {
    const w = await world();
    const p = await w.open(P, "2027-01-11T10:00:00Z", "A child's picture");
    await p.getByLabel(/^Nude, partly nude/).check();
    // What a browser does to a page it holds on to: it is told as it leaves, and again as it comes back.
    const frozen = await p.evaluate(() => { window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })); return document.body.innerText; });
    ok("already clear when the browser freezes it", frozen.includes("What happened?") && !/Say what's happened|still open/.test(frozen), frozen.slice(0, 200));
    const back = () => p.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await back();
    await choose(p, "A child's picture");
    ok("and blank when it's opened again", !(await p.getByLabel(/^Nude, partly nude/).isChecked()));
    await p.getByLabel(/^Nude, partly nude/).check();
    await back();
    await p.locator("h2", { hasText: "What happened?" }).waitFor();
    ok("clear when shown again", !(await body(p)).includes("still open"));
    ok("held page: no errors", !w.errs.length, w.errs.join("|").slice(0, 300));
    await w.c.close();
  }),
  run("one problem", async () => {
    const w = await world();
    const p = await w.open(P, "2027-01-11T10:00:00Z", null);
    ok("the list never says to lock a phone or ring a bank before the warnings", !/lock it|[Cc]ontact your bank/.test(await body(p)));
    await shot(p, "opening-start");
    await choose(p, "phone is lost");
    await press(p, "Choose a different problem");
    ok("nothing typed, nothing to clear", !(await body(p)).includes("still open"));
    await choose(p, "Money was sent");
    await p.locator("#money-bank input[type=text]").fill("HALF 1");
    await press(p, "Choose a different problem");
    ok("says something is still open, without naming it", (await body(p)).includes("still open on this page") && await p.getByRole("button", { name: "Go back to it" }).isVisible());
    await press(p, "Go back to it");
    ok("goes back with nothing lost", await p.locator("#money-bank input[type=text]").inputValue() === "HALF 1");
    await press(p, "Choose a different problem");
    await choose(p, "phone is lost");
    ok("asks before clearing it", (await body(p)).includes("Starting this clears what you typed") && !(await p.locator("#next-phone").count()));
    await shot(p, "opening-ask");
    await press(p, "Go back without changing anything");
    await press(p, "Go back to it");
    ok("still there after saying no", await p.locator("#money-bank input[type=text]").inputValue() === "HALF 1");
    await press(p, "Choose a different problem");
    await choose(p, "phone is lost");
    await press(p, "Clear it and start this one");
    ok("starts the other one", await p.locator("#next-phone").isVisible() && await p.locator("#next-money").count() === 0);
    await p.locator("#phone-lock").getByLabel(/marked as lost/).check();
    // Back to the list, then Back again to the first problem.
    await p.goBack(); await p.locator("h2", { hasText: "What happened?" }).waitFor();
    for (let step = 0; step < 6 && !(await body(p)).includes("Starting this clears"); step++) { await p.goBack(); await p.waitForTimeout(100); }
    ok("Back asks too, and clears nothing by itself", (await body(p)).includes("Starting this clears"), (await body(p)).slice(0, 200));
    await press(p, "Go back to it");
    ok("the phone answers are still there", await p.locator("#phone-lock").getByLabel(/marked as lost/).isChecked());
    ok("one problem: no errors", !w.errs.length, w.errs.join("|").slice(0, 300));
    await w.c.close();
  }),
  run("one person", async () => {
    const w = await world();
    const p = await w.open(P, "2027-01-11T10:00:00Z", "got into an account");
    const who = p.locator("#account-money").getByRole("group", { name: "Whose account is it?" });
    await who.getByLabel("Mine").check();
    await who.getByLabel("A child’s").check();
    ok("changes straight away while nothing else is answered", await who.getByLabel("A child’s").isChecked() && !(await body(p)).includes("different person?"));
    await p.locator("#account-money").getByLabel("Yes, or I'm not sure").check();
    await p.locator("#account-money input[type=text]").fill("HALF 2");
    await who.getByLabel("Mine").click();
    ok("asks before clearing a child's plan", (await body(p)).includes("Is this for a different person?") && await who.getByLabel("A child’s").isChecked());
    await shot(p, "opening-person");
    await press(p, "Go back without changing anything");
    ok("no change", await p.locator("#account-money input[type=text]").inputValue() === "HALF 2");
    await who.getByLabel("Mine").click();
    await press(p, /It's the same person/);
    ok("a wrong answer can be put right and nothing is lost", await who.getByLabel("Mine").isChecked() && await p.locator("#account-money input[type=text]").inputValue() === "HALF 2");
    await who.getByLabel("A child’s").click();
    await press(p, "Clear this and start their plan");
    ok("their plan starts blank", await who.getByLabel("A child’s").isChecked() && await p.locator("#account-money input[type=text]").count() === 0 && await p.locator("#next-account").innerText() === "Check for money first");
    await p.locator("#account-money").getByLabel("Yes, or I'm not sure").check();
    ok("nothing half-typed is left in it", await p.locator("#account-money input[type=text]").inputValue() === "");
    ok("one person: no errors", !w.errs.length, w.errs.join("|").slice(0, 300));
    await w.c.close();
  }),
  run("drafts", async () => {
    const w = await world();
    const p = await w.open();
    await bank(p);
    await press(p, /Report it/);
    const report = p.locator("#money-report");
    await report.getByLabel("Scotland").check();
    await report.locator("input[type=text]").fill("CR 77");
    await report.getByLabel(/not recording a report/).check();
    ok("the form goes", await report.locator("input[type=text]").count() === 0);
    await report.getByLabel(/not recording a report/).uncheck();
    ok("and comes back with what was typed", await report.locator("input[type=text]").inputValue() === "CR 77");
    await press(p, "I've reported it");
    await press(p, /Clear everything on this page/);
    await press(p, /Report it/);
    await report.getByLabel("Scotland").check();
    ok("clearing forgets it", await report.locator("input[type=text]").inputValue() === "");
    ok("drafts: no errors", !w.errs.length, w.errs.join("|").slice(0, 300));
    await w.c.close();
  }),
  run("new danger", async () => {
    const w = await world();
    const p = await w.open(P, "2027-01-11T10:00:00Z", "A child's picture");
    const card = p.locator("section", { has: p.locator("#next-picture") });
    ok("a child who has gone to meet someone comes before every step", (await body(p)).indexOf("already with them, or missing") < (await body(p)).indexOf("DO THIS NEXT") || (await body(p)).indexOf("already with them, or missing") < (await body(p)).indexOf("Do this next"));
    await p.getByRole("group", { name: "Is any of this happening?" }).getByLabel("No, none of these").check();
    await p.getByLabel(/^Nude, partly nude/).check();
    await p.getByRole("group", { name: "Is any of this true?" }).getByLabel("Yes, or I'm not sure").check();
    await p.locator("#picture-what input[type=text]").fill("CAD 5");
    await press(p, "I've told the police");
    await p.getByRole("group", { name: "Is any of this happening?" }).getByLabel("Yes, or I'm not sure").check();
    ok("a new threat asks about the police again", (await card.innerText()).includes("Does your last police call cover this?"));
    await p.getByRole("group", { name: /last police call cover/ }).getByLabel(/No, or I'm not sure/).click();
    ok("and keeps the old reference", (await p.locator("#picture-what").innerText()).includes("CAD 5"));
    await shot(p, "opening-picture");
    ok("no sideways scroll", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
    ok("new danger: no errors", !w.errs.length, w.errs.join("|").slice(0, 300));
    await w.c.close();
  }),
  run("dates", async () => {
    const w = await world();
    const p = await w.open();
    await bank(p);
    await press(p, /Follow up the money/);
    await p.getByLabel(/A bank transfer someone was tricked/).check();
    const chase = p.locator("#money-chase");
    ok("the rule is there in words, with no day worked out", (await chase.innerText()).includes("within 35 working days") && await chase.locator("time").count() === 0);
    await p.getByLabel(/When did the bank say it would answer your claim/).fill("2027-01-20");
    ok("the bank's own day shows", (await chase.innerText()).includes("Wednesday 20 January 2027"));
    await press(p, /Look after the person/);
    await p.locator("#money-after").getByLabel("Me", { exact: true }).check();
    ok("later check-ins are words, not boxes", await p.locator("#money-after input[type=checkbox]").count() === 1 && (await p.locator("#money-after").innerText()).includes("In 30 days"));
    await shot(p, "opening-after");
    ok("dates: no errors", !w.errs.length, w.errs.join("|").slice(0, 300));
    await w.c.close();
  }),
]);
console.log(out.join("\n"));
await b.close();
process.exitCode = out.some((line) => line.startsWith("FAIL")) ? 1 : 0;
