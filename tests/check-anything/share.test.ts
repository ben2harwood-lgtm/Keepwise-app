import { describe, expect, it } from "vitest";
import { readSharedText, SHARE_LIMIT } from "../../components/check-anything/CheckAnything";

describe("Check anything: share-to-check from the phone apps", () => {
  it("reads text shared as #share=", () => {
    const text = "Hi Mum, new number. Can you send me £300? https://pay-now.example";
    expect(readSharedText(`#share=${encodeURIComponent(text)}`)).toBe(text);
  });
  it("ignores anything else, empty text and bad encoding", () => {
    expect(readSharedText("")).toBeNull();
    expect(readSharedText("#other=abc")).toBeNull();
    expect(readSharedText("#share=")).toBeNull();
    expect(readSharedText("#share=%E0%A4%A")).toBeNull();
  });
  it("cuts long shares to the agreed limit", () => {
    expect(readSharedText(`#share=${"a".repeat(SHARE_LIMIT + 50)}`)).toHaveLength(SHARE_LIMIT);
  });
});
