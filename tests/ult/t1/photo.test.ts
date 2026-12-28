import { afterEach, describe, expect, it, vi } from "vitest";
import { capabilityVisible, createCatalogue } from "../../../features/_shell/catalogue";
import { cleanPngEncode, inspectImage, openPhoto } from "../../../features/photo-cleaner/logic/image-file";
import { contains } from "../../../features/photo-cleaner/logic/raster";
import { manifest } from "../../../features/photo-cleaner/manifest";
import { jpegSegment, pngChunk, pngTypes, seededJpeg, seededPng, syntheticPng } from "./fixtures.mjs";

function bytes(buffer: Buffer): ArrayBuffer {
  return Uint8Array.from(buffer).buffer;
}

// Header-only fixture. The separate browser test exercises real encoded image data.
function jpegHeader(width: number, height: number) {
  const frame = Buffer.from([8, 0, 0, 0, 0, 1, 1, 0x11, 0]);
  frame.writeUInt16BE(height, 1);
  frame.writeUInt16BE(width, 3);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    jpegSegment(0xc2, frame),
    jpegSegment(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
    Buffer.from([0x42, 0xff, 0xd9]),
  ]);
}

afterEach(() => vi.unstubAllGlobals());

describe("ULT-T1 photo file boundaries", () => {
  it("registers only the dark preview", () => {
    expect(createCatalogue([{ directory: "photo-cleaner", manifest }]).get("photo-cleaner")?.manifest).toEqual(manifest);
    expect(capabilityVisible(manifest, false)).toBe(false);
    expect(capabilityVisible(manifest, true)).toBe(true);
  });

  it("reports only supported metadata groups by inspecting actual container bytes", () => {
    expect(inspectImage(bytes(seededPng(syntheticPng(30, 18))))).toEqual({
      format: "PNG", width: 30, height: 18, metadata: ["Embedded text", "Exif camera data"], orientation: 1,
    });
    expect(inspectImage(bytes(seededJpeg(jpegHeader(30, 18))))).toEqual({
      format: "JPEG", width: 30, height: 18, metadata: ["Exif camera data", "XMP data", "Embedded text"], orientation: 6,
    });
    expect(inspectImage(bytes(syntheticPng(30, 18))).metadata).toEqual([]);
  });

  it("rejects excessive byte count before reading and excessive dimensions before decoding", async () => {
    const read = vi.fn();
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    await expect(openPhoto({ size: 40 * 1024 * 1024 + 1, arrayBuffer: read } as unknown as File)).rejects.toThrow("40 MiB");
    expect(read).not.toHaveBeenCalled();
    await expect(openPhoto(new File([bytes(syntheticPng(16_385, 2))], "made-up.png"))).rejects.toThrow("too large");
    await expect(openPhoto(new File([bytes(jpegHeader(8000, 8000))], "made-up.jpg"))).rejects.toThrow("too large");
    expect(decode).not.toHaveBeenCalled();
  });

  it("rejects unsupported, animated and damaged inputs before native decode", async () => {
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    const cases = [
      [Buffer.from("<svg></svg>"), "Choose a JPEG"],
      [syntheticPng(10, 10, pngChunk("acTL", Buffer.alloc(8))), "Animated PNG"],
      [syntheticPng(10, 10).subarray(0, 40), "incomplete"],
      [Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]), "incomplete"],
    ] as const;
    for (const [data, reason] of cases) {
      await expect(openPhoto(new File([bytes(data)], "made-up.png", { type: "image/png" }))).rejects.toThrow(reason);
    }
    expect(decode).not.toHaveBeenCalled();
  });

  it("rejects a decoded size different from both inspected orientations", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 100, height: 100, close }));
    await expect(openPhoto(new File([bytes(jpegHeader(30, 18))], "made-up.jpg"))).rejects.toThrow("unsupported encoding");
    expect(close).toHaveBeenCalledOnce();
  });

  it("retains only allowed chunks from a fresh encode and checks its size", async () => {
    const data = seededPng(syntheticPng(30, 18));
    const cleaned = cleanPngEncode(bytes(data), 30, 18);
    expect(cleaned.type).toBe("image/png");
    expect(pngTypes(Buffer.from(await cleaned.arrayBuffer()))).toEqual(["IHDR", "IDAT", "IEND"]);
    expect(() => cleanPngEncode(bytes(data), 18, 30)).toThrow("incomplete");
    expect(() => cleanPngEncode(bytes(syntheticPng(30, 18, pngChunk("ABCD"))), 30, 18)).toThrow("unsupported encoding");
  });

  it("requires a non-empty, whole-pixel rectangle inside the current crop", () => {
    const crop = { x: 5, y: 20, width: 10, height: 8 };
    expect(contains(crop, crop)).toBe(true);
    expect(contains(crop, { ...crop, x: 4 })).toBe(false);
    expect(contains(crop, { ...crop, x: 6, width: 10 })).toBe(false);
    expect(contains(crop, { ...crop, height: 0 })).toBe(false);
    expect(contains(crop, { ...crop, width: 4.5 })).toBe(false);
  });
});
