import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { ConversationOpeningPicker } from "../components/ConversationOpeningPicker";
import { getConversations } from "../lib/member/content";
import { claims } from "../content/claims/register.json";

vi.mock("../components/ContentArticle", () => ({ ContentArticle: ({ children }: { children?: React.ReactNode }) => <main>{children}</main> }));
vi.mock("../lib/guard", () => ({ requireLibraryAccess: vi.fn(async () => undefined) }));
import ConversationsPage from "../app/library/conversations/page";

afterEach(() => vi.unstubAllEnvs());

const examples = getConversations().map(({ id, title, choices, nextStep }) => ({
  id, title, nextStep, phrases: choices.map(({ opening, followUp }) => ({ opening, followUp })),
}));

it("lists every practice conversation as an invented situation with labelled controls", () => {
  const html = renderToStaticMarkup(<ConversationOpeningPicker examples={examples} />);
  expect(html).toContain("Try an opening line before you talk");
  expect(html).toMatch(/<label for="[^"]+">Invented situation<\/label>/);
  for (const { title } of examples) expect(html).toContain(title);
});

it("stays off the live conversation library until Ben approves CLM-7800 to CLM-7802", async () => {
  const rows = claims.filter((c) => ["CLM-7800", "CLM-7801", "CLM-7802"].includes(c.id));
  expect(rows).toHaveLength(3);
  const approved = rows.every((c) => c.status === "approved");
  vi.stubEnv("LAUNCH_ALL", "0");
  expect(renderToStaticMarkup(await ConversationsPage()).includes("Try an opening line before you talk")).toBe(approved);
  vi.stubEnv("LAUNCH_ALL", "1");
  expect(renderToStaticMarkup(await ConversationsPage())).toContain("Try an opening line before you talk");
});
