import { afterEach, describe, expect, it, vi } from "vitest";
import { HEIC_HELP, inspectImage, openPhoto, PHOTO_LIMITS } from "../../../features/photo-cleaner/logic/image-file";
import { fitWithin, orientationMatrix, readTiffOrientation, swapsSides } from "../../../features/photo-cleaner/logic/scale";
import { jpegSegment, orientationExif } from "./fixtures.mjs";

const limits = { edge: PHOTO_LIMITS.edge, pixels: PHOTO_LIMITS.pixels };

function jpeg(width: number, height: number, orientation?: number) {
  const frame = Buffer.from([8, 0, 0, 0, 0, 1, 1, 0x11, 0]);
  frame.writeUInt16BE(height, 1);
  frame.writeUInt16BE(width, 3);
  return Uint8Array.from(Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    ...(orientation ? [jpegSegment(0xe1, Buffer.concat([Buffer.from("Exif\0\0"), orientationExif(orientation)]))] : []),
    jpegSegment(0xc0, frame),
    jpegSegment(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
    Buffer.from([0x42, 0xff, 0xd9]),
  ])).buffer;
}

function heic(brand = "heic") {
  return Uint8Array.from(Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`), Buffer.alloc(12)])).buffer;
}

/** A stand-in canvas that records how the picture is drawn. */
function fakeCanvas() {
  const calls: { transform?: number[]; draw?: unknown[] } = {};
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      fillRect() {},
      setTransform: (...matrix: number[]) => { calls.transform = matrix; },
      drawImage: (...args: unknown[]) => { calls.draw = args; },
    }),
  };
  vi.stubGlobal("document", { createElement: () => canvas });
  return { canvas, calls };
}

afterEach(() => vi.unstubAllGlobals());

describe("photo-cleaner scaling maths", () => {
  it("shrinks a 24 MP iPhone photo to fit 12.5 million pixels and keeps its shape", () => {
    const fit = fitWithin({ width: 5712, height: 4284 }, limits);
    expect(fit).toEqual({ width: 4082, height: 3061, scaled: true });
    expect(fit.width * fit.height).toBeLessThanOrEqual(limits.pixels);
    expect(Math.abs(fit.width / fit.height - 5712 / 4284)).toBeLessThan(1 / fit.height);
    expect(fitWithin({ width: 4284, height: 5712 }, limits)).toEqual({ width: 3061, height: 4082, scaled: true });
  });

  it("fits a 48 MP photo, a panorama and a very tall strip", () => {
    const big = fitWithin({ width: 8064, height: 6048 }, limits);
    expect(big.width * big.height).toBeLessThanOrEqual(limits.pixels);
    expect(big.width).toBeLessThanOrEqual(limits.edge);
    expect(fitWithin({ width: 16_000, height: 2000 }, limits)).toEqual({ width: 4096, height: 512, scaled: true });
    expect(fitWithin({ width: 1, height: 16_000 }, limits)).toEqual({ width: 1, height: 4096, scaled: true });
  });

  it("leaves a photo already inside the limits unchanged", () => {
    expect(fitWithin({ width: 4000, height: 3000 }, limits)).toEqual({ width: 4000, height: 3000, scaled: false });
    expect(fitWithin({ width: 4096, height: 3051 }, limits)).toEqual({ width: 4096, height: 3051, scaled: false });
  });

  it("never goes over either limit across many sizes", () => {
    for (let width = 3000; width <= 16_000; width += 777) {
      for (let height = 2000; height <= 16_000; height += 913) {
        const fit = fitWithin({ width, height }, limits);
        expect(fit.width * fit.height).toBeLessThanOrEqual(limits.pixels);
        expect(Math.max(fit.width, fit.height)).toBeLessThanOrEqual(limits.edge);
        if (!fit.scaled) continue;
        // The shorter side, worked out from the longer side and the original shape, is out by less than a pixel.
        const short = width >= height ? fit.width * height / width - fit.height : fit.height * width / height - fit.width;
        expect(Math.abs(short)).toBeLessThan(1);
      }
    }
  });

  it("refuses sizes that are not positive whole numbers", () => {
    expect(() => fitWithin({ width: 0, height: 10 }, limits)).toThrow(RangeError);
    expect(() => fitWithin({ width: 10.5, height: 10 }, limits)).toThrow(RangeError);
  });
});

describe("photo-cleaner Exif orientation", () => {
  it("reads the orientation from little- and big-endian Exif", () => {
    expect(readTiffOrientation(Uint8Array.from(orientationExif(6)))).toBe(6);
    const bigEndian = Uint8Array.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 8, 0, 0, 0, 0, 0, 0]);
    expect(readTiffOrientation(bigEndian)).toBe(8);
    expect(readTiffOrientation(Uint8Array.from([1, 2, 3]))).toBe(1);
    expect(inspectImage(jpeg(40, 30, 6)).orientation).toBe(6);
    expect(inspectImage(jpeg(40, 30)).orientation).toBe(1);
  });

  it("maps each orientation's stored corners to the right upright corners", () => {
    const apply = ([a, b, c, d, e, f]: number[], x: number, y: number) => [a * x + c * y + e, b * x + d * y + f];
    const stored = { width: 40, height: 30 };
    const expected: Record<number, number[]> = {
      1: [0, 0], 2: [40, 0], 3: [40, 30], 4: [0, 30], 5: [0, 0], 6: [30, 0], 7: [30, 40], 8: [0, 40],
    };
    for (let orientation = 1; orientation <= 8; orientation++) {
      const display = swapsSides(orientation) ? { width: 30, height: 40 } : stored;
      const matrix = orientationMatrix(orientation, display);
      expect(apply(matrix, 0, 0)).toEqual(expected[orientation]);
      // The stored picture always lands exactly inside the upright canvas.
      const far = apply(matrix, stored.width, stored.height).map(Math.abs);
      const corners = [apply(matrix, 0, 0), far, apply(matrix, stored.width, 0), apply(matrix, 0, stored.height)];
      for (const [x, y] of corners) {
        expect(Math.abs(x) === 0 || Math.abs(x) === display.width).toBe(true);
        expect(Math.abs(y) === 0 || Math.abs(y) === display.height).toBe(true);
      }
    }
  });
});

describe("photo-cleaner opening real phone photos", () => {
  it("opens a 5712 × 4284 JPEG and draws a smaller copy", async () => {
    const decoded = { width: 5712, height: 4284, close: vi.fn() };
    const { canvas, calls } = fakeCanvas();
    vi.stubGlobal("createImageBitmap", vi.fn()
      .mockResolvedValueOnce(decoded)
      .mockImplementationOnce(async () => ({ width: canvas.width, height: canvas.height })));
    const opened = await openPhoto(new File([jpeg(5712, 4284)], "IMG_0001.jpg"));
    expect(opened.original).toEqual({ width: 5712, height: 4284 });
    expect(opened.scaled).toBe(true);
    expect(opened.image).toMatchObject({ width: 4082, height: 3061 });
    expect(calls.transform).toEqual([1, 0, 0, 1, 0, 0]);
    expect(calls.draw).toEqual([decoded, 0, 0, 4082, 3061]);
    expect(decoded.close).toHaveBeenCalledOnce();
  });

  it("turns a portrait photo upright when the browser did not apply its orientation", async () => {
    const decoded = { width: 40, height: 30, close: vi.fn() };
    const { canvas, calls } = fakeCanvas();
    vi.stubGlobal("createImageBitmap", vi.fn()
      .mockResolvedValueOnce(decoded)
      .mockImplementationOnce(async () => ({ width: canvas.width, height: canvas.height })));
    const opened = await openPhoto(new File([jpeg(40, 30, 6)], "portrait.jpg"));
    expect(opened.image).toMatchObject({ width: 30, height: 40 });
    expect(opened.original).toEqual({ width: 30, height: 40 });
    expect(opened.scaled).toBe(false);
    expect(calls.transform).toEqual([0, 1, -1, 0, 30, 0]);
    expect(calls.draw).toEqual([decoded, 0, 0, 40, 30]);
  });

  it("keeps the browser's decode when it already turned the photo upright", async () => {
    const decoded = { width: 30, height: 40, close: vi.fn() };
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValueOnce(decoded));
    const opened = await openPhoto(new File([jpeg(40, 30, 6)], "portrait.jpg"));
    expect(opened.image).toBe(decoded);
    expect(decoded.close).not.toHaveBeenCalled();
  });

  it("explains how to share a JPEG when the browser can't open HEIC", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new DOMException("no decoder")));
    expect(inspectImage(heic())).toMatchObject({ format: "HEIC", metadataListed: false });
    await expect(openPhoto(new File([heic("mif1")], "IMG_0002.HEIC"))).rejects.toThrow(HEIC_HELP);
    expect(() => inspectImage(heic("avif"))).toThrow("Choose a JPEG");
  });

  it("opens a HEIC photo where the browser can decode it", async () => {
    const decoded = { width: 3000, height: 4000, close: vi.fn() };
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValueOnce(decoded));
    const opened = await openPhoto(new File([heic()], "IMG_0003.HEIC"));
    expect(opened).toMatchObject({ image: decoded, original: { width: 3000, height: 4000 }, scaled: false });
  });
});
