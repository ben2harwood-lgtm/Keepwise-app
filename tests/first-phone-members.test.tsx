import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
}));
vi.mock("../lib/signpost", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/signpost")>();
  return { ...actual, verifySignpost: vi.fn(actual.verifySignpost) };
});

import { redirect } from "next/navigation";
import { SIGNPOST, verifySignpost } from "../lib/signpost";
import FirstPhonePage from "../app/library/first-phone/page";
import FirstPhonePackPage from "../app/library/first-phone/pack/page";
import {
  CONVERSATION_STAGES,
  FirstPhoneWalkthroughView,
  NOT_A_CERTIFICATE,
  NoAnswersYet,
  keysFor,
} from "../components/FirstPhoneWalkthrough";
import {
  FirstPhonePackView,
  RECHECK_LINE,
  SignpostBlock,
} from "../components/FirstPhonePack";
import { FirstPhonePlanView } from "../components/FirstPhonePlan";
import { assemblePlan } from "../lib/first-phone/assemble";
import { buildFirstPhonePlan, publicFacts } from "../lib/first-phone/plan";
import { apps, pairings } from "../lib/first-phone/facts";
import { formatDay } from "../lib/first-phone/assemble";
import { AGE_BANDS, AGE_BAND_LABELS, CHILD_PHONES, PARENT_PHONES, type FirstPhoneChoices } from "../lib/first-phone/choices";
import {
  EMPTY_PROGRESS,
  PROGRESS_KEY,
  parseProgress,
  setTick,
  taskKey,
  type Progress,
} from "../lib/first-phone/progress";
import { LAUNCH_PATHS, isLaunchPath, shouldServe } from "../lib/launch";
import { lintText } from "../lib/content-lint.mjs";

const ROOT = join(__dirname, "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const attr = (url: string) => url.replace(/&/g, "&amp;");

const family: FirstPhoneChoices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp", "roblox"] };
const plan = buildFirstPhonePlan(family, "2026-11-14");

const walk = (p = plan, progress: Progress = EMPTY_PROGRESS) =>
  renderToStaticMarkup(<FirstPhoneWalkthroughView plan={p} progress={progress} />);

const printPack = (p: typeof plan, progress: Progress, agreementTicks?: Record<string, boolean>) =>
  renderToStaticMarkup(<FirstPhonePackView plan={p} progress={progress} signpost={SIGNPOST} agreementTicks={agreementTicks} />);

afterEach(() => {
  delete process.env.LIBRARY_PREVIEW;
});

describe("KW-A3 set-up steps", () => {
  it("for each pairing renders every plan step with its source link, limit, check and help link, after the pairing note", () => {
    for (const pairing of pairings) {
      const p = buildFirstPhonePlan({ ageBand: "13-14", childPhone: pairing.childPhone, parentPhone: pairing.parentPhone, apps: [] }, "2026-11-14");
      const html = walk(p);
      const maker = pairing.childPhone === "iphone" ? "Apple" : "Google";
      expect(p.steps.length, pairing.id).toBeGreaterThan(0);
      expect(html.indexOf("data-pairing"), pairing.id).toBeGreaterThan(-1);
      expect(html.indexOf("data-pairing"), pairing.id).toBeLessThan(html.indexOf("data-step="));
      expect(text(html)).toContain(pairing.title);
      for (const step of p.steps) {
        const block = html.slice(html.indexOf(`data-step="${step.id}"`));
        const own = block.slice(0, block.indexOf("data-step=", 10) > 0 ? block.indexOf("data-step=", 10) : undefined);
        expect(own, step.id).toContain(`href="${attr(step.source)}"`);
        expect(text(own), step.id).toContain(`Open ${maker}'s instructions`);
        expect(text(own), step.id).toContain(step.whatItIsFor);
        for (const line of [...step.how, ...step.limit, step.check]) expect(text(own), `${step.id}: ${line}`).toContain(line);
        expect(own, step.id).toContain(`href="${attr(step.help[0].url)}"`);
        expect(text(own), step.id).toContain("My screen looks different");
        const order = ["What it is for", "How to do it", `Open ${maker}'s instructions`, "What this cannot do", "Check it worked", "My screen looks different"]
          .map((label) => text(own).indexOf(label));
        expect([...order].sort((a, b) => a - b), step.id).toEqual(order);
      }
    }
  });

  it("keeps the three stages, the two conversation stages' July wording, and the sources date under the steps", () => {
    expect(CONVERSATION_STAGES.map((s) => s.tab)).toEqual(["Agree together", "After three days"]);
    expect(CONVERSATION_STAGES[0].tasks[0].title).toBe("“Whatever happens on here, you can come to me.”");
    expect(CONVERSATION_STAGES[1].tasks[4].detail).toBe(
      "Say it when nothing is wrong: telling you about a problem will not automatically cost them the phone.");
    const t = text(walk());
    for (const tab of ["Set up today", "Agree together", "After three days"]) expect(t).toContain(tab);
    expect(t).toContain(`Sources last checked ${formatDay(plan.lastChecked)}`);
    expect(t).not.toMatch(/16 July 2026/);
  });

  it("a ticked step says it was marked complete by you on its date; progress is a count, not a percentage", () => {
    const first = plan.steps[0];
    const ticked = setTick(EMPTY_PROGRESS, taskKey("today", first.id), true, "2026-11-14");
    const html = walk(plan, ticked);
    const t = text(html);
    expect(t).toContain("Marked complete by you on 14 November 2026.");
    expect(t).toContain(`1 of ${keysFor(plan).length} marked complete`);
    expect(t).not.toMatch(/\d+%/);
    expect(html).not.toContain('role="progressbar"');
    expect(read("components/FirstPhoneWalkthrough.tsx")).not.toMatch(/percent|Checked and completed|next review due/);
  });

  it("when every step is marked complete the record gives the day and the re-check 30 days on, and is no certificate", () => {
    let progress = EMPTY_PROGRESS;
    for (const key of keysFor(plan)) progress = setTick(progress, key, true, "2026-11-10");
    progress = setTick(progress, keysFor(plan)[0], true, "2026-11-14");
    const t = text(walk(plan, progress));
    expect(t).toContain("Marked complete by you on 14 November 2026. Re-check on 14 December 2026.");
    expect(t).toContain(NOT_A_CERTIFICATE);
    expect(NOT_A_CERTIFICATE).toContain("It is not a certification or a guarantee");
  });

  it("keeps the July key and carries July ticks forward without inventing a date", () => {
    expect(PROGRESS_KEY).toBe("keepwise:first-phone:v1");
    const july = JSON.stringify({
      version: 1, device: "android", activeStage: "agreement",
      completed: ["agreement:come-to-me", "today:real-age"], completedAt: "2026-07-20T10:00:00.000Z",
    });
    const migrated = parseProgress(july);
    // KW-STAGE-END: the July set-up id now becomes today's step id for the phone July saved (android here).
    expect(migrated).toEqual({ version: 2, activeStage: "agreement", completed: { "agreement:come-to-me": null, "today:android-date-of-birth": null } });
    const t = text(walk(plan, migrated));
    expect(t).toContain("Marked complete by you. No date was saved.");
    expect(t).toContain(`1 of ${keysFor(plan).length} marked complete`);
    expect(parseProgress(JSON.stringify(migrated))).toEqual(migrated);
    expect(parseProgress("not json")).toEqual(EMPTY_PROGRESS);
    expect(parseProgress(JSON.stringify({ version: 2, activeStage: "today", completed: { a: "yesterday" } })).completed).toEqual({});
  });

  it("KW-STAGE-END: July set-up ticks land on today's matching steps; the one two-way July step is left as it was", () => {
    const july = JSON.stringify({ version: 1, device: "iphone", activeStage: "today", completed: [
      "today:real-age", "today:device-controls-iphone", "today:approvals", "today:downtime",
      "today:apps-together", "today:charging-home", "today:content-location"] });
    const migrated = parseProgress(july);
    expect(migrated.completed).toEqual({
      "today:iphone-date-of-birth": null, "today:iphone-family-group": null, "today:iphone-approvals": null,
      "today:iphone-quiet-period": null, "today:iphone-apps-together": null, "today:iphone-charging-spot": null,
      "today:content-location": null,
    });
    const shown = keysFor(plan);
    for (const key of Object.keys(migrated.completed).filter((k) => k !== "today:content-location")) expect(shown).toContain(key);
    expect(text(walk(plan, migrated))).toContain(`6 of ${shown.length} marked complete`);
    // No saved phone: nothing is guessed.
    expect(parseProgress(JSON.stringify({ version: 1, completed: ["today:real-age"] })).completed).toEqual({ "today:real-age": null });
  });

  it("with no saved answers asks for the four questions first", () => {
    expect(renderToStaticMarkup(<NoAnswersYet />)).toContain('href="/start"');
    expect(read("components/FirstPhoneWalkthrough.tsx")).toMatch(/if \(!plan\) return <NoAnswersYet \/>;/);
  });
});

describe("walkthrough and printed re-check", () => {
  const keys = keysFor(plan);
  const reopened = buildFirstPhonePlan(family, "2026-12-11");
  const almostDone = keys.slice(1).reduce((p, key) => setTick(p, key, true, "2026-11-29"), EMPTY_PROGRESS);

  it("marks both printed dates and the walkthrough provisional until the final tick", () => {
    const estimate = "Provisional: about 10 January 2027 if you finish today";
    for (const progress of [EMPTY_PROGRESS, almostDone]) {
      const html = walk(reopened, progress);
      expect(text(html)).toContain(estimate);
      expect(html).not.toContain("data-record");
      const pack = printPack(reopened, progress);
      for (const section of ["agreement", "recheck"]) {
        const start = pack.indexOf(`data-pack-section="${section}"`);
        expect(text(pack.slice(start, pack.indexOf("</section>", start)))).toContain(estimate);
      }
    }
  });

  it("keeps the last completion date across visits and stage changes, then moves it on re-completion", () => {
    const finished = setTick(almostDone, keys[0], true, "2026-12-01");
    const check = (p: typeof plan, progress: Progress, date: string) => {
      const record = text(walk(p, progress));
      const pack = text(printPack(p, progress));
      expect(record).toContain(`Re-check on ${date}.`);
      expect(pack).toContain(`We will look at this agreement again together on ${date}.`);
      expect(pack).toContain(`30-day re-check ${date}`);
      expect(record + pack).not.toContain("Provisional");
    };
    check(buildFirstPhonePlan(family, "2026-12-01"), finished, "31 December 2026");
    check(reopened, { ...finished, activeStage: "agreement" }, "31 December 2026");
    const undone = setTick(finished, "checkin:repeat-promise", false, "2026-12-11");
    expect(text(printPack(reopened, undone))).toContain("Provisional");
    check(reopened, setTick(undone, "checkin:repeat-promise", true, "2026-12-11"), "10 January 2027");
  });

  it("does not invent a completion day when all ticks are undated", () => {
    const legacy = parseProgress(JSON.stringify({ version: 1, completed: keys }));
    for (const html of [walk(reopened, legacy), printPack(reopened, legacy)]) {
      expect(text(html)).toContain("No completion date was saved.");
      expect(text(html)).not.toContain("10 January 2027");
    }
  });
});

describe("KW-A4 printable pack", () => {
  const CHILD = [
    "If something on my phone worries or upsets me, I will tell you.",
    "We check new apps together before they go on.",
    "Downloads, spending and payment links are ask-first.",
    "If someone pressures me to keep a secret or move to a private chat, I will pause and tell you.",
    "My phone charges outside my bedroom overnight.",
    "WhatsApp: minimum age 13. We’ll wait before deciding.",
    "Roblox: we set it up together and look at its privacy settings together.",
  ];
  const ADULTS = [
    "You will not be in trouble for telling us about a problem, even if a rule was broken.",
    "We will explain every setting we turn on and why.",
    "Our phones charge outside bedrooms overnight too.",
    "We will look at this agreement again together. Provisional: about 14 December 2026 if you finish today",
  ];
  const ticked = setTick(EMPTY_PROGRESS, taskKey("today", plan.steps[1].id), true, "2026-11-14");
  const pack = (ticks?: Record<string, boolean>) => printPack(plan, ticked, ticks);

  it("renders the five sections in order for a sample family", () => {
    const html = pack();
    const order = ["checklist", "agreement", "openers", "recheck", "signpost"].map((id) => html.indexOf(`data-pack-section="${id}"`));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const t = text(html);
    for (const heading of ["Your first-phone checklist", "Our family agreement", "Conversation openers", "30-day re-check", "If something is happening now"]) {
      expect(t).toContain(heading);
    }
    expect(t).toContain("Print or save as PDF");
  });

  it("the checklist has every step, its tick state and date, and the pairing note", () => {
    const html = pack();
    expect(html).toContain("data-pairing");
    for (const step of plan.steps) expect(html).toContain(`data-pack-step="${step.id}"`);
    const t = text(html);
    expect(t).toContain("Marked complete by you on 14 November 2026.");
    expect(html.match(/pack-box is-on/g)).toHaveLength(1);
    expect(html.match(/class="pack-box"/g)).toHaveLength(plan.steps.length - 1);
  });

  it("preselects only the standard lines and lets the family untick one or opt into an app", () => {
    const html = pack();
    const side = (name: string) => {
      const from = html.indexOf(`data-agreement="${name}"`);
      return html.slice(from, html.indexOf("</ul>", from));
    };
    const lines = (name: string) => [...side(name).matchAll(/<label[^>]*>([^<]*)<\/label>/g)].map((m) => text(m[1]).trim());
    expect(lines("child")).toEqual(CHILD);
    expect(lines("adults")).toEqual(ADULTS);
    expect(side("adults").match(/checked=""/g)).toHaveLength(ADULTS.length);
    expect(side("child").match(/checked=""/g)).toHaveLength(5);
    const off = pack({ [CHILD[4]]: false });
    const from = off.indexOf('data-agreement="child"');
    expect(off.slice(from, off.indexOf("</ul>", from)).match(/checked=""/g)).toHaveLength(4);
    expect(pack({ [CHILD[6]]: true })).toMatch(/<input[^>]*checked=""[^>]*><label[^>]*>Roblox:/);
    expect(text(html)).toMatch(/Signed \(child\).*Signed \(adult\)/);
  });

  it.each(AGE_BANDS.flatMap((ageBand) => apps.map((app) => ({ ageBand, app }))))(
    "leaves $app.name unticked and respects its minimum age for $ageBand",
    ({ ageBand, app }) => {
      const p = buildFirstPhonePlan({ ...family, ageBand, apps: [app.id] }, "2026-12-11");
      const html = printPack(p, EMPTY_PROGRESS);
      const row = [...html.matchAll(/<li>(<input[^>]*>)<label[^>]*>([^<]*)<\/label><\/li>/g)]
        .find(([, , label]) => label.startsWith(`${app.name}:`));
      expect(row).toBeDefined();
      expect(row![1]).toContain('type="checkbox"');
      expect(row![1]).not.toContain("checked");
      if (app.minAge === 13 && (ageBand === "5-10" || ageBand === "11-12")) {
        expect(row![2]).toBe(`${app.name}: minimum age 13. We’ll wait before deciding.`);
        expect(html).not.toMatch(/we set it up/i);
      } else {
        expect(row![2]).toBe(`${app.name}: we set it up together and look at its privacy settings together.`);
      }
    },
  );

  it("has the openers from the walkthrough, the re-check date and line, and the locked signpost", () => {
    const t = text(pack());
    for (const stage of CONVERSATION_STAGES) for (const task of stage.tasks) expect(t).toContain(task.title);
    expect(t).toContain("14 December 2026");
    expect(RECHECK_LINE).toBe("On this date, run each step's check again. Settings can change after a software update.");
    expect(t).toContain(RECHECK_LINE);
    const shown = text(renderToStaticMarkup(<SignpostBlock text={SIGNPOST} />).replace(/<\/?strong>/g, "")).trim();
    expect(shown).toBe(SIGNPOST.replace(/\*\*/g, "").replace(/^- /gm, "").replace(/\s+/g, " ").trim());
    expect(text(pack().replace(/<\/?strong>/g, ""))).toContain(shown);
  });

  it("the pack page checks the signpost and hands over SIGNPOST itself", async () => {
    process.env.LIBRARY_PREVIEW = "1";
    vi.mocked(verifySignpost).mockClear();
    renderToStaticMarkup(await FirstPhonePackPage());
    expect(verifySignpost).toHaveBeenCalledTimes(1);
    const src = read("app/library/first-phone/pack/page.tsx");
    expect(src).toMatch(/verifySignpost\(\);/);
    expect(src).toContain("signpost={SIGNPOST}");
  });

  it("writes nothing: the pack only reads what is saved", () => {
    const src = read("components/FirstPhonePack.tsx");
    expect(src).not.toMatch(/setItem|removeItem/);
    expect(src).toContain("window.print()");
  });
});

describe("KW-A3/A4 members only, nothing sent", () => {
  it("both pages redirect a non-member to /library", async () => {
    for (const page of [FirstPhonePage, FirstPhonePackPage]) {
      vi.mocked(redirect).mockClear();
      await expect(page()).rejects.toThrow("NEXT_REDIRECT /library");
      expect(redirect).toHaveBeenCalledWith("/library");
    }
  });

  it("a member gets both pages; they wait for the device's answers", async () => {
    process.env.LIBRARY_PREVIEW = "1";
    expect(renderToStaticMarkup(await FirstPhonePage())).toContain("data-walkthrough-waiting");
    expect(renderToStaticMarkup(await FirstPhonePackPage())).toContain("data-pack-waiting");
  });

  it("neither page nor its components import events or db code or make a request", () => {
    const files = [
      "app/library/first-phone/page.tsx", "app/library/first-phone/pack/page.tsx",
      "components/FirstPhoneWalkthrough.tsx", "components/FirstPhonePack.tsx", "lib/first-phone/progress.ts",
    ];
    for (const file of files) {
      const src = read(file);
      expect(src, file).not.toMatch(/lib\/events|lib\/db|["'][^"']*\/events["']|["'][^"']*\/db["']/);
      expect(src, file).not.toMatch(/\bfetch\s*\(|\btrack\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|axios/);
      expect(src, file).not.toMatch(/Keepwise|£\d/);
    }
  });

  it("the browser code imports the facts as types only; the members' text arrives from the gated page", () => {
    for (const file of ["components/FirstPhoneWalkthrough.tsx", "components/FirstPhonePack.tsx"]) {
      for (const m of read(file).matchAll(/import (type )?[^;]*from "([^"]+)"/g)) {
        if (/first-phone\/(facts|plan)$/.test(m[2])) expect(m[1], `${file} imports ${m[2]}`).toBe("type ");
      }
    }
  });

  it("the new wording passes the content rules", () => {
    let progress = EMPTY_PROGRESS;
    for (const key of keysFor(plan)) progress = setTick(progress, key, true, "2026-11-14");
    for (const html of [walk(plan, progress), renderToStaticMarkup(<FirstPhonePackView plan={plan} progress={progress} signpost={SIGNPOST} />)]) {
      expect(lintText(text(html))).toEqual([]);
      expect(text(html)).not.toMatch(/\bverified\b|\bcertified\b|reviewed for you|checked by a person|\bscore|\bstreak|\bbadge|under-?16/i);
    }
  });
});

describe("member home and launch list", () => {
  it("serves the pack and switches off the July family agreement (its page stays)", () => {
    expect(LAUNCH_PATHS).toContain("/library/first-phone/pack");
    expect(shouldServe("/library/first-phone/pack", undefined)).toBe(true);
    expect(isLaunchPath("/library/family-agreement")).toBe(false);
    expect(shouldServe("/library/family-agreement", "1")).toBe(true);
    expect(read("app/library/family-agreement/page.tsx")).toMatch(/requireLibraryAccess\(\)/);
  });

  it("a member's /library shows three cards only, with the July hub left behind LAUNCH_ALL", () => {
    const src = read("app/library/page.tsx");
    const home = src.slice(src.indexOf("const MEMBER_CARDS"), src.indexOf("function MemberHome"));
    expect([...home.matchAll(/href: "([^"]+)"/g)].map((m) => m[1])).toEqual(["/plan", "/library/first-phone", "/library/first-phone/pack"]);
    expect([...home.matchAll(/title: "([^"]+)"/g)].map((m) => m[1])).toEqual(["Your plan", "Set-up steps", "Your printable pack"]);
    const gate = 'if (process.env.LAUNCH_ALL !== "1") return <MemberHome />;';
    expect(src.indexOf(gate)).toBeGreaterThan(src.indexOf("canAccessLibrary())) return <LibraryLocked"));
    expect(src.indexOf(gate)).toBeLessThan(src.indexOf("const platforms = getPlatformCatalogue()"));
  });
});

describe("first-phone equipment × age × app", () => {
  const cases = PARENT_PHONES.flatMap(parentPhone => CHILD_PHONES.flatMap(childPhone =>
    AGE_BANDS.flatMap(ageBand => apps.map(app => ({ parentPhone, childPhone, ageBand, app })))));

  it("covers 390 distinct plans", () => {
    expect(new Set(cases.map(c => [c.parentPhone, c.childPhone, c.ageBand, c.app.id].join("/"))).size).toBe(390);
  });

  it.each(cases)("$parentPhone → $childPhone, $ageBand, $app.id", ({ parentPhone, childPhone, ageBand, app }) => {
    const choices = { parentPhone, childPhone, ageBand, apps: [app.id] };
    const p = buildFirstPhonePlan(choices, "2026-12-15");
    expect(p.pairing.id).toBe(`${parentPhone}-${childPhone}`);
    const free = renderToStaticMarkup(
      <FirstPhonePlanView plan={assemblePlan(publicFacts, choices)} isMember={false} sales={false} />,
    );
    const member = walk(p);
    const progress = setTick(EMPTY_PROGRESS, taskKey("today", p.steps[0].id), true, "2026-12-15");
    const paper = printPack(p, progress);
    const printed = text(paper);
    expect(printed).toContain(p.pairing.title);
    expect(printed).toContain("20 steps left");
    expect(printed).toContain("Provisional");
    expect(paper.match(/data-pack-step=/g)).toHaveLength(10);
    for (const line of [app.ageLine, ...app.conditions, ...(app.notSaid ? [app.notSaid.text] : [])]) {
      expect(text(free)).toContain(line);
      expect(printed).toContain(line);
    }
    expect(printed).toContain(`Your age band is ${AGE_BAND_LABELS[ageBand]}.`);
    const wait = app.minAge === 13 && ["5-10", "11-12"].includes(ageBand);
    const label = wait ? "minimum age 13. We’ll wait before deciding." : "we set it up together and look at its privacy settings together.";
    expect(paper).toContain(`type="checkbox"/><label for="pack-child-5">${app.name}: ${label}</label>`);

    // Apple family controls assume the parent's Apple device. Family Link assumes
    // the parent app, and Google's contacts route specifically says Android.
    const conditional = p.steps.filter(({ id }) => {
      if (id.endsWith("-charging-spot") || id === "iphone-date-of-birth") return false;
      if (childPhone === "iphone") return parentPhone !== "iphone";
      return parentPhone === "none" || (parentPhone === "iphone" && id === "android-contacts");
    }).map(s => s.id);
    for (const html of [free, member, paper]) {
      expect([...html.matchAll(/data-conditional="([^"]+)"/g)].map(m => m[1])).toEqual(conditional);
    }
    for (const [i, step] of p.steps.entries()) {
      expect(step.id).toMatch(new RegExp(`^${childPhone}-`));
      const start = paper.indexOf(`data-pack-step="${step.id}"`);
      expect(start).toBeGreaterThan(-1);
      const row = text(paper.slice(start, paper.indexOf("</li>", start)));
      expect(row).toContain(step.title);
      expect(row).toContain(i === 0 ? "Marked complete by you on 15 December 2026" : "Still to do");
      if (conditional.includes(step.id)) {
        expect(row).not.toContain(step.check);
        expect(row).toContain("Only follow");
      } else {
        expect(row).toContain(step.check);
      }
      expect(text(free)).not.toContain(step.check);
    }
  });
});

it("lists unfinished conversations even after all phone steps are ticked", () => {
  const keys = keysFor(plan);
  const progress = keys.slice(0, -1).reduce((p, key) => setTick(p, key, true, "2026-12-15"), EMPTY_PROGRESS);
  const paper = text(printPack(plan, progress));
  expect(paper).toContain("1 step left");
  expect(paper).toContain("Still to do · Repeat the come-to-me promise");
  const done = setTick(progress, keys[keys.length - 1], true, "2026-12-15");
  expect(text(printPack(plan, done))).not.toContain("Still to do");
  expect(walk(plan, done)).not.toContain("Resume at");
});
