/**
 * Plan reminders, full version (Astra A08 J06-4 to J06-13): the single switch, the privacy notice before it goes on,
 * the household lock around every write, and what clearing and leaving remove. Behaviour with the switch on is in
 * tests/household/storage-keep.test.tsx.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLAN_REMINDERS } from "../../lib/household/reminders-switch";
import { REMINDER_WORDS } from "../../lib/household/reminder-words";
import { groupRowState, OPEN_GROUPS } from "../helpers/switch-state";

const read = (file: string) => readFileSync(file, "utf8");
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("one switch", () => {
  it("stays off in this commit, and only reminders-open reads it", () => {
    // Off in this build; once on, only with the plan-reminders group open (every line approved by name and date).
    if (PLAN_REMINDERS) expect(OPEN_GROUPS).toContain("plan-reminders");
    else expect(PLAN_REMINDERS).toBe(false);
    for (const file of ["lib/household/storage-keep.ts", "lib/household/plan-kept.ts", "lib/household/browser-session.ts",
      "components/household/StorageNotice.tsx", "components/household/PlanReminders.tsx", "components/MemberHousehold.tsx"]) {
      expect(read(file)).not.toContain("PLAN_REMINDERS");
      expect(read(file)).not.toContain('approved("storage")');
    }
  });
  it("can't go on before the privacy notice describes the cookie and the records (J06-10; privacy owner's words)", () => {
    const notice = read("app/privacy/page.tsx");
    expect(!PLAN_REMINDERS || (notice.includes("kw_plan_kept") && notice.includes("plan reminders"))).toBe(true);
  });
});

describe("the household lock", () => {
  it("every reminders write runs inside withHouseholdLock, and none awaits a household save", () => {
    const choice = read("components/household/PlanReminders.tsx");
    expect(choice).toContain("await withHouseholdLock(() => turnOnHeld(");
    expect(choice).toContain("await withHouseholdLock(() => dropRecordsHeld())");
    expect(choice).toContain("await withHouseholdLock(() => dropMarkerHeld(");
    const notice = read("components/household/StorageNotice.tsx");
    expect(notice).toContain("const step = await withHouseholdLock(() => {");
    const page = read("components/MemberHousehold.tsx");
    expect(page).toContain("await withHouseholdLock(() => recordBackupHeld(");
    expect(page).toContain("await withHouseholdLock(() => dropMarkerHeld(");
    for (const source of [choice, notice, page]) expect(source).not.toMatch(/if \(save\(/);
  });
  it("Clear everything drops the records in the same locked step that clears the choices", () => {
    const page = read("components/MemberHousehold.tsx");
    const locked = page.slice(page.indexOf("const cleared = await withHouseholdLock("), page.indexOf("if (cleared === null)"));
    expect(locked).toContain("restoreBackup(emptyBackup(schema), schema, { clear: true });");
    expect(locked).toContain("dropRecordsHeld();");
  });
});

describe("J06-7, J06-8: clearing and leaving", () => {
  it("Clear everything says when the cookie couldn't be removed, and lists reminders when they were on", () => {
    const page = read("components/MemberHousehold.tsx");
    expect(page).toContain("else if (had) left.push(REMINDER_WORDS.clearCookieLeft);");
    // Only the cookie left (Safari removed the records): a removal that fails still says so, as the privacy notice promises.
    expect(page).toContain("const had = remindersAvailable() && (reminders || planHereNoted() || cookieHere());");
    expect(read("components/household/StorageNotice.tsx")).toContain("{stuck && <p>{W.clearCookieLeft}</p>}");
    expect(page).toContain("{reminders && <li>{REMINDER_WORDS.clearItem}</li>}");
  });
  it("sign-out and another adult signing in remove the choice, the marker and the date", () => {
    const privacy = read("lib/household/browser-privacy.ts");
    const clear = privacy.slice(privacy.indexOf("async function clearSavedChoices"), privacy.indexOf("export type Choice"));
    for (const key of ["keepwise:plan-reminders:v1", "keepwise:plan-here:v1", "keepwise:backup-at:v1"]) {
      expect(clear).toContain(`window.localStorage.removeItem("${key}");`);
    }
  });
  it("with the switch off, the notes remove anything reminders kept, and write nothing", async () => {
    const data = new Map([["keepwise:plan-reminders:v1", "{}"], ["keepwise:plan-here:v1", "1"], ["keepwise:backup-at:v1", "{}"]]);
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k) } });
    const keep = await import("../../lib/household/storage-keep");
    expect(keep.reminderRecords()).toBe(true);
    keep.dropRecordsHeld(); data.delete(keep.PLAN_HERE_KEY);
    expect([...data.keys()]).toEqual([]);
    expect(read("components/household/StorageNotice.tsx")).toContain("if (reminderRecords()) { try { dropRecordsHeld(); window.localStorage.removeItem(PLAN_HERE_KEY); }");
  });
});

describe("the words", () => {
  beforeEach(() => vi.stubEnv("KEEPWISE_DASHBOARD_COPY", ""));
  it("use Astra's replacements and never say safe, protected or guarantee", () => {
    const all = Object.values(REMINDER_WORDS).join(" ");
    expect(all).not.toMatch(/\b(safe|safely|protected|protects?|guarantee[sd]?)\b/i);
    expect(REMINDER_WORDS.missing).toBe("We can’t find saved household choices for this account in this browser. If you cleared them yourself, you can ignore this message.");
    expect(REMINDER_WORDS.sevenDays).toBe("Safari can remove saved choices after seven days of using Safari without clicking, tapping or typing on KeepWise. Simply opening the page or scrolling does not count.");
    expect(REMINDER_WORDS.ifSafari).toBe("If you use Safari, saved choices can be removed under its seven-day storage rule.");
    expect(REMINDER_WORDS.noBackup).toBe("We have no recorded backup date for this account in this browser.");
  });
  it("every line is registered, pending Ben, in group plan-reminders", async () => {
    const { claims } = JSON.parse(read("content/claims/register.json")) as { claims: { id: string; wording: string; owner: string; status: string; fixedParts?: string[] }[] };
    const mine = claims.filter((c) => c.owner === "KW-352/plan-reminders");
    expect(mine).toHaveLength(25);
    for (const c of mine) expect(groupRowState(c as never, "plan-reminders"), c.id).toBe(true);
    const held = mine.flatMap((c) => [c.wording, ...(c.fixedParts ?? [])]);
    for (const line of Object.values(REMINDER_WORDS)) expect(held).toContain(line);
    const { dashboardApprovals } = await import("../../lib/household/approval.mjs");
    if (!OPEN_GROUPS.includes("plan-reminders")) expect(dashboardApprovals().split(",")).not.toContain("plan-reminders");
    else expect(mine.every((c) => c.status === "approved")).toBe(true);
  });
});
