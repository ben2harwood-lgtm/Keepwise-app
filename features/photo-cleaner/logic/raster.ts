import { cleanPngEncode, PhotoError } from "./image-file";

export type Rect = { x: number; y: number; width: number; height: number };
export const MAX_REDACTIONS = 20;
/** Pixel colour under any transparent parts of a picture. A canvas fill value, not a page colour. */
export const PAPER = "#fff";

export function contains(outer: Rect, inner: Rect): boolean {
  return Object.values(inner).every(Number.isSafeInteger)
    && inner.width > 0 && inner.height > 0 && inner.x >= outer.x && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width
    && inner.y + inner.height <= outer.y + outer.height;
}

export function drawRaster(canvas: HTMLCanvasElement, image: ImageBitmap, crop: Rect, redactions: Rect[]) {
  canvas.width = crop.width;
  canvas.height = crop.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new PhotoError("This browser could not create the edited image.");
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, crop.width, crop.height);
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
  ctx.fillStyle = "#000";
  for (const box of redactions) {
    ctx.fillRect(box.x - crop.x, box.y - crop.y, box.width, box.height);
  }
}

export async function exportRaster(canvas: HTMLCanvasElement): Promise<Blob> {
  const { width, height } = canvas;
  const encoded = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!encoded) throw new PhotoError("This browser could not create a PNG copy.");
  return cleanPngEncode(await encoded.arrayBuffer(), width, height);
}
