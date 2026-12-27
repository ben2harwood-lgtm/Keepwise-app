import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { amountPending, MemberTool } from "../components/MemberTool";
import { getMemberSchema, getTools } from "../lib/member/content";
import { emptyMember, toolDefaults, toolPrint } from "../lib/member/state";
import { URGENT_LINE } from "../lib/safety/line-fixes";

const member = vi.hoisted(() => ({ ready: true, readError: false }));
vi.mock("../lib/member/browser", () => ({ useMember: () =>
  ({ ...member, state: emptyMember(getMemberSchema()), message: "", update: () => true }) }));

const tool = (id: string) => getTools().find((item) => item.id === id)!;
const render = (id: string) => renderToStaticMarkup(<MemberTool tool={tool(id)} schema={getMemberSchema()} />);
const sheets = getTools().filter((item) => item.fields).map((item) => item.id);

describe("household sheets never print default answers as the family's", () => {
  beforeEach(() => { member.ready = true; member.readError = false; });

  it.each(sheets)("%s: no sheet and no print when the saved choices can't be read", (id) => {
    member.readError = true;
    const html = render(id);
    expect(html).toContain("We couldn’t read your saved choices, so there is no sheet to print.");
    expect(html).not.toContain("Your household sheet");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-kw-print/);
  });

  it.each(sheets)("%s: no sheet before the saved choices have been read", (id) => {
    member.ready = false;
    expect(render(id)).not.toContain("Your household sheet");
  });

  it("shows the sheet once the choices are read", () => {
    expect(render("gaming-spending")).toContain("Your household sheet");
  });

  it("holds printing while an amount is typed but not saved", () => {
    expect(amountPending(null, "0.00")).toBe(false);
    expect(amountPending("5", "5.00")).toBe(false);
    for (const draft of ["500", "", "nonsense"]) expect(amountPending(draft, "0.00")).toBe(true);
  });
});

describe("corrected sheet words", () => {
  it.each(["ask", "none"])("lists no AI help while permission is '%s'", (permission) => {
    const item = tool("ai-homework-agreement");
    const text = JSON.stringify(toolPrint(item, { ...toolDefaults(item), permission }));
    expect(text).not.toMatch(/One hint|what AI you used/);
    expect(text).toContain(permission === "none" ? "We will not use AI for this task." : "We will wait for the teacher’s yes before using AI.");
    expect(render("ai-homework-agreement")).not.toContain("what kind of help?");
  });

  it("lists the help once the teacher allows it", () => {
    const item = tool("ai-homework-agreement");
    expect(JSON.stringify(toolPrint(item, { ...toolDefaults(item), permission: "bounded" }))).toContain("One hint");
  });

  it("puts the signed 999 line first on the two-home sheet, and lets adults choose no contact", () => {
    const item = tool("caregiver-sheet");
    const [first] = toolPrint(item, { ...toolDefaults(item), handover: "none" });
    expect(first[1].startsWith(URGENT_LINE.signed)).toBe(true);
    expect(JSON.stringify(toolPrint(item, { ...toolDefaults(item), handover: "none" }))).toContain("No direct contact between the adults.");
  });
});
