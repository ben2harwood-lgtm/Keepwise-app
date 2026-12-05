import { decodeQR } from "qr/decode.js";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_SOURCE_PIXELS = 16_000_000;
const MAX_SOURCE_SIDE = 8192;
const MAX_DECODE_SIDE = 1600;

type ImageDimensions = { width: number; height: number; type: "image/png" | "image/jpeg" };
type ImageResult =
  | { kind: "decoded"; payload: string }
  | { kind: "too-large" | "unsupported-image" | "unreadable-image" | "no-code" };

function isJpegFrame(marker: number): boolean {
  return marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
}

// Read dimensions before asking the browser to allocate a decoded raster.
export function readImageDimensions(buffer: ArrayBuffer): ImageDimensions | null {
  const data = new DataView(buffer);
  if (data.byteLength >= 33 && data.getUint32(0) === 0x89504e47 && data.getUint32(4) === 0x0d0a1a0a &&
      data.getUint32(8) === 13 && data.getUint32(12) === 0x49484452) {
    return { width: data.getUint32(16), height: data.getUint32(20), type: "image/png" };
  }
  if (data.byteLength < 4 || data.getUint16(0) !== 0xffd8) return null;
  let offset = 2;
  while (offset + 4 <= data.byteLength && data.getUint8(offset++) === 0xff) {
    while (offset < data.byteLength && data.getUint8(offset) === 0xff) offset += 1;
    if (offset + 3 > data.byteLength) break;
    const marker = data.getUint8(offset++);
    if (marker === 0xda || marker === 0xd9) break;
    const length = data.getUint16(offset);
    if (length < 2 || offset + length > data.byteLength) break;
    if (isJpegFrame(marker)) {
      if (length < 8) break;
      return { width: data.getUint16(offset + 5), height: data.getUint16(offset + 3), type: "image/jpeg" };
    }
    offset += length;
  }
  return null;
}

function allowedDimensions(width: number, height: number): boolean {
  return width > 0 && height > 0 && Math.max(width, height) <= MAX_SOURCE_SIDE && width * height <= MAX_SOURCE_PIXELS;
}

export function decodeQrPixels(pixels: ImageData): ImageResult {
  if (Math.max(pixels.width, pixels.height) > MAX_DECODE_SIDE) return { kind: "too-large" };
  try {
    return { kind: "decoded", payload: decodeQR(pixels, { effort: 3, timeLimit: 250 }) };
  } catch {
    return { kind: "no-code" };
  }
}

export async function decodeQrFile(file: File): Promise<ImageResult> {
  if (file.size > MAX_IMAGE_BYTES) return { kind: "too-large" };
  try {
    const buffer = await file.arrayBuffer();
    const image = readImageDimensions(buffer);
    if (!image) return { kind: "unsupported-image" };
    if (!allowedDimensions(image.width, image.height)) return { kind: "too-large" };
    const scale = Math.min(1, MAX_DECODE_SIDE / Math.max(image.width, image.height));
    // Let the browser apply EXIF orientation, then size the drawing from the oriented bitmap.
    const bitmap = await createImageBitmap(new Blob([buffer], { type: image.type }));
    try {
      if (!allowedDimensions(bitmap.width, bitmap.height)) return { kind: "too-large" };
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(bitmap.width * scale));
      canvas.height = Math.max(1, Math.floor(bitmap.height * scale));
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) return { kind: "unreadable-image" };
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return decodeQrPixels(context.getImageData(0, 0, canvas.width, canvas.height));
    } finally {
      bitmap.close();
    }
  } catch {
    return { kind: "unreadable-image" };
  }
}
