/** Pure sizing and orientation maths for the photo cleaner. No browser APIs, so it can be unit tested. */

export type Size = { width: number; height: number };
export type Limits = { edge: number; pixels: number };

/**
 * The largest whole-pixel size that fits both limits, keeping the aspect ratio (each side is rounded down, so the
 * shape changes by less than one pixel). A size already inside the limits is returned unchanged.
 */
export function fitWithin({ width, height }: Size, limits: Limits): Size & { scaled: boolean } {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new RangeError("Width and height must be positive whole numbers");
  }
  const scale = Math.min(1, limits.edge / width, limits.edge / height, Math.sqrt(limits.pixels / (width * height)));
  if (scale >= 1) return { width, height, scaled: false };
  let fitWidth = Math.max(1, Math.min(limits.edge, Math.floor(width * scale)));
  let fitHeight = Math.max(1, Math.min(limits.edge, Math.floor(height * scale)));
  // Floating-point rounding can leave the product a few pixels over. Trim the longer side until it fits.
  while (fitWidth * fitHeight > limits.pixels) {
    if (fitWidth >= fitHeight) fitWidth--;
    else fitHeight--;
  }
  return { width: fitWidth, height: fitHeight, scaled: true };
}

/** Exif orientations 5 to 8 turn the picture a quarter turn, so width and height swap. */
export function swapsSides(orientation: number) {
  return orientation >= 5 && orientation <= 8;
}

/**
 * Canvas transform [a, b, c, d, e, f] that draws the stored (unturned) picture upright on a canvas of the displayed
 * size. Only used when a browser decodes a photo without applying its Exif orientation.
 */
export function orientationMatrix(orientation: number, display: Size): [number, number, number, number, number, number] {
  const { width: w, height: h } = display;
  switch (orientation) {
    case 2: return [-1, 0, 0, 1, w, 0];
    case 3: return [-1, 0, 0, -1, w, h];
    case 4: return [1, 0, 0, -1, 0, h];
    case 5: return [0, 1, 1, 0, 0, 0];
    case 6: return [0, 1, -1, 0, w, 0];
    case 7: return [0, -1, -1, 0, w, h];
    case 8: return [0, -1, 1, 0, 0, h];
    default: return [1, 0, 0, 1, 0, 0];
  }
}

/** Reads the Exif orientation (tag 0x0112) from a TIFF block. Returns 1 when it is missing or unreadable. */
export function readTiffOrientation(tiff: Uint8Array): number {
  if (tiff.length < 8) return 1;
  const data = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const order = String.fromCharCode(tiff[0], tiff[1]);
  if (order !== "II" && order !== "MM") return 1;
  const little = order === "II";
  if (data.getUint16(2, little) !== 42) return 1;
  const ifd = data.getUint32(4, little);
  if (ifd + 2 > tiff.length) return 1;
  const count = data.getUint16(ifd, little);
  for (let index = 0; index < count && index < 512; index++) {
    const entry = ifd + 2 + index * 12;
    if (entry + 12 > tiff.length) return 1;
    if (data.getUint16(entry, little) === 0x0112) {
      const value = data.getUint16(entry + 8, little);
      return data.getUint16(entry + 2, little) === 3 && value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}
