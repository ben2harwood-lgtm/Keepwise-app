import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { createRequestAnalyser } from "../../../features/request-check/logic/analyse";
import { manifest } from "../../../features/request-check/manifest";
import { presentMatches } from "../../../features/request-check/ui/present-result";
import { countWithinLimit, REDACTION, replaceSelection } from "../../../features/request-check/ui/selection";
import { fictionalRelease } from "./fictional-release";

const options = { runId: "fixture-run", today: "2026-11-27", now: () => 0 };

describe("request checker editor and result boundary", () => {
  it("registers the adult checker as dark and draft", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW007", slug: "request-check", release: "dark", reviewStatus: "draft", audience: ["adult"],
    });
  });

  it("bounds Unicode code points rather than UTF-16 units", () => {
    expect(countWithinLimit("🏡".repeat(8_000))).toBe(8_000);
    expect(countWithinLimit("🏡".repeat(8_000) + "x")).toBeNull();
    expect(countWithinLimit("x".repeat(8_001))).toBeNull();
  });

  it("normalises pasted newlines and puts the redaction in the analysed text", () => {
    const text = replaceSelection("A 🏡 end", 2, 4, "line\r\nline\r");
    expect(text).toBe("A line\nline\n end");
    expect(replaceSelection(text, 2, 12, REDACTION)).toBe("A [redacted] end");
  });

  it("keeps repeated quotes separate and groups context on the same exact span", () => {
    const { rules, advice } = fictionalRelease;
    const text = "🏡 Send your\r\none-time code. Act now. Send your\r\none-time code. [redacted]";
    const result = createRequestAnalyser(rules, advice)(text, options);
    const view = presentMatches(text, result, fictionalRelease);
    expect(result.coverage).toBe("partial");
    expect(view?.requests.map(({ quote }) => quote)).toEqual(["Send your\r\none-time code", "Send your\r\none-time code"]);
    expect(view?.requests.map(({ start }) => start)).toEqual([3, text.lastIndexOf("Send")]);
    expect(view?.requests[0].explanations).toHaveLength(2);
    expect(view?.actions).toHaveLength(2);
  });

  it("closes on out-of-bounds spans, split surrogate pairs and unavailable display advice", () => {
    const { rules, advice } = fictionalRelease;
    const text = "🏡 Send your one-time code.";
    const result = createRequestAnalyser(rules, advice)(text, options);
    expect(result.matches).toHaveLength(1);
    const match = result.matches[0];
    expect(presentMatches(text, { ...result, matches: [{ ...match, end: text.length + 1 }] }, fictionalRelease)).toBeNull();
    expect(presentMatches(text, { ...result, matches: [{ ...match, start: 1 }] }, fictionalRelease)).toBeNull();
    expect(presentMatches(text, result, { rules, advice: { ...advice, blocks: [] } })).toBeNull();
    for (const status of ["held", "withdrawn"]) {
      const changed = { ...advice, blocks: advice.blocks.map((block) => ({ ...block, status })) };
      expect(presentMatches(text, result, { rules, advice: changed })).toBeNull();
      expect(createRequestAnalyser(rules, changed)(text, options)).toMatchObject({
        state: "could-not-analyse", actionIds: [], matches: [],
      });
    }
  });
});
