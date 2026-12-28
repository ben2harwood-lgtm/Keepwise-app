import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sessionSteps, ADVANCED_TRACKS } from "../../lib/academy/advanced";
import { TRACKS, TRACK_IDS } from "../../lib/academy/tracks";
import { academyPages, componentProps, componentWords, passedLines, unreviewed } from "./reviewed-wording";

const passed = passedLines();
const tsx = (dir: string) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".tsx")).map((file) => `${dir}/${file}`);

/** The help boxes, each with the ages who meet it. HelpFirst and the longer sessions choose between them. */
const ADULT_HELP = "components/academy/AdultHelp.tsx";
const CHILD_HELP = "components/academy/ChildHelp.tsx";

/** What marking a lesson done saves. DoneNote gives ages 8 to 10 the plainer words. */
const DONE = "components/academy/DoneNote.tsx";
const DONE_YOUNGER = "components/academy/DoneNoteYounger.tsx";

/** Every file that puts its own words on an academy page: buttons, headings, status lines, paper and spoken labels. */
const SHARED = [
  ...tsx("components/academy").filter((file) => ![ADULT_HELP, CHILD_HELP, DONE, DONE_YOUNGER].includes(file)), ...tsx("app/library/academy"), ...tsx("features/academy/sim/ui"),
  "components/course/SessionPlayer.tsx", "lib/academy/steps.ts", "lib/member/ui.tsx", "lib/member/browser.ts",
];
/** Only a parent with a teenager and adults see the longer sessions. */
const LONGER = tsx("app/library/advanced");

/** Not words a reader meets: code, and errors that stay in the code. */
const CODE = ["use client", "button button-primary", "button button-secondary",
  "Invalid saved choices", "Invalid backup", "Invalid backup account", "Invalid choice", "Saved choices changed", "Account changed",
  "Browser storage did not change", "Could not put saved choices back", "Could not read saved choices", "Saved choices were cleared"];

/** In the shared player, but shown only by the course, which has several routes, a sample, hints, return cards and tells. */
const COURSE_ONLY = [
  "A clue to try.", "One way to do it.", "Read together or silently.", "Young player, try your line aloud or in your head. Adult, give them time.",
  "Adult, read without hints. Child, choose first.", "Young player, choose first. Adult, listen before you share your idea.",
  "Teen, lead this round. Adult, wait for their choice before asking why.", "Another message", "Time to pause",
  "Choose “Try another message” for a different case while this page is open, or pick another card on paper.",
  "If this session is marked finished in this browser, we’ll try to save the new case number here when you choose another message. Someone else using this browser could tell which case you tried. We don’t save your answers.",
  "Try another message", "Adult notes", "Youngest player’s age?", "Read together or silently. You can point instead of speaking and stop without saying why.",
  "Restart this session?", "Ready to start?", "Pick an age route to start this session again at step 1. Your answers will clear. Any sessions you’ve marked finished will stay ticked.",
  "Keep playing", "at step", "Choose a different age route", "Restart on", "Let the youngest player choose first, then talk it through together. You can switch routes at any time.",
  "No account needed. This exercise doesn’t save or send your answers.", "Change route or restart",
  "We couldn’t confirm that this browser saved the case number. You can still play.", "Play again", "Choose a full session route",
  "A deadline", "A secret", "Four things to look out for",
  // From the full course: its route picker, age cues, help panel, routines, clues and pretend week. None shows for an academy lesson.
  "What if", "You can point, speak, think or pass. Adult, listen for what changed, why it matters and what they would do next.",
  "While this page is open, you can try a different message. We don’t save which card you tried or how you answered.", "Practise a pretend week now", "Start part two", "Carry on where you left off",
  "Pick the route that fits the youngest person taking part. You can switch routes. Switching starts this session again and clears this round’s answers. Finished sessions stay marked.",
  "Let the youngest player choose first, then talk it through together. You can switch routes, but switching starts this session again.",
  "If they get stuck, ask what changed. Offer to show one example, take a break or stop.", "Read Help now with this device", "Read Help now",
  "Show examples", "Print blank routines", "Show a clue", "Continue without an example",
  "Back to Learn", // only when the player is given several routes
];

/** The words alone: a review may quote a label with its number, link or neighbour. */
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}£]+/gu, " ").trim();
const passedBy = (ages: readonly string[]) => {
  const [first, ...rest] = ages.map((age) => passed.get(age) ?? new Set<string>());
  return [...first].filter((line) => rest.every((lines) => lines.has(line))).map((line) => ` ${plain(line)} `);
};
const missing = (files: readonly string[], ages: readonly string[], lines = passedBy(ages)) => files.flatMap((file) => componentWords(file)
  .filter((text) => !CODE.includes(text) && !COURSE_ONLY.includes(text) && !lines.some((line) => line.includes(` ${plain(text)} `)))
  .map((text) => `${file}: ${text}`));

// A line listed by one of these tests has no age-group review. Have it reviewed for the ages who see it and add the
// record to docs/reviews/. Don't add a line there that nobody read.
describe("every line the academy can show has an age-group review", () => {
  it("in every lesson, story, mission and longer session, for every age that can open it", () => {
    const pages = academyPages();
    expect(pages.length).toBeGreaterThan(150);
    expect(pages.flatMap((page) => unreviewed(page, passed).map((line) => `${page.path} (${page.ages.join(", ")}): ${line}`))).toEqual([]);
  });

  it("in the buttons, headings, status lines, paper versions and spoken labels", () => {
    expect(missing(SHARED, TRACK_IDS)).toEqual([]);
    expect(missing([ADULT_HELP], ["17-18", "adults"])).toEqual([]);
    // Under the threats question, which the youngest box leaves out.
    const older = "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.";
    const help = readFileSync(CHILD_HELP, "utf8");
    expect(help.slice(help.indexOf("{!younger &&"), help.indexOf("Already paid, sent a code"))).toContain(older);
    expect(help.split(older)).toHaveLength(2);
    expect(missing([CHILD_HELP], TRACK_IDS).filter((line) => !line.endsWith(older))).toEqual([]);
    expect(missing([CHILD_HELP], TRACK_IDS.filter((id) => id !== "8-10"))).toEqual([]);
    expect(missing([DONE_YOUNGER], ["8-10"])).toEqual([]);
    expect(missing([DONE], TRACK_IDS.filter((id) => id !== "8-10"))).toEqual([]);
    expect(readFileSync(DONE, "utf8")).toContain('if (track === "8-10") return <DoneNoteYounger />;');
    for (const file of tsx("app/library/academy")) expect(readFileSync(file, "utf8"), file).not.toMatch(/<(AdultHelp|ChildHelp)\b/);
    expect(readFileSync("components/academy/HelpFirst.tsx", "utf8").match(/if \(track === "(adults|17-18)"\) return <AdultHelp/g)).toHaveLength(2);
    for (const use of readFileSync("app/library/advanced/[track]/[session]/page.tsx", "utf8").match(/.*<AdultHelp\b.*/g) ?? []) expect(use).toContain('track.id === "teens" ? <ChildHelp');
    expect(missing(LONGER, ["13-14", "15-16", "17-18", "adults"])).toEqual([]);
  });

  it("notices a new line in a component", () => {
    expect(missing(["components/academy/ItemNotes.tsx"], TRACK_IDS, [" the aim "]).length).toBeGreaterThan(3);
  });

  it("skips the course's own lines only while the academy cannot reach them", () => {
    const steps = [...TRACKS.flatMap(({ activities }) => activities.flatMap(({ practice }) => practice)),
      ...ADVANCED_TRACKS.flatMap(({ sessions }) => sessions.flatMap(sessionSteps))];
    expect([...new Set(steps.map(({ kind }) => kind))].sort()).toEqual(["choice", "end", "read", "say"]);
    for (const step of steps) for (const key of ["hints", "tells", "consequence", "playerLabel"]) expect(Object.keys(step)).not.toContain(key);
    for (const file of [...tsx("app/library/academy"), ...LONGER]) {
      const props = componentProps(file);
      if (props) expect(props, file).toEqual(["dataId", "paperHref", "routes", "sessionId"]);
      if (props) expect(readFileSync(file, "utf8"), file).toContain("routes={summaries([route])}"); // one route only
    }
  });
});
