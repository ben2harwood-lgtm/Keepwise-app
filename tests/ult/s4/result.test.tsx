import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResultCard, ResultState, type ResultObservation, type ResultStateKind } from "../../../features/_kit/result";

const example = {
  title: "Example check result",
  examined: "One example setting during a sample check.",
  unknown: "Other settings and later changes are unknown.",
  next: "Compare the observation with the expected setting.",
};

const observations: ResultObservation[] = [
  { id: "guide", mode: "guide", text: "The example guide was read." },
  { id: "task", mode: "self-reported", text: "You ticked the example task." },
  { id: "test", mode: "observed-test", name: "Sample check", text: "The sample returned the expected value." },
  { id: "provider", mode: "integrated-setting", name: "Example Provider", text: "The example setting was on." },
];

describe("ULT-S4 result card", () => {
  it("keeps scope, the four evidence sources, uncertainty, next steps and recovery distinct", () => {
    const html = renderToStaticMarkup(
      <ResultCard {...example} observations={observations} repeat="Run the sample check again."
        undo="Restore the example setting." headingId="example-result" headingLevel={3}
        actions={<button type="button">Repeat sample check</button>} />,
    );
    expect(html).toContain('<section aria-labelledby="example-result"');
    expect(html).toContain('<h3 id="example-result" tabindex="-1"');
    expect(html.match(/<dt>[^<]+<\/dt>/g)).toEqual([
      "<dt>What was examined</dt>", "<dt>What was observed</dt>", "<dt>What remains unknown</dt>",
      "<dt>What to do next</dt>", "<dt>How to repeat</dt>", "<dt>How to undo</dt>",
    ]);
    expect(html.match(/<strong>[^<]+<\/strong>/g)).toEqual([
      "<strong>Guide read</strong>", "<strong>Marked complete by you</strong>",
      "<strong>Observed by Sample check</strong>", "<strong>Setting reported by Example Provider</strong>",
    ]);
    for (const observation of observations) expect(html).toContain(`<p>${observation.text}</p>`);
    expect(html).toContain(example.unknown);
    expect(html).toContain('<button type="button">Repeat sample check</button>');
  });

  it("renders uncertainty with no invented observation or unavailable recovery step", () => {
    const html = renderToStaticMarkup(<ResultCard {...example} observations={[]} />);
    expect(html).toContain("No observation was recorded.");
    expect(html).toContain(example.unknown);
    expect(html).not.toMatch(/<strong>|How to repeat|How to undo|<button/);
  });

  it("treats observation text as text", () => {
    const html = renderToStaticMarkup(
      <ResultCard {...example} observations={[{ ...observations[0], text: "<b>Example only</b>" }]} />,
    );
    expect(html).toContain("&lt;b&gt;Example only&lt;/b&gt;");
  });

  it("labels multiple panels independently", () => {
    const html = renderToStaticMarkup(<><ResultState kind="empty" /><ResultState kind="denied" /></>);
    const refs = [...html.matchAll(/<section aria-labelledby="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(refs).size).toBe(2);
    for (const id of refs) expect(html).toContain(`<h2 id="${id}"`);
  });
});

const states = [
  ["empty", "No result yet", "Nothing has been examined yet.", "Start when you're ready."],
  ["denied", "Access denied", "There's no result to show.", "Check the access instructions for this tool or go back."],
  ["stale", "Result out of date", "The current state is unknown.", "Run a new check when you're ready."],
  ["unsupported", "This set-up isn't supported", "This tool couldn't examine this set-up.", "Check which set-ups the tool supports or go back."],
  ["offline", "You're offline", "There's no new result to show.", "Reconnect, then try again."],
] satisfies [ResultStateKind, string, string, string][];

describe("ULT-S4 result states", () => {
  it.each(states)("explains the %s state and offers a next step without showing an observation", (kind, title, detail, next) => {
    const html = renderToStaticMarkup(<ResultState kind={kind} />).replace(/&#x27;/g, "'");
    expect(html).toContain(`${title}</h2>`);
    expect(html).toContain(detail);
    expect(html).toContain(`<dt>What to do next</dt><dd>${next}</dd>`);
    expect(html).not.toContain("What was observed");
  });

  it("uses the tool's recovery copy and leaves navigation to its native control", () => {
    const html = renderToStaticMarkup(
      <ResultState kind="offline" next="Return to the sample guide while you wait."
        actions={<a href="#sample-guide">Return to the sample guide</a>} />,
    );
    expect(html).toContain("Return to the sample guide while you wait.");
    expect(html).toContain('<a href="#sample-guide">Return to the sample guide</a>');
    expect(html).not.toContain("Reconnect, then try again.");
  });
});
