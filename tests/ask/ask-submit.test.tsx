import { useState, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Ask } from "../../app/ask/Ask";
import type { AskResult } from "../../lib/ask/answer";
import { reusedCopy } from "../../lib/ask/copy";
import { SIGNPOST } from "../../lib/signpost";

vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: vi.fn(),
}));

it("shows emergency help while the action is stalled and ignores a late cap", async () => {
  const question = "Someone is threatening my child right now";
  const signpost = SIGNPOST.split("\n").map(line => line.replace(/\*\*/g, ""));
  let resolve!: (result: AskResult) => void;
  const pending = new Promise<AskResult>(done => { resolve = done; });
  const callAction = vi.fn(() => pending);
  let result: unknown;
  const render = () => {
    vi.mocked(useState)
      .mockReturnValueOnce([question, vi.fn()])
      .mockReturnValueOnce([result, (value: unknown) => { result = value; }])
      .mockReturnValueOnce([false, vi.fn()]);
    return Ask({ callAction, signpost });
  };
  const form = render().props.children.props.children.find((child: ReactElement) => child.type === "form");
  const submission = form.props.onSubmit({ preventDefault() {} });
  expect(callAction).toHaveBeenCalledWith({ question });
  const html = renderToStaticMarkup(render());
  expect(html).toContain(reusedCopy.emergencyBand.text);
  expect(html).toContain('href="/emergency"');
  resolve({ status: "capped", which: "month" });
  await submission;
  expect(renderToStaticMarkup(render())).toContain(reusedCopy.emergencyBand.text);
});
