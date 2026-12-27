import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ClearHiddenChoices, OtherAccountClears, SignedOutNotice, SignOutState, type SignOut } from "../components/household/ClearSavedChoices";
import { SHARED_COPIES } from "../lib/deletion-copies";

const page = (hidden: boolean) => renderToStaticMarkup(<SignOutState.Provider value={{ hidden }}><ClearHiddenChoices /></SignOutState.Provider>);

it("offers to clear saved choices on the sign-in page only while they are hidden", () => {
  expect(page(false)).toBe("");
  expect(renderToStaticMarkup(<ClearHiddenChoices />)).toBe("");
  // BrowserBoundary.tsx recognises this exact action and clears the browser once the server has answered.
  expect(page(true)).toContain('<form action="/auth/sign-out" method="post">');
  expect(page(true)).toContain("Sign out and clear saved choices");
});
it("says a deletion asked for by email leaves the household plan on every browser", () => {
  expect(SHARED_COPIES).toContain("on all of them if you schedule deletion or ask us to delete your account by email");
});
it("says every sign-in has ended only in the tab that asked, and nothing once someone has signed in (A05 J03-1, J03-4)", () => {
  const says = (state: SignOut, line: string | null = "Ended.") => renderToStaticMarkup(<SignOutState.Provider value={state}><SignedOutNotice everywhereLine={line} /></SignOutState.Provider>);
  expect(says({ checked: true, everywhere: true })).toContain("Ended.");
  expect(says({ checked: true, everywhere: true }, null)).toContain("You are signed out on this browser.");
  expect(says({ checked: true })).toContain("You are signed out on this browser.");
  expect(says({ checked: true, signedIn: true, everywhere: true })).toBe("");
});
it("says nothing about signing out until the browser has been checked (R73 J01-10)", () => {
  expect(renderToStaticMarkup(<SignedOutNotice everywhereLine="Ended." />)).toBe("");
});
it("warns about another account only while someone's choices are hidden and the words are approved", () => {
  const warns = (hidden: boolean, line: string | false) => renderToStaticMarkup(<SignOutState.Provider value={{ hidden }}><OtherAccountClears line={line} /></SignOutState.Provider>);
  expect(warns(true, "Clears.")).toBe("<p>Clears.</p>");
  expect(warns(true, false) + warns(false, "Clears.")).toBe("");
});
