import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { approvedBrief, briefLines, getBriefsForChecks, isApprovedBrief, type TopicBrief } from "../../lib/research/briefs";
import { checkBriefs, checkDigestRegister } from "../../lib/research/briefs-checks";
import { DIGEST_TOPIC, publicTopics } from "../../lib/research/hub";
import { HELD_TOPICS } from "../../lib/research/topics";

describe("research topic briefs", () => {
  it("pass every check (claims, certainty, no figures, held terms, register lines)", () => {
    expect(checkBriefs()).toEqual([]);
  });

  // PR 361 holds online-challenges: none of its three records met the research bar, so it gets no brief.
  const AWAITING_HOLD = new Set(["online-challenges"]);
  const DIGEST_TOPICS = new Set(Object.values(DIGEST_TOPIC));

  it("every public topic has a written summary: an older digest or a brief", () => {
    const missing = publicTopics().filter((t) => !AWAITING_HOLD.has(t.id) && !DIGEST_TOPICS.has(t.id) && !getBriefsForChecks().some((b) => b.topic === t.id));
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

describe("older research summaries (digests)", () => {
  it("every digest has a register entry holding every line its page shows", async () => {
    expect(checkDigestRegister()).toEqual([]);
  });

  it("a digest renders only when its entry is approved for /research and holds every line", async () => {
    const { DIGEST_REGISTER, digestLines, isApprovedDigest } = await import("../../lib/research/briefs");
    const { getDigests } = await import("../../lib/research/library");
    const d = getDigests()[0];
    const lines = digestLines(d);
    const entry = (status: string, all = lines) => [{ id: DIGEST_REGISTER[d.slug], wording: all[0], lines: all.slice(1), status, surfaces: ["/research"] }];
    // The real register: still waiting, or approved with every line (then the digest renders).
    const { claims: slim } = await import("../../lib/trust/claims-slim.generated.json");
    const real = (slim as { id?: string; status: string }[]).find((c) => c.id === DIGEST_REGISTER[d.slug]);
    expect(isApprovedDigest(d)).toBe(real?.status === "approved" && isApprovedDigest(d, entry("approved")));
    if (real?.status !== "approved") expect(isApprovedDigest(d)).toBe(false);
    expect(isApprovedDigest(d, entry("pending-ben"))).toBe(false);
    expect(isApprovedDigest(d, entry("approved", lines.slice(0, -1)))).toBe(false);
    expect(isApprovedDigest(d, entry("approved"))).toBe(true);
  });
});

describe("bundle size", () => {
  it("pages read the slim register, never the full one", () => {
    const src = (f: string) => fs.readFileSync(f, "utf8");
    expect(src("lib/research/briefs.ts")).not.toMatch(/from "[^"]*claims\/register\.json"/);
    expect(src("lib/research/hub.ts")).not.toMatch(/from "[^"]*claims\/register\.json"/);
  });
});
