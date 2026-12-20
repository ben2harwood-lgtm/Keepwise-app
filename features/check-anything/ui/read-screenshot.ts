import { decodeQrPixels, MAX_IMAGE_BYTES, readImageDimensions } from "../../link-and-qr/logic/qr-image";
import { SCREENSHOT_MIN_CONFIDENCE } from "../logic/check";

/**
 * Reads the words (and any QR code) in a screenshot on this device. The picture is decoded in this page and
 * handed to Tesseract.js (Apache-2.0), which runs in a Web Worker loaded from KeepWise's own /ocr/ folder.
 * The picture and the words never leave the device: the only network requests are for the reader's own files.
 * The reader keeps no cache (cacheMethod "none"), so nothing is written to the browser's storage either.
 */
export type ScreenshotRead =
  | { kind: "read"; text: string; confidence: number; qr: string | null }
  | { kind: "too-large" | "unsupported-image" | "unreadable-image" | "reader-unavailable" };

const MAX_SOURCE_SIDE = 8192;
const MAX_SOURCE_PIXELS = 40_000_000;
const OCR_SIDE = 2000;
const QR_SIDE = 1600;

// OpenNext uses webpack. Guard the import itself so it never emits Tesseract's Node worker chunk.
const loadOcr = typeof window === "undefined" ? null : () => import("tesseract.js");

export function screenshotText(raw: string, confidence: number) {
  // An empty chat bubble can look like a stray letter and punctuation to the reader.
  if (confidence < SCREENSHOT_MIN_CONFIDENCE && raw.replace(/[^\p{L}\p{N}]/gu, "").length < 2) return "";
  return raw.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function draw(bitmap: ImageBitmap, side: number): HTMLCanvasElement | null {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(bitmap.width * scale));
  canvas.height = Math.max(1, Math.floor(bitmap.height * scale));
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "white"; // canvas background for reading, not a UI colour
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function readScreenshot(file: File, onProgress: (fraction: number) => void, signal: { cancelled: boolean }): Promise<ScreenshotRead> {
  if (!loadOcr) return { kind: "reader-unavailable" };
  if (file.size > MAX_IMAGE_BYTES) return { kind: "too-large" };
  let bitmap: ImageBitmap;
  try {
    const buffer = await file.arrayBuffer();
    const image = readImageDimensions(buffer);
    if (!image) return { kind: "unsupported-image" };
    if (image.width < 1 || image.height < 1) return { kind: "unreadable-image" };
    if (Math.max(image.width, image.height) > MAX_SOURCE_SIDE || image.width * image.height > MAX_SOURCE_PIXELS) return { kind: "too-large" };
    bitmap = await createImageBitmap(new Blob([buffer], { type: image.type }));
  } catch {
    return { kind: "unreadable-image" };
  }
  try {
    // Check again after the browser applies the picture's orientation.
    if (bitmap.width < 1 || bitmap.height < 1 || Math.max(bitmap.width, bitmap.height) > MAX_SOURCE_SIDE
      || bitmap.width * bitmap.height > MAX_SOURCE_PIXELS) return { kind: "too-large" };
    const qrCanvas = draw(bitmap, QR_SIDE);
    const ocrCanvas = draw(bitmap, OCR_SIDE);
    if (!qrCanvas || !ocrCanvas) return { kind: "unreadable-image" };
    const qrContext = qrCanvas.getContext("2d");
    const qr = qrContext ? decodeQrPixels(qrContext.getImageData(0, 0, qrCanvas.width, qrCanvas.height)) : null;

    let worker: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | null = null;
    try {
      const { createWorker, OEM } = await loadOcr();
      worker = await createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr",
        langPath: "/ocr",
        gzip: true,
        cacheMethod: "none",
        workerBlobURL: false,
        logger: (message) => {
          if (message.status === "recognizing text") onProgress(0.3 + 0.7 * message.progress);
          else if (typeof message.progress === "number") onProgress(0.3 * message.progress);
        },
      });
      if (signal.cancelled) return { kind: "unreadable-image" };
      // Cleared, replaced or left: stop the reading at once rather than letting it run to the end.
      const live = worker;
      const stop = setInterval(() => { if (signal.cancelled) void live.terminate().catch(() => undefined); }, 200);
      let data: Awaited<ReturnType<typeof live.recognize>>["data"];
      try {
        ({ data } = await live.recognize(ocrCanvas));
      } finally {
        clearInterval(stop);
      }
      if (signal.cancelled) return { kind: "unreadable-image" };
      const text = screenshotText(data.text, data.confidence);
      return { kind: "read", text, confidence: Math.round(data.confidence), qr: qr?.kind === "decoded" ? qr.payload : null };
    } catch {
      return { kind: "reader-unavailable" };
    } finally {
      await worker?.terminate().catch(() => undefined);
    }
  } finally {
    bitmap.close();
  }
}
