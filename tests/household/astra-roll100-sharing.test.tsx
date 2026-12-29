// Astra roll-100 Q04 and Q05 (29 Dec): the sharing words that said more than the code does. Each test names its finding.
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApprovedCheck, UNSENT_LINE } from "../../components/sync/SharingApp";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("Q04 J01-4: the approver's last check names the browser that was let in", () => {
  it("shows that browser's code, the one the list below uses, so the right browser is removed after a mismatch", () => {
    const shown = text(renderToStaticMarkup(<ApprovedCheck approved={{ adult: "b•••@example.org", check: "123456", browser: "K7Q2" }} onMatch={() => {}} />));
    expect(shown).toContain("Browser K7Q2");
    expect(shown).toContain("If they don’t match, don’t continue, and remove the browser with the code shown here from the list below.");
  });
});

describe("Q02 J01-7, Q04 J01-5: Send and get changes now", () => {
  it("says the plans are the same only when nothing made here is still to send", () => {
    const page = readFileSync("components/sync/SharingApp.tsx", "utf8");
    expect(page).toContain(`result.kind === "synced" && !result.unsent ? "This browser’s plan and the shared plan are now the same."`);
    expect(page).toContain("result.kind === \"synced\" ? UNSENT_LINE");
    expect(UNSENT_LINE).toContain("hasn’t been sent yet");
  });
});

describe("Q04 J01-2, J01-6, J01-8 and Q05 J01-1, J01-2: no line says more than the code knows", () => {
  const sharing = readFileSync("components/sync/SharingApp.tsx", "utf8");
  const household = readFileSync("components/sync/HouseholdSync.tsx", "utf8");
  it("a mismatched record no longer says nothing was sent: the state request reached KeepWise", () => {
    for (const page of [sharing, household]) {
      expect(page).not.toContain("doesn’t match the household, so nothing was sent");
      expect(page).toContain("KeepWise received a request to check sharing, but no plan changes were sent.");
    }
  });
  it("removal no longer promises nothing new reaches the person", () => {
    expect(sharing).not.toContain("but get nothing new");
    expect(sharing).toContain("could still see the plan through another adult’s account or browser");
  });
  it("a refused recovery code no longer says no new code was made", () => expect(sharing).not.toContain("so no new code was made"));
  it("the household line speaks of the last check, not of now", () => {
    expect(household).not.toContain("currently active");
    expect(household).toContain("No other adult accounts were active at that check.");
  });
  it("without Web Locks, saved changes are not said to stay here, and the abuse question comes before stopping", () => {
    expect(household).not.toContain("They are kept here. Try updating this browser");
    expect(household).toMatch(/saved changes may reach the other adults if sharing starts working again[^`]*\$\{WATCHED\} When you can, stop sharing on this browser\./);
  });
});

describe("Q03 J01-8: trying the household list again after a stop that cleared the plan", () => {
  it("tells the clear as what happened then, so a plan made since is never said to be gone", async () => {
    const { RETRIED_CLEAR, stopReport } = await import("../../components/household/HouseholdApp");
    const first = { local: "done", server: "failed", plan: "cleared", everywhere: false, device: "d" } as const;
    expect(stopReport(first, true)).toContain("The plan is removed from this browser.");
    const again = stopReport({ ...first, server: "done" }, true, true);
    expect(again).toContain(RETRIED_CLEAR);
    expect(again).not.toContain("The plan is removed from this browser.");
  });
});
