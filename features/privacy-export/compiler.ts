import { cleanPngEncode, inspectImage } from "../photo-cleaner/logic/image-file";
import { contains, drawRaster, exportRaster, MAX_REDACTIONS, type Rect } from "../photo-cleaner/logic/raster";

export function selectionFits(image: Pick<ImageBitmap, "width" | "height">, crop: Rect, covers: Rect[]) {
  const bounds = { x: 0, y: 0, width: image.width, height: image.height };
  return contains(bounds, crop) && covers.length <= MAX_REDACTIONS && covers.every((cover) => contains(crop, cover));
}

export async function checkPng(blob: Blob, expected: HTMLCanvasElement, crop: Rect, covers: Rect[]) {
  if (blob.size > 64 * 1024 * 1024) throw new Error("PNG exceeds the output limit");
  const bytes = await blob.arrayBuffer();
  const info = inspectImage(bytes);
  if (info.format !== "PNG" || info.width !== crop.width || info.height !== crop.height
    || cleanPngEncode(bytes, crop.width, crop.height).size !== bytes.byteLength) {
    throw new Error("Unexpected PNG structure");
  }

  const image = await createImageBitmap(blob);
  const check = document.createElement("canvas");
  try {
    if (image.width !== crop.width || image.height !== crop.height) throw new Error("Unexpected decoded size");
    check.width = crop.width;
    check.height = crop.height;
    const actual = check.getContext("2d", { willReadFrequently: true });
    const wanted = expected.getContext("2d");
    if (!actual || !wanted) throw new Error("Pixel comparison unavailable");
    actual.drawImage(image, 0, 0);
    for (let row = 0; row < crop.height; row += 32) {
      const height = Math.min(32, crop.height - row);
      const pixels = actual.getImageData(0, row, crop.width, height).data;
      const original = wanted.getImageData(0, row, crop.width, height).data;
      if (pixels.some((value, index) => value !== original[index])) throw new Error("Decoded pixels differ");

      for (const cover of covers) {
        const start = Math.max(row, cover.y - crop.y);
        const end = Math.min(row + height, cover.y - crop.y + cover.height);
        for (let y = start; y < end; y++) {
          const startPixel = ((y - row) * crop.width + cover.x - crop.x) * 4;
          for (let i = startPixel; i < startPixel + cover.width * 4; i += 4) {
            if (pixels[i] || pixels[i + 1] || pixels[i + 2] || pixels[i + 3] !== 255) {
              throw new Error("Covered pixels are visible");
            }
          }
        }
      }
    }
  } finally {
    check.width = 0;
    image.close();
  }
}

/** Reuse T1’s orientation-aware raster path. Only the freshly rendered, checked copy can be returned. */
export async function compilePhoto(image: ImageBitmap, crop: Rect, covers: Rect[]): Promise<Blob> {
  if (!selectionFits(image, crop, covers)) throw new Error("Edits extend outside the image");
  const canvas = document.createElement("canvas");
  try {
    canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    drawRaster(canvas, image, crop, covers);
    const png = await exportRaster(canvas);
    await checkPng(png, canvas, crop, covers);
    return png;
  } finally {
    canvas.width = 0;
  }
}
