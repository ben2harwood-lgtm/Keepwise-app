import { describe, expect, it } from "vitest";
import { approvedBrief, briefLines, checkBriefs, getBriefsForChecks, isApprovedBrief, type TopicBrief } from "../../lib/research/briefs";
import { publicTopics, topicDigest } from "../../lib/research/hub";
import { HELD_TOPICS } from "../../lib/research/topics";

describe("research topic briefs", () => {
  it("pass every check (claims, certainty, no figures, held terms, register lines)", () => {
    expect(checkBriefs()).toEqual([]);
  });

  // PR 361 holds online-challenges: none of its three records met the research bar, so it gets no brief.
  const AWAITING_HOLD = new Set(["online-challenges"]);

  it("every public topic has a written summary: an older digest or a brief", () => {
    const missing = publicTopics().filter((t) => !AWAITING_HOLD.has(t.id) && !topicDigest(t.id) && !getBriefsForChecks().some((b) => b.topic === t.id));
    expect(missing.map((t) => t.id)).toEqual([]);
  });

  it("no brief exists for a held topic", () => {
    expect(getBriefsForChecks().filter((b) => HELD_TOPICS.has(b.topic))).toEqual([]);
  });

  it("a brief renders only when Ben has approved every line it shows for /research", () => {
    const b = getBriefsForChecks()[0] as TopicBrief;
    const lines = briefLines(b);
    const entry = (status: string, surfaces = ["/research"], all = lines) => [{ id: b.register, wording: all[0], lines: all.slice(1), status, surfaces }];
    expect(isApprovedBrief(b, entry("pending-ben"))).toBe(false);
    expect(isApprovedBrief(b, entry("approved", ["/"]))).toBe(false);
    expect(isApprovedBrief(b, entry("approved", ["/research"], lines.slice(0, -1)))).toBe(false);
    expect(isApprovedBrief(b, entry("approved"))).toBe(true);
  });

  it("pending briefs stay off the pages", () => {
    for (const b of getBriefsForChecks()) if (!isApprovedBrief(b)) expect(approvedBrief(b.topic)).toBeUndefined();
  });

  it("the checker catches figures, held terms and unknown claims", () => {
    const b = getBriefsForChecks()[0];
    const bad: TopicBrief = { ...b, uncertainty: "About 3 in 10 children were groomed.", answers: [{ ...b.answers[0], claims: ["nope"] }, ...b.answers.slice(1)] };
    const fake = [{ id: b.register, wording: briefLines(bad)[0], lines: briefLines(bad), status: "pending-ben", surfaces: ["/research"] }];
    const p = checkBriefs([bad], undefined, fake).join("\n");
    expect(p).toContain("no figures");
    expect(p).toContain("held for the safeguarding review");
    expect(p).toContain("unknown library claim nope");
  });
});
