import { describe, expect, it } from "vitest";
import { readSharedText, SHARE_LIMIT } from "../../components/check-anything/CheckAnything";

describe("Check anything: share-to-check from the phone apps", () => {
  it("reads text shared as #share=", () => {
    const text = "Hi Mum, new number. Can you send me £300? https://pay-now.example";
    expect(readSharedText(`#share=${encodeURIComponent(text)}`)).toEqual({ text, cut: false });
  });
  it("ignores anything else, empty text and bad encoding", () => {
    expect(readSharedText("")).toBeNull();
    expect(readSharedText("#other=abc")).toBeNull();
    expect(readSharedText("#share=")).toBeNull();
    expect(readSharedText("#share=%E0%A4%A")).toBeNull();
  });
  it("cuts long shares to the agreed limit and says so, as does the app's &cut=1 mark", () => {
    const long = readSharedText(`#share=${"a".repeat(SHARE_LIMIT + 50)}`);
    expect(long?.text).toHaveLength(SHARE_LIMIT);
    expect(long?.cut).toBe(true);
    // Older app builds cut at exactly the limit without &cut=1 (Astra review 2, blocker 4).
    expect(readSharedText(`#share=${"b".repeat(SHARE_LIMIT)}`)?.cut).toBe(true);
    expect(readSharedText(`#share=${"b".repeat(SHARE_LIMIT - 1)}`)?.cut).toBe(false);
    expect(readSharedText(`#share=${encodeURIComponent("Hi Mum & Dad")}&cut=1`)).toEqual({ text: "Hi Mum & Dad", cut: true });
  });
});

import { readFileSync } from "node:fs";
import { clearShareMarker, SHARE_IMAGE_EVENT, SHARE_IMAGE_MAX_BYTES, SHARE_TEXT_EVENT, shareImageKey, sharedImage, sharedTextDetail } from "../../features/check-anything/ui/share-image";

/** A minimal PNG header (signature + IHDR) of the given size. */
function png(width: number, height: number): string {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8); b.write("IHDR", 12, "ascii"); b.writeUInt32BE(width, 16); b.writeUInt32BE(height, 20);
  return b.toString("base64");
}
/** A minimal JPEG: SOI, an SOF0 frame header with the given size, EOI. */
function jpeg(width: number, height: number): string {
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, (height >> 8) & 255, height & 255, (width >> 8) & 255, width & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), sof, Buffer.from([0xff, 0xd9])]).toString("base64");
}

describe("Check anything: screenshot sharing from the phone apps", () => {
  it("accepts a PNG or JPEG whose declared type, prefix and bytes agree", () => {
    const p = sharedImage({ type: "image/png", dataUrl: `data:image/png;base64,${png(1170, 2532)}` });
    expect(p?.file.type).toBe("image/png");
    expect([p?.width, p?.height]).toEqual([1170, 2532]);
    expect(sharedImage({ type: "image/jpeg", dataUrl: `data:image/jpeg;base64,${jpeg(1200, 2000)}` })?.file.type).toBe("image/jpeg");
  });
  it("rejects a mismatch either way, other types, bad data, oversize files and oversize pictures", () => {
    expect(sharedImage({ type: "image/jpeg", dataUrl: `data:image/jpeg;base64,${png(10, 10)}` })).toBeNull();
    expect(sharedImage({ type: "image/png", dataUrl: `data:image/png;base64,${jpeg(10, 10)}` })).toBeNull();
    expect(sharedImage({ type: "image/png", dataUrl: `data:image/jpeg;base64,${jpeg(10, 10)}` })).toBeNull();
    expect(sharedImage({ type: "image/gif", dataUrl: `data:image/gif;base64,${png(10, 10)}` })).toBeNull();
    expect(sharedImage(null)).toBeNull();
    expect(sharedImage({ type: "image/jpeg", dataUrl: "data:image/jpeg;base64,%%%" })).toBeNull();
    expect(sharedImage({ type: "image/jpeg", dataUrl: "data:image/jpeg;base64," })).toBeNull();
    expect(sharedImage({ type: "image/png", dataUrl: `data:image/png;base64,${png(9000, 100)}` })).toBeNull();
    expect(sharedImage({ type: "image/png", dataUrl: `data:image/png;base64,${png(8000, 8000)}` })).toBeNull();
    const big = Buffer.alloc(SHARE_IMAGE_MAX_BYTES + 3).toString("base64");
    expect(sharedImage({ type: "image/jpeg", dataUrl: `data:image/jpeg;base64,${big}` })).toBeNull();
  });
  it("clears only the #share-image marker and keeps the query and history state", () => {
    const calls: unknown[][] = [];
    const win = { location: { hash: "#share-image", pathname: "/library/check", search: "?from=app" }, history: { state: { key: "k" }, replaceState: (...args: unknown[]) => calls.push(args) } };
    clearShareMarker(win as never);
    expect(calls).toEqual([[{ key: "k" }, "", "/library/check?from=app"]]);
    clearShareMarker({ ...win, location: { ...win.location, hash: "#other" } } as never);
    expect(calls).toHaveLength(1);
  });
  it("only offers a share: nothing is cleared or read until the person taps", () => {
    const source = readFileSync("components/check-anything/CheckAnything.tsx", "utf8");
    expect(SHARE_IMAGE_EVENT).toBe("kw:share-image");
    const receive = source.slice(source.indexOf("const receive = (event: Event) =>"), source.indexOf("// Leaving the page"));
    expect(receive).toContain("if (!shared) return;");
    expect(receive).not.toMatch(/clearAll|chooseScreenshot|setMode/);
    expect(source).toContain('addEventListener("pagehide", leave)');
    expect(source).not.toMatch(/fetch\(|localStorage|sessionStorage|indexedDB/);
  });
  it("offers each delivery once (Astra review 2, blocker 2)", () => {
    const dataUrl = `data:image/png;base64,${png(10, 10)}`;
    expect(shareImageKey({ type: "image/png", dataUrl, id: "share-0001-abcd" })).toBe("id:share-0001-abcd");
    expect(shareImageKey({ type: "image/png", dataUrl })).toBe(shareImageKey({ type: "image/png", dataUrl, id: "no" }));
    expect(shareImageKey({ type: "image/png", dataUrl })).not.toBe(shareImageKey({ type: "image/png", dataUrl: `data:image/png;base64,${png(11, 10)}` }));
    expect(shareImageKey(null)).toBeNull();
    expect(shareImageKey({ type: "image/png" })).toBeNull();
    const source = readFileSync("components/check-anything/CheckAnything.tsx", "utf8");
    const receive = source.slice(source.indexOf("const receive = (event: Event) =>"), source.indexOf("// Leaving the page"));
    expect(receive).toMatch(/if \(!key \|\| handledShares\.current\.has\(key\)\) return;[\s\S]*handledShares\.current\.add\(key\);[\s\S]*setOfferedShare/);
  });
});

describe("Check anything: a shortened share stays marked through edits (Codex review of eb92d6a)", () => {
  it("only emptying the box, Clear or pasting over all of it ends the mark", () => {
    const source = readFileSync("components/check-anything/CheckAnything.tsx", "utf8");
    expect(source).toMatch(/if \(!value\) setSharedCut\(false\)/);
    expect(source).not.toMatch(/setText\(event\.currentTarget\.value\); setSharedCut\(false\)/);
    expect(source).toMatch(/selectionStart === 0 && box\.selectionEnd === box\.value\.length\) setSharedCut\(false\)/);
    const clear = source.slice(source.indexOf("const clearAll = useCallback"), source.indexOf("}, []);", source.indexOf("const clearAll = useCallback")));
    expect(clear).toContain("setSharedCut(false)");
  });
});

describe("Check anything: text shared from the iPhone app arrives in memory (Q02 J01-8)", () => {
  it("accepts only text with a one-use id and a cut flag, cut to the limit", () => {
    expect(SHARE_TEXT_EVENT).toBe("kw:share-text");
    expect(sharedTextDetail({ text: "Pay now", cut: false, id: "share-text-0001" })).toEqual({ text: "Pay now", cut: false, key: "id:share-text-0001" });
    const long = sharedTextDetail({ text: "a".repeat(4_050), cut: false, id: "share-text-0002" });
    expect(long?.text).toHaveLength(4_000);
    expect(long?.cut).toBe(true);
    expect(sharedTextDetail({ text: "Pay", cut: true, id: "share-text-0003" })?.cut).toBe(true);
    for (const bad of [null, "Pay", { text: "Pay", cut: false }, { text: "Pay", cut: "no", id: "share-text-0004" }, { text: " \n", cut: false, id: "share-text-0005" }, { text: 5, cut: false, id: "share-text-0006" }, { text: "Pay", cut: false, id: "bad id!" }]) {
      expect(sharedTextDetail(bad)).toBeNull();
    }
  });
  it("clears the #share-text marker too, and fills the box once per delivery without running the check", () => {
    const calls: unknown[][] = [];
    clearShareMarker({ location: { hash: "#share-text", pathname: "/library/check", search: "" }, history: { state: null, replaceState: (...args: unknown[]) => calls.push(args) } } as never);
    expect(calls).toEqual([[null, "", "/library/check"]]);
    const source = readFileSync("components/check-anything/CheckAnything.tsx", "utf8");
    const receiveText = source.slice(source.indexOf("const receiveText = (event: Event) =>"), source.indexOf("const receive = (event: Event) =>"));
    expect(receiveText).toMatch(/if \(!shared \|\| handledShares\.current\.has\(shared\.key\)\) return;\s*handledShares\.current\.add\(shared\.key\);/);
    expect(receiveText).toContain("setText(shared.text);");
    expect(receiveText).not.toMatch(/runCheck|setOutcome\(check|fetch\(/);
    expect(source).toContain("window.addEventListener(SHARE_TEXT_EVENT, receiveText);");
  });
});
