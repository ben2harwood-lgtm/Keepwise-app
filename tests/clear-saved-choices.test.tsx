import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ClearHiddenChoices, HiddenChoices } from "../components/household/ClearSavedChoices";
import { SHARED_COPIES } from "../lib/deletion-copies";

const page = (hidden: boolean) => renderToStaticMarkup(<HiddenChoices.Provider value={hidden}><ClearHiddenChoices /></HiddenChoices.Provider>);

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
