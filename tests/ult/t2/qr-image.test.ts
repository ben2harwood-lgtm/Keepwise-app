import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, decodeQrFile, decodeQrPixels, readImageDimensions } from "../../../features/link-and-qr/logic/qr-image";
import { describeQrPayload } from "../../../features/link-and-qr/logic/qr-payload";

// These checked-in fictional PNGs have a single IDAT chunk and unfiltered grayscale rows.
function fixturePixels(name: string): ImageData {
  const image = readFileSync(new URL(`../../../features/link-and-qr/fixtures/fictional-${name}.png`, import.meta.url));
  const { width, height } = readImageDimensions(Uint8Array.from(image).buffer)!;
  const rows = inflateSync(image.subarray(41, 41 + image.readUInt32BE(33)));
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const gray = rows[row * (width + 1) + column + 1];
      const pixel = (row * width + column) * 4;
      data.fill(gray, pixel, pixel + 3);
    }
  }
  return { width, height, data, colorSpace: "srgb" };
}

describe("local QR decoding", () => {
  it.each([
    ["address", "https://club.example/events?ticket=made-up", "address"],
    ["wifi", "WIFI:T:WPA;S:Example Training;P:fictional-password;;", "action"],
    ["action", "upi:fictional-payment", "action"],
    ["text", "<script>Fictional training text</script>", "text"],
  ])("decodes actual %s fixture pixels", (fixture, payload, kind) => {
    expect(decodeQrPixels(fixturePixels(fixture))).toEqual({ kind: "decoded", payload });
    expect(describeQrPayload(payload).kind).toBe(kind);
  });

  it("reports a blank raster without an invented result", () => {
    expect(decodeQrPixels({ width: 80, height: 80, data: new Uint8ClampedArray(80 * 80 * 4).fill(255),
      colorSpace: "srgb" })).toEqual({ kind: "no-code" });
  });

  it("rejects an oversized file before decoding and ignores the claimed media type", async () => {
    const oversized = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "large.png", { type: "image/png" });
    const mislabeled = new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], "example.png", { type: "image/png" });
    expect(await decodeQrFile(oversized)).toEqual({ kind: "too-large" });
    expect(await decodeQrFile(mislabeled)).toEqual({ kind: "unsupported-image" });
  });

  it("bounds source dimensions from the image header before bitmap allocation", async () => {
    const image = readFileSync(new URL("../../../features/link-and-qr/fixtures/fictional-address.png", import.meta.url));
    image.writeUInt32BE(8193, 16);
    const oversized = new File([Uint8Array.from(image)], "large.png");
    expect(await decodeQrFile(oversized)).toEqual({ kind: "too-large" });
  });
});
