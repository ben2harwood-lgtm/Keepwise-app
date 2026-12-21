// KW-CIRCLE2: what each adult sees on the Circle page (pure view, no database).
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { blocksControls, Circle2View, refusalNotice } from "../app/circle/Circle2";
import { checkNames, circle2Copy, drillKinds, planActions, type Circle2Member, type Circle2State } from "../lib/circle/phase2";

const today = "2026-12-18";
const adult: Circle2Member = { status: "member", role: "adult", phase: "active", seat: 3, household: 2, adults: 4, households: 3,
  shared: ["phrase"], tasks: ["contacts"], reminders: false, drills: [{ kind: "pause", due: "2026-12-20" }],
  checkins: [{ name: "phone-updates", on: "2026-12-18" }] };
const payer: Circle2Member = { ...adult, role: "payer", seat: 1, household: 1, tasks: [], drills: [], checkins: [],
  seats: [{ seat: 2, household: 1, state: "joined", tasks: ["updates"] }, { seat: 3, household: 2, state: "pending", until: "2026-12-19T10:00:00Z" }],
  scheduled: [{ id: "8c1f6a52-6d0e-4c37-9d55-6b7c1a2f0e11", seat: 2, kind: "callback", due: "2026-12-21" }] };

function view(state: Circle2State | undefined, extra: Partial<Parameters<typeof Circle2View>[0]> = {}) {
  const send = vi.fn();
  const element = Circle2View({ state, payer: false, joining: false, busy: false, notice: "", link: "", today, send,
    confirmEnd: false, askEnd: vi.fn(), ...extra });
  return { send, element, html: renderToStaticMarkup(element) };
}
/** Expands function components so buttons inside them can be pressed in tests. */
function buttons(node: ReactNode, found: ReactElement<{ children?: ReactNode; onClick?: () => void }>[] = []) {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<{ children?: ReactNode }>(child)) continue;
    if (typeof child.type === "function") buttons((child.type as (p: unknown) => ReactNode)(child.props), found);
    else {
      if (child.type === "button") found.push(child as never);
      buttons(child.props.children, found);
    }
  }
  return found;
}
const text = (node: ReactNode): string => renderToStaticMarkup(<>{node}</>).replace(/<[^>]+>/g, "");
const press = (element: ReactElement, label: string) => {
  const all = buttons(element);
  const button = all.find(b => text(b.props.children).trim() === label) ?? all.find(b => text(b.props.children).includes(label));
  if (!button?.props.onClick) throw Error("no button " + label);
  button.props.onClick();
};

describe("Circle page", () => {
  it("offers to start a Circle only to a payer, with explicit consent and nothing to buy", () => {
    const { html } = view({ status: "none", canStart: true }, { payer: true });
    expect(html).toContain("Start a Circle");
    expect(html).toMatch(/<input type="checkbox" required=""[^>]*\/> I’m an adult and agree to start a Circle\./);
    expect(view({ status: "none", canStart: true }).html).not.toContain("Start a Circle");
    for (const state of [{ status: "none" } as const, adult, payer]) {
      const page = view(state, { payer: true }).html;
      expect(page).not.toMatch(/£|data-kw-buy|\/pricing|\/checkout|Buy|Upgrade/);
      expect(page).toContain(circle2Copy.noMonitoring);
      expect(page).toContain(circle2Copy.noChildData);
    }
  });

  it("hides Start a Circle from a buyer the database would refuse (a one-off purchase, no subscription window)", () => {
    // The database decides eligibility (kw_circle2_can_start) and reports it as canStart; the page never guesses.
    const { html } = view({ status: "none" }, { payer: true });
    expect(html).not.toContain("Start a Circle");
    expect(html).not.toContain("Start Circle");
    expect(html).toContain("No Circle. Open a personal link to join.");
    // A refused start, from the server action or the database, gets a clear message, not the generic one.
    expect(refusalNotice({ status: "denied", reason: "not-eligible" })).toBe(circle2Copy.startRefused);
    expect(circle2Copy.startRefused).toMatch(/can’t start a Circle/);
    expect(refusalNotice({ status: "denied" })).toMatch(/could not be completed/);
    expect(refusalNotice({ status: "unavailable" })).toMatch(/could not be completed/);
  });

  it("asks a joining adult for their own consent and sends no token from the view", () => {
    const { html, element, send } = view({ status: "none" }, { joining: true });
    expect(html).toContain("I’m an adult and agree to join this Circle.");
    expect(html).toContain(circle2Copy.leave);
    const form = Children.toArray(element.props.children).find(c => isValidElement(c) && c.type === "form");
    if (!isValidElement<{ onSubmit: (e: object) => void }>(form)) throw Error("no form");
    form.props.onSubmit({ preventDefault() {} });
    expect(send).toHaveBeenCalledWith({ action: "accept", consent: true });
  });

  it("shows an adult the shared plan and only their own tasks, practices and check-ins, with counts of others", () => {
    const { html, element, send } = view(adult);
    expect(html).toContain("4 adults in 3 households. You are Adult 3, Household B.");
    expect(html).toContain(circle2Copy.counts);
    expect(html).toContain(planActions.phrase);
    expect(html).toContain(planActions.contacts);
    expect(html).toContain(`2026-12-20: ${drillKinds.pause}`);
    expect(html).toContain(`2026-12-18: ${checkNames["phone-updates"]}`);
    expect(html).toContain(circle2Copy.ownOnly);
    expect(html).toContain(circle2Copy.remindersOff);
    expect(html).not.toMatch(/Remove Adult|Invite another adult|Shared plan for everyone|Scheduled practices/);
    press(element, "Leave Circle");
    expect(send).toHaveBeenLastCalledWith({ action: "leave" });
    press(element, "I checked this");
    expect(send).toHaveBeenLastCalledWith({ action: "checkin", name: "code-word" });
    press(element, "Undo");
    expect(send).toHaveBeenLastCalledWith({ action: "uncheck", name: "phone-updates", on: "2026-12-18" });
  });

  it("gives the payer seats without names, and remove, cancel, new link and invite controls", () => {
    const { html, element, send } = view(payer, { payer: true, link: "https://example.test/circle#" + "t".repeat(43) });
    expect(html).toContain("Adult 2</strong> · Household A · joined");
    expect(html).toContain("Adult 3</strong> · Household B · link not used yet");
    expect(html).toContain("Invite another adult");
    expect(html).toContain("End Circle for everyone");
    expect(html).toContain(`value="https://example.test/circle#${"t".repeat(43)}"`);
    expect(html).not.toMatch(/@|example\.test\/circle#[^"]*\./);
    press(element, "Remove Adult 2");
    expect(send).toHaveBeenLastCalledWith({ action: "remove", seat: "2" });
    press(element, "Cancel link");
    expect(send).toHaveBeenLastCalledWith({ action: "cancel", seat: "3" });
    press(element, "New link for this seat");
    expect(send).toHaveBeenLastCalledWith({ action: "reinvite", seat: "2", consent: true });
    press(element, "Cancel");
    expect(send).toHaveBeenCalledWith({ action: "undrill", id: payer.scheduled?.[0].id });
  });

  it("stops inviting at 8 adults", () => {
    const seats = [2, 3, 4, 5, 6, 7, 8].map(seat => ({ seat, household: 1 + (seat % 4), state: "joined" as const, tasks: [] }));
    const { html } = view({ ...payer, seats, adults: 8 }, { payer: true });
    expect(html).toContain("The Circle is full: 8 adults.");
    expect(html).not.toContain("Create personal link");
  });

  it("is read-only in grace with leaving still available", () => {
    for (const state of [{ ...adult, phase: "grace" as const, closes: "2027-01-01" }, { ...payer, phase: "grace" as const, closes: "2027-01-01" }]) {
      const { html, element, send } = view(state, { payer: true });
      expect(html).toContain("This Circle closes on 2027-01-01.");
      expect(html).toContain(circle2Copy.grace);
      expect(html).not.toMatch(/I checked this<\/button>|Invite another adult|Save shared plan|Schedule practice/);
      if (state.role === "payer") {
        press(element, "End Circle for everyone");
        expect(send).not.toHaveBeenCalled();
        const confirmed = view(state, { payer: true, confirmEnd: true });
        press(confirmed.element, "Yes, end it");
        expect(confirmed.send).toHaveBeenLastCalledWith({ action: "leave" });
      } else {
        press(element, "Leave Circle");
        expect(send).toHaveBeenLastCalledWith({ action: "leave" });
      }
    }
  });

  it("asks the payer to confirm before ending the Circle, with labelled keyboard buttons; the server still decides", () => {
    const askEnd = vi.fn();
    const first = view(payer, { payer: true, askEnd });
    expect(first.html).not.toContain("End this Circle?");
    press(first.element, "End Circle for everyone");
    expect(first.send).not.toHaveBeenCalled();
    expect(askEnd).toHaveBeenLastCalledWith(true);

    const confirm = view(payer, { payer: true, askEnd, confirmEnd: true });
    expect(confirm.html).toMatch(/<div role="group" aria-labelledby="circle-end-question">/);
    expect(confirm.html).toMatch(/<p id="circle-end-question"><strong>End this Circle\?<\/strong>/);
    expect(confirm.html).toMatch(/<button type="button"[^>]*>Yes, end it<\/button>/);
    expect(confirm.html).toMatch(/<button type="button"[^>]*>Keep it<\/button>/);
    expect(confirm.html).not.toContain("End Circle for everyone</button>");
    press(confirm.element, "Keep it");
    expect(confirm.send).not.toHaveBeenCalled();
    expect(askEnd).toHaveBeenLastCalledWith(false);
    press(confirm.element, "Yes, end it");
    expect(confirm.send).toHaveBeenCalledTimes(1);
    expect(confirm.send).toHaveBeenLastCalledWith({ action: "leave" });
    // Busy (a change in flight) disables both answers.
    expect(view(payer, { payer: true, askEnd, confirmEnd: true, busy: true }).html)
      .toMatch(/<button type="button"[^>]*disabled=""[^>]*>Yes, end it<\/button>/);
    // An adult (not the payer) leaves with one press, as before; only ending for everyone asks first.
    expect(view(adult, { askEnd, confirmEnd: true }).html).not.toContain("End this Circle?");
  });

  it("names each check-in button for screen readers, starting with its visible words", () => {
    const { html } = view(adult);
    for (const label of Object.values(checkNames)) expect(html).toContain(`aria-label="I checked this: ${label.replace(/'/g, "&#x27;")}"`);
    expect(html).toContain(`aria-label="Undo: ${checkNames["phone-updates"].replace(/'/g, "&#x27;")}, 2026-12-18"`);
  });

  it("never disables the controls for a background refresh (the focus refresh would swallow the adult's click)", () => {
    expect(blocksControls("state")).toBe(false);
    for (const action of ["create", "leave", "checkin", "reminders", "invite"]) expect(blocksControls(action)).toBe(true);
  });
});
