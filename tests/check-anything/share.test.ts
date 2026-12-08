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

import { readFileSync } from "node:fs";
import { SHARE_IMAGE_EVENT, SHARE_IMAGE_MAX_BYTES, sharedImageFile } from "../../components/check-anything/CheckAnything";

describe("Check anything: screenshot sharing from the phone apps", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
  it("turns a shared JPEG or PNG data URL into a file, in memory", async () => {
    const file = sharedImageFile({ type: "image/jpeg", dataUrl: `data:image/jpeg;base64,${jpeg}` });
    expect(file?.type).toBe("image/jpeg");
    expect([...new Uint8Array(await file!.arrayBuffer())].slice(0, 3)).toEqual([0xff, 0xd8, 0xff]);
    expect(sharedImageFile({ type: "image/png", dataUrl: `data:image/png;base64,${jpeg}` })?.type).toBe("image/png");
  });
  it("refuses other types, mismatched or bad data, and anything over 4 MB", () => {
    expect(sharedImageFile(null)).toBeNull();
    expect(sharedImageFile({ type: "image/gif", dataUrl: `data:image/gif;base64,${jpeg}` })).toBeNull();
    expect(sharedImageFile({ type: "image/png", dataUrl: `data:image/jpeg;base64,${jpeg}` })).toBeNull();
    expect(sharedImageFile({ type: "image/jpeg", dataUrl: "https://example.com/a.jpg" })).toBeNull();
    expect(sharedImageFile({ type: "image/jpeg", dataUrl: "data:image/jpeg;base64,%%%" })).toBeNull();
    expect(sharedImageFile({ type: "image/jpeg", dataUrl: "data:image/jpeg;base64," })).toBeNull();
    const big = Buffer.alloc(SHARE_IMAGE_MAX_BYTES + 3).toString("base64");
    expect(sharedImageFile({ type: "image/jpeg", dataUrl: `data:image/jpeg;base64,${big}` })).toBeNull();
  });
  it("keeps the agreed contract with the apps: event name, ready flag, #share-image cleared", () => {
    const source = readFileSync("components/check-anything/CheckAnything.tsx", "utf8");
    expect(SHARE_IMAGE_EVENT).toBe("kw:share-image");
    expect(source).toContain("__kwShareImageReady = true");
    expect(source).toContain('window.location.hash === "#share-image"');
    expect(source).not.toMatch(/fetch\(|localStorage|sessionStorage|indexedDB/);
  });
});
