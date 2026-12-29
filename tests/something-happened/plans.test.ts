import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { another, answered, MAX_PLANS, newBook, onShow, opened, parsePlans, redacted, turnTo, type Book } from "../../features/something-happened/logic/book";
import { parseAccount, type AccountRecord } from "../../features/something-happened/logic/account";
import { emptyBullying } from "../../features/something-happened/logic/bullying";
import type { PictureRecord } from "../../features/something-happened/logic/picture";
import { emptyRecord, type PathRecord } from "../../features/something-happened/logic/record";
import { account } from "../../features/something-happened/ui/account";
import { bullying } from "../../features/something-happened/ui/bullying";
import { Path } from "../../features/something-happened/ui/frame";
import { money } from "../../features/something-happened/ui/money";
import { picture } from "../../features/something-happened/ui/picture";
import { NEW } from "../../features/something-happened/words";

const today = "2027-01-11", call = { on: today, ref: "CHILD 1" };
const text = (html: string) => html.replace(/<[^>]*>/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
const shown = (plan: unknown, initial: unknown) => text(renderToStaticMarkup(createElement(Path as never, { plan, day: today, initial } as never)));

describe("a plan for each person (roll-31 Q03 J01-2)", () => {
  const first = answered(account, newBook(account.empty), { who: "child", money: "yes", contacts: { bank: call } }, today);
  it("starts blank for a second child, and leaves the first child's exactly as it was", () => {
    const two = answered(account, another(account, first, account.empty), { who: "child", money: "yes" }, "2027-01-12");
    expect(two.plans).toHaveLength(2);
    expect(two.plans[0]).toBe(first.plans[0]);
    expect(onShow(two).record).toEqual({ ...account.empty, who: "child", money: "yes", startedOn: "2027-01-12" });
    expect(account.next(onShow(two).record, today).id).toBe("bank");
    // Going back finds it as it was left.
    expect(onShow(turnTo(account, two, first.current)).record.contacts.bank?.ref).toBe("CHILD 1");
  });
  it("works for bullying and pictures, which never ask who it is about", () => {
    const one = answered(bullying, newBook(emptyBullying), { crime: "yes", contacts: { police: call } }, today);
    const two = answered(bullying, another(bullying, one, emptyBullying), { crime: "yes" }, today);
    expect(bullying.next(onShow(two).record, today).id).toBe("police");
    expect(one.plans[0].record.contacts.police).toEqual(call);
  });
  it("leaves behind a plan nobody put anything in, unless something is half-typed there", () => {
    const blank = another(account, first, { ...account.empty, who: "me" } as AccountRecord);
    expect(turnTo(account, blank, first.current).plans).toEqual(first.plans);
    expect(turnTo(account, blank, first.current, true).plans).toHaveLength(2);
    expect(another(account, first, account.empty).plans).toHaveLength(2);
    expect(turnTo(account, first, "not here")).toBe(first);
  });
  it("gives each plan an id that says nothing, and never the same one twice", () => {
    let book: Book<AccountRecord> = first;
    for (let i = 1; i < MAX_PLANS; i++) book = answered(account, another(account, book, account.empty), { who: "child", money: "no" }, today);
    expect(new Set(book.plans.map(({ id }) => id)).size).toBe(MAX_PLANS);
    expect(parsePlans(JSON.parse(JSON.stringify(book.plans)), parseAccount)).toEqual(book.plans);
    expect(parsePlans([...book.plans, { ...book.plans[0], id: "00000000000000aa" }], parseAccount)).toBeNull();
    expect(parsePlans([book.plans[0], book.plans[0]], parseAccount)).toBeNull();
    expect(parsePlans([{ ...book.plans[0], id: "Sam" }], parseAccount)).toBeNull();
  });
  it("shows every plan by number, who and day, with what is next in each", () => {
    const record: PathRecord = { ...emptyRecord, startedOn: today, who: "child", contacts: { bank: call } };
    const book = opened([{ id: "a", done: false, record }, { id: "b", done: false, record: { ...record, startedOn: "2027-01-09", contacts: {} } }], "b");
    const page = shown(money, book);
    expect(page).toContain("Plan 2: A child, started Saturday 9 January 2027");
    expect(page).toContain("Plan 1: A child, started Monday 11 January 2027Secure your accounts");
    expect(page).toContain(NEW.startOther);
    // On paper, only the plan on the screen, by its own name (G06 J01-3).
    const paper = (current: string) => { const html = shown(money, { ...book, current }); return html.slice(html.indexOf("Dates and references")); };
    expect(paper("a")).toContain("CHILD 1");
    expect(paper("a")).toContain("Plan 1: A child");
    expect(paper("a")).not.toContain("Plan 2");
    expect(paper("b")).toContain("Plan 2: A child");
    expect(paper("b")).not.toMatch(/CHILD 1|Plan 1/);
  });
});

describe("whether a plan is finished", () => {
  const over: Partial<PictureRecord> = { kind: "other", pressure: "no", talk: ["listened", "told"], contacts: { removal: call }, down: "yes", school: "no", checkIns: ["today", "week", "month"] };
  it("outlasts answers that are never kept, and ends with the next new answer", () => {
    const done = answered(picture, newBook(picture.empty), over, today);
    expect(done.plans[0].done).toBe(true);
    const later = redacted(done, picture.keepable!);
    expect(later.plans[0]).toMatchObject({ done: true, record: { kind: null, pressure: null } });
    expect(answered(picture, later, { pressure: "yes" }, today).plans[0].done).toBe(false);
    expect(answered(picture, answered(picture, later, { pressure: "no" }, today), { kind: "other" }, today).plans[0].done).toBe(true);
  });
  it("opens a book at a plan that still has something to do", () => {
    const plans = [{ id: "a", done: true, record: 1 }, { id: "b", done: false, record: 2 }];
    expect([opened(plans).current, opened(plans, "a").current, opened([plans[0]], "gone").current]).toEqual(["b", "a", "a"]);
  });
});
