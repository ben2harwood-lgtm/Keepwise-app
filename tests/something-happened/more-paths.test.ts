import { describe, expect, it } from "vitest";
import {
  accountDone, changedAccount, emptyAccount, nextAccount, parseAccount, sameRequest, type AccountRecord,
} from "../../features/something-happened/logic/account";
import {
  bullyingDone, changedBullying, emptyBullying, nextBullying, parseBullying, reviewDate, type BullyingRecord,
} from "../../features/something-happened/logic/bullying";

import {
  assessed, callsPolice, changedPicture, emptyPicture, nextPicture, parsePicture, pictureDone, removalDate, type PictureRecord,
} from "../../features/something-happened/logic/picture";

const on = (day: string) => ({ on: day, ref: "" });

describe("online bullying: what to do next", () => {
  const id = (record: BullyingRecord, today: string) => nextBullying(record, today).id;
  const firstDay: BullyingRecord = {
    ...emptyBullying, startedOn: "2027-01-11", talk: ["listened", "together"], crime: "no", keep: ["written", "messages"],
    app: ["reply", "report", "block"], checkIns: ["today"],
  };
  const told: BullyingRecord = { ...firstDay, school: "yes", nation: "england", contacts: { school: on("2027-01-11") } };

  it("starts by listening, then asks about the police before anything is kept, reported or blocked", () => {
    expect(id(emptyBullying, "")).toBe("listen");
    expect(id({ ...emptyBullying, talk: ["listened", "together"] }, "2027-01-11")).toBe("crime");
    expect(id({ ...firstDay, keep: [] }, "2027-01-11")).toBe("keep");
    expect(id({ ...firstDay, app: ["reply"] }, "2027-01-11")).toBe("app");
    expect(id(firstDay, "2027-01-11")).toBe("school-who");
    expect(id({ ...firstDay, school: "yes" }, "2027-01-11")).toBe("school");
  });
  it("puts the police ahead of everything, including a listening box not ticked yet", () => {
    expect(id({ ...emptyBullying, crime: "yes" }, "2027-01-11")).toBe("police");
    expect(id({ ...told, crime: "yes", stopped: "no" }, "2027-03-01")).toBe("police");
    expect(id({ ...told, crime: "yes", contacts: { ...told.contacts, police: on("2027-01-11") } }, "2027-01-12")).toBe("wait-school");
  });
  it("uses the school's own day, or suggests a week and says so", () => {
    expect(reviewDate(told)).toEqual({ on: "2027-01-18", from: "us" });
    expect(reviewDate({ ...told, reviewOn: "2027-01-14" })).toEqual({ on: "2027-01-14", from: "school" });
    expect(id({ ...told, reviewOn: "2027-01-14" }, "2027-01-13")).toBe("wait-school");
    expect(id({ ...told, reviewOn: "2027-01-14" }, "2027-01-14")).toBe("review-school");
  });
  it("doesn't hide the day to go back behind an unticked box", () => {
    expect(id({ ...told, app: [] }, "2027-01-18")).toBe("review-school");
  });
  it("goes from the school to a complaint, its answer, and whoever is next", () => {
    const again: BullyingRecord = { ...told, stopped: "no", checkIns: ["today", "week", "month"] };
    expect(id(again, "2027-01-19")).toBe("complain");
    const complained: BullyingRecord = { ...again, contacts: { ...again.contacts, complaint: on("2027-01-19") } };
    expect(id(complained, "2027-01-19")).toBe("ask-answer");
    const dated: BullyingRecord = { ...complained, answerOn: "2027-02-02" };
    expect(id(dated, "2027-02-02")).toBe("wait-answer");
    expect(id(dated, "2027-02-03")).toBe("chase-answer");
    const final: BullyingRecord = { ...dated, finalAnswer: true };
    expect(id(final, "2027-02-03")).toBe("further");
    expect(id({ ...final, contacts: { ...final.contacts, further: on("2027-02-03") } }, "2027-02-04")).toBe("wait-further");
  });
  it("shows a check-in that is due beside a school step, and ahead of a wait", () => {
    expect(nextBullying({ ...told, stopped: "no" }, "2027-01-18")).toMatchObject({ id: "complain", then: [{ id: "check-in", on: "2027-01-18" }] });
    expect(id({ ...told, reviewOn: "2027-02-01" }, "2027-01-18")).toBe("check-in");
  });
  it("comes back after a week when no school is involved, and keeps going while it does", () => {
    const home: BullyingRecord = { ...firstDay, school: "no", checkIns: ["today", "week"] };
    expect(nextBullying(home, "2027-01-12")).toMatchObject({ id: "review-home", on: "2027-01-18" });
    expect(nextBullying({ ...home, stopped: "no" }, "2027-01-18")).toMatchObject({ id: "still-going", step: "school" });
    expect(nextBullying({ ...home, checkIns: ["today", "week", "month"] }, "2027-01-25")).toEqual({ id: "review-home", step: "school", on: null });
    expect(id({ ...home, stopped: "no" }, "2027-02-10")).toBe("check-in");
  });
  it("is finished only once it has stopped, or been left, and every check-in is done", () => {
    const stopped: BullyingRecord = { ...told, stopped: "yes" };
    expect(nextBullying(stopped, "2027-01-15")).toEqual({ id: "check-in", step: "after", on: "2027-01-18" });
    const checked: BullyingRecord = { ...stopped, checkIns: ["today", "week", "month"] };
    expect(id(checked, "2027-02-10")).toBe("finished");
    expect(bullyingDone(checked, "school")).toBe(true);
    expect(id({ ...checked, stopped: "no" }, "2027-02-10")).toBe("complain");
    expect(id({ ...checked, stopped: "no", settled: true }, "2027-02-10")).toBe("finished");
    expect(id({ ...checked, stopped: null }, "2027-02-10")).toBe("review-school");
  });
  it("drops a day that a corrected date has overtaken, and an ending that no longer applies", () => {
    expect(changedBullying({ ...told, reviewOn: "2027-01-14" }, { contacts: { school: on("2027-01-15") } }).reviewOn).toBeNull();
    expect(changedBullying({ ...told, stopped: "no", settled: true }, { stopped: "yes" }).settled).toBe(false);
  });
  it("asks for a new police call when something new happens after an earlier one", () => {
    const calm: BullyingRecord = { ...told, crime: "no", contacts: { ...told.contacts, police: { on: "2027-01-11", ref: "P1" } } };
    const worse = changedBullying(calm, { crime: "yes" });
    expect(id(worse, "2027-01-12")).toBe("police");
    expect(worse.earlierPolice[0].ref).toBe("P1");
    expect(changedBullying(worse, { crime: "no" })).toEqual(calm);
    // A second call and more changes of answer keep both references.
    const second = changedBullying(worse, { contacts: { ...worse.contacts, police: { on: "2027-01-12", ref: "P2" } } });
    const third = changedBullying(changedBullying(second, { crime: "no" }), { crime: "yes" });
    expect(third.earlierPolice.map((call) => call.ref)).toEqual(["P1", "P2"]);
    expect(parseBullying(third)).toEqual(third);
  });
  it("counts a complaint as telling the school, and follows it up", () => {
    const straight: BullyingRecord = { ...told, stopped: "no", contacts: { complaint: on("2027-01-11") }, answerOn: "2027-01-18", checkIns: ["today", "week", "month"] };
    expect(id(straight, "2027-01-19")).toBe("chase-answer");
  });
  it("keeps a complaint going after the bullying stops, until the adult says it's over", () => {
    const open: BullyingRecord = { ...told, stopped: "yes", checkIns: ["today", "week", "month"], answerOn: "2027-02-02", contacts: { ...told.contacts, complaint: on("2027-01-19") } };
    expect(id(open, "2027-02-10")).toBe("chase-answer");
    expect(bullyingDone(open, "school")).toBe(false);
    expect(id(changedBullying(open, { settled: true }), "2027-02-10")).toBe("finished");
  });
  it("doesn't count an outside complaint until the school's own process has ended", () => {
    const early: BullyingRecord = { ...told, stopped: "no", checkIns: ["today", "week", "month"], contacts: { ...told.contacts, complaint: on("2027-01-19"), further: on("2027-01-20") } };
    expect(id(early, "2027-01-21")).toBe("ask-answer");
    expect(id({ ...early, finalAnswer: true }, "2027-01-21")).toBe("wait-further");
  });
  it("refuses a record that names anyone", () => {
    expect(parseBullying(told)).toEqual(told);
    expect(parseBullying({ ...told, schoolName: "Hill Road" })).toBeNull();
    expect(parseBullying({ ...told, nation: "england-wales" })).toBeNull();
  });
});

describe("a hacked account: what to do next", () => {
  const id = (record: AccountRecord, today: string) => nextAccount(record, today).id;
  const secured: AccountRecord = {
    ...emptyAccount, startedOn: "2027-01-11", money: "no", email: "done", access: "in", lock: ["password", "signout"],
    others: ["details", "same", "twostep", "devices"],
    warned: true, noReport: true,
  };

  it("asks about money first, and sends anyone unsure to the bank", () => {
    expect(id(emptyAccount, "")).toBe("money");
    expect(id({ ...secured, money: "yes" }, "2027-01-11")).toBe("bank");
  });
  it("splits on whether they can still sign in", () => {
    expect(id({ ...secured, access: null }, "2027-01-11")).toBe("access");
    expect(id({ ...secured, access: "out", lock: [] }, "2027-01-11")).toBe("recover");
    expect(id({ ...secured, lock: ["password"] }, "2027-01-11")).toBe("lock");
    expect(id({ ...secured, access: "back", lock: [] }, "2027-01-11")).toBe("lock");
    expect(id({ ...secured, access: "lost", lock: [], others: [] }, "2027-01-11")).toBe("others");
  });
  it("goes on with the other checks while the service decides, then waits and chases", () => {
    const out: AccountRecord = { ...secured, access: "out", lock: [], contacts: { recovery: on("2027-01-11") } };
    expect(id({ ...out, others: [] }, "2027-01-11")).toBe("others");
    expect(id(out, "2027-01-12")).toBe("ask-service");
    expect(id({ ...out, answerOn: "2027-01-14" }, "2027-01-14")).toBe("wait-service");
    expect(id({ ...out, answerOn: "2027-01-14" }, "2027-01-15")).toBe("chase-service");
    expect(id({ ...out, answerOn: "2027-01-30" }, "2027-01-18")).toBe("check-in");
    // A day the service has missed shows beside a check that can't wait for it.
    for (const late of [{ others: [] }, { warned: false }]) {
      expect(nextAccount({ ...out, answerOn: "2027-01-14", ...late }, "2027-01-15").then).toMatchObject([{ id: "chase-service", on: "2027-01-14" }]);
      expect(nextAccount({ ...out, answerOn: "2027-01-14", ...late }, "2027-01-14").then).toBeUndefined();
    }
    // Back in: locking them out is the next thing again, and the old date no longer chases.
    expect(id({ ...out, access: "back", answerOn: "2027-01-14" }, "2027-01-20")).toBe("lock");
    expect(accountDone(out, "access")).toBe(false);
  });
  it("checks email before the account, and asks again for every check once they're back in", () => {
    expect(id({ ...emptyAccount, money: "no" }, "2027-01-11")).toBe("email");
    const out: AccountRecord = { ...secured, access: "out", lock: [], contacts: { recovery: on("2027-01-11") }, answerOn: "2027-01-14" };
    expect(changedAccount(out, { access: "back" })).toMatchObject({ email: null, lock: [], others: [], answerOn: "2027-01-14" });
    expect(changedAccount(secured, { access: "out" })).toMatchObject({ email: "done", lock: [], others: secured.others });
    const lostEmail: AccountRecord = { ...secured, email: "cant", checkIns: ["week", "month"] };
    expect(id(lostEmail, "2027-02-11")).toBe("email-again");
    expect(accountDone(lostEmail, "access")).toBe(false);
    // A stranger holding the email matters whatever became of the account.
    expect(id({ ...lostEmail, access: "lost" }, "2027-02-11")).toBe("email-again");
    expect(id({ ...lostEmail, email: "gone" }, "2027-02-11")).toBe("email-moved");
    expect(id({ ...lostEmail, email: "gone", moved: true }, "2027-02-11")).toBe("finished");
    expect(id({ ...lostEmail, email: "none" }, "2027-02-11")).toBe("finished");
    expect(id({ ...lostEmail, email: "unchecked" }, "2027-02-11")).toBe("email");
    expect(id({ ...secured, access: "untried" }, "2027-01-11")).toBe("access");
    expect(changedAccount(secured, { access: "back" }).lock).toEqual(secured.lock);
  });
  it("starts a new request when they're locked out again, and keeps the old reference", () => {
    const back: AccountRecord = { ...secured, access: "back", contacts: { recovery: { on: "2027-01-11", ref: "R1" } }, answerOn: "2027-01-14" };
    const again = changedAccount(back, { access: "out" });
    expect(again).toMatchObject({ contacts: {}, earlier: [{ on: "2027-01-11", ref: "R1", answerOn: "2027-01-14" }], answerOn: null });
    expect(id(again, "2027-02-01")).toBe("recover");
    expect(parseAccount(again)).toEqual(again);
    expect(changedAccount(again, sameRequest(again))).toMatchObject({ contacts: { recovery: { on: "2027-01-11", ref: "R1" } }, answerOn: "2027-01-14", earlier: [] });
    const twice = changedAccount(changedAccount({ ...again, contacts: { recovery: { on: "2027-01-20", ref: "R2" } } }, { access: "back" }), { access: "out" });
    expect(twice.earlier.map((request) => request.ref)).toEqual(["R1", "R2"]);
  });
  it("lets an adult choose not to report, and finishes after the second look", () => {
    expect(id({ ...secured, noReport: false }, "2027-01-11")).toBe("report");
    expect(nextAccount(secured, "2027-01-11")).toEqual({ id: "check-in", step: "after", on: "2027-01-18" });
    expect(id({ ...secured, checkIns: ["week", "month"] }, "2027-02-11")).toBe("finished");
  });
  it("drops an answer day that a corrected date has overtaken, and refuses a record naming the account", () => {
    const out: AccountRecord = { ...secured, access: "out", contacts: { recovery: on("2027-01-11") }, answerOn: "2027-01-12" };
    expect(changedAccount(out, { contacts: { recovery: on("2027-01-13") } }).answerOn).toBeNull();
    expect(parseAccount(out)).toEqual(out);
    expect(parseAccount({ ...out, email: "sam@example.com" })).toBeNull();
  });
});

describe("a shared picture: what to do next", () => {
  const id = (record: PictureRecord, today: string) => nextPicture(record, today).id;
  const reported: PictureRecord = {
    ...emptyPicture, startedOn: "2027-01-11", talk: ["listened", "told"], kind: "sexual", pressure: "no", advice: "no", contacts: { removal: on("2027-01-11") },
    school: "no", checkIns: ["today"],
  };
  it("starts with the child, then asks what happened, and puts the police first if there is any pressure", () => {
    expect(id(emptyPicture, "")).toBe("child");
    expect(id({ ...reported, kind: null }, "2027-01-11")).toBe("what");
    expect(id({ ...reported, pressure: null }, "2027-01-11")).toBe("what");
    expect(id({ ...emptyPicture, pressure: "yes" }, "2027-01-11")).toBe("police");
  });
  it("holds back everything about taking it down until every question is answered", () => {
    expect(assessed({ ...reported, advice: null })).toBe(false);
    expect(id({ ...reported, advice: null, contacts: {} }, "2027-01-11")).toBe("what");
    expect(removalDate({ ...reported, pressure: null })).toBeNull();
    // An ordinary picture has no such question.
    expect(assessed({ ...reported, kind: "other", advice: null })).toBe(true);
  });
  it("sends a child under 13, or a picture that's been passed on, to the police too", () => {
    expect(id({ ...reported, advice: "yes" }, "2027-01-11")).toBe("police");
    expect(callsPolice({ ...reported, kind: "other", advice: "yes" })).toBe(false);
  });
  it("tells the school when a child may be unsafe, even if the child would rather wait", () => {
    const later: PictureRecord = { ...reported, down: "yes", school: "later", checkIns: ["today", "week", "month"], contacts: { ...reported.contacts, police: on("2027-01-11") } };
    expect(id({ ...later, pressure: "yes" }, "2027-02-11")).toBe("school");
    expect(id(later, "2027-02-11")).toBe("school-later");
  });
  it("opens the school part again when its answer changes or a worry appears", () => {
    const closed: PictureRecord = { ...reported, school: "yes", schoolDone: true };
    expect(changedPicture(closed, { school: "later" }).schoolDone).toBe(false);
    expect(changedPicture(closed, { pressure: "yes" }).schoolDone).toBe(false);
    expect(changedPicture(closed, { down: "yes" }).schoolDone).toBe(true);
  });
  it("asks for a new police call, and the school, when a threat appears after an earlier call", () => {
    const calm: PictureRecord = {
      ...reported, advice: "yes", down: "yes", school: "later", schoolDone: true, checkIns: ["today", "week", "month"],
      contacts: { ...reported.contacts, police: { on: "2027-01-11", ref: "P1" } },
    };
    expect(id(calm, "2027-02-11")).toBe("finished");
    const threat = changedPicture(calm, { pressure: "yes" });
    expect(threat).toMatchObject({ earlierPolice: [{ on: "2027-01-11", ref: "P1" }], schoolDone: false });
    expect(id(threat, "2027-02-11")).toBe("police");
    expect(parsePicture(threat)).toEqual(threat);
    expect(id({ ...threat, contacts: { ...threat.contacts, police: on("2027-02-11") } }, "2027-02-11")).toBe("school");
    // A wrong tap, taken back.
    expect(changedPicture(threat, { pressure: "no" })).toMatchObject({ earlierPolice: [], contacts: { police: { on: "2027-01-11", ref: "P1" } } });
    expect(parsePicture({ ...calm, pressure: "yes" })?.contacts.police?.ref).toBe("P1");
  });
  it("shows everything that's due, not just the first two", () => {
    const all: PictureRecord = { ...reported, down: "no", school: "yes", contacts: { ...reported.contacts, school: on("2027-01-11") } };
    expect(nextPicture(all, "2027-01-18")).toMatchObject({ id: "still-up", then: [{ id: "review-school" }, { id: "check-in" }] });
  });
  it("reports it, waits, checks, and goes round again if it is still up", () => {
    expect(id({ ...reported, contacts: {} }, "2027-01-11")).toBe("remove");
    expect(nextPicture(reported, "2027-01-11")).toEqual({ id: "wait-removal", step: "remove", on: "2027-01-14" });
    expect(id(reported, "2027-01-14")).toBe("check-removal");
    expect(id({ ...reported, down: "no" }, "2027-01-14")).toBe("still-up");
    expect(id({ ...reported, contacts: { removal: on("2027-01-14") } }, "2027-01-15")).toBe("wait-removal");
    expect(id({ ...reported, down: "yes" }, "2027-01-15")).toBe("check-in");
    expect(id({ ...reported, contacts: {}, left: true }, "2027-01-11")).toBe("check-in");
  });
  it("never lets an unanswered online report hold up the school or a check-in", () => {
    expect(id({ ...reported, school: null }, "2027-02-11")).toBe("school-who");
    expect(id({ ...reported, down: "no", school: "yes" }, "2027-02-11")).toBe("school");
    expect(id({ ...reported, down: "no", left: true }, "2027-01-20")).toBe("check-in");
  });
  it("waits for a child who doesn't want the school to know, and asks again", () => {
    const later: PictureRecord = { ...reported, down: "yes", school: "later", checkIns: ["today", "week"] };
    expect(id({ ...later, checkIns: ["today"] }, "2027-01-12")).toBe("check-in");
    expect(nextPicture({ ...later, checkIns: ["today", "week", "month"] }, "2027-02-11")).toMatchObject({ id: "school-later", step: "school" });
    expect(id({ ...later, checkIns: ["today", "week", "month"], schoolDone: true }, "2027-02-11")).toBe("finished");
  });
  it("follows the school up on its own day, or after a week", () => {
    const told: PictureRecord = { ...reported, down: "yes", school: "yes", checkIns: ["today", "week", "month"] };
    expect(id(told, "2027-01-11")).toBe("school");
    const waiting: PictureRecord = { ...told, contacts: { ...told.contacts, school: on("2027-01-11") } };
    expect(nextPicture(waiting, "2027-01-12")).toMatchObject({ id: "wait-school", on: "2027-01-18" });
    expect(id({ ...waiting, reviewOn: "2027-01-13" }, "2027-01-13")).toBe("review-school");
    expect(id({ ...waiting, schoolDone: true }, "2027-01-13")).toBe("finished");
    expect(changedPicture({ ...waiting, reviewOn: "2027-01-13" }, { contacts: { school: on("2027-01-15") } }).reviewOn).toBeNull();
  });
  it("shows a school day or check-in that is due beside a picture that is still up", () => {
    const up: PictureRecord = { ...reported, down: "no", school: "yes", reviewOn: "2027-01-13", contacts: { ...reported.contacts, school: on("2027-01-11") } };
    expect(nextPicture(up, "2027-01-12")).toEqual({ id: "still-up", step: "remove", on: null });
    expect(nextPicture(up, "2027-01-13")).toMatchObject({ id: "still-up", then: [{ id: "review-school", on: "2027-01-13" }] });
    expect(nextPicture({ ...up, schoolDone: true }, "2027-01-18")).toMatchObject({ id: "still-up", then: [{ id: "check-in", on: "2027-01-18" }] });
  });
  it("isn't finished while the picture is up or a check-in is left", () => {
    expect(pictureDone({ ...reported, down: "no" }, "remove")).toBe(false);
    expect(id({ ...reported, down: "yes", checkIns: ["today", "week", "month"] }, "2027-02-11")).toBe("finished");
  });
  it("refuses a record with a link or a name", () => {
    expect(parsePicture(reported)).toEqual(reported);
    expect(parsePicture({ ...reported, url: "https://example.com" })).toBeNull();
  });
});
