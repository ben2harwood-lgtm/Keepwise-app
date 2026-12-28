import { readImageDimensions } from "../../link-and-qr/logic/qr-image";

/**
 * Screenshot sharing from the phone apps. The app hands the picture over in memory on a "kw:share-image" event
 * (never in the address). The event has no authenticated sender, so a share is only ever offered: the page reads
 * it on this device after the person taps "Read the shared screenshot", and a rejected event changes nothing.
 */
export const SHARE_IMAGE_EVENT = "kw:share-image";
export const SHARE_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
const MAX_SIDE = 8192;
const MAX_PIXELS = 40_000_000;

export interface SharedImage {
  file: File;
  width: number;
  height: number;
}

/**
 * A PNG or JPEG data URL up to 4 MB whose stated type, data-URL prefix and actual bytes all agree, within the
 * same size limits as an uploaded screenshot. Anything else is null.
 */
export function sharedImage(detail: unknown): SharedImage | null {
  if (!detail || typeof detail !== "object") return null;
  const { type, dataUrl } = detail as { type?: unknown; dataUrl?: unknown };
  if ((type !== "image/jpeg" && type !== "image/png") || typeof dataUrl !== "string") return null;
  const prefix = `data:${type};base64,`;
  if (!dataUrl.startsWith(prefix)) return null;
  const encoded = dataUrl.slice(prefix.length);
  if (encoded.length > Math.ceil(SHARE_IMAGE_MAX_BYTES / 3) * 4) return null;
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    const binary = atob(encoded);
    if (!binary.length || binary.length > SHARE_IMAGE_MAX_BYTES) return null;
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  } catch {
    return null;
  }
  const image = readImageDimensions(bytes.buffer);
  if (!image || image.type !== type) return null;
  if (image.width < 1 || image.height < 1 || Math.max(image.width, image.height) > MAX_SIDE || image.width * image.height > MAX_PIXELS) return null;
  return { file: new File([bytes], type === "image/png" ? "shared.png" : "shared.jpg", { type }), width: image.width, height: image.height };
}

/**
 * One-use deliveries (Astra review 2, blocker 2): the key the page remembers for a delivery, so the same share can't
 * be offered twice. The apps send a one-use id ({ id }) with each share; without one, the picture's own contents
 * stand in for it. Null when the detail has no usable picture data.
 */
export function shareImageKey(detail: unknown): string | null {
  if (!detail || typeof detail !== "object") return null;
  const { id, dataUrl } = detail as { id?: unknown; dataUrl?: unknown };
  if (typeof id === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(id)) return `id:${id}`;
  if (typeof dataUrl !== "string") return null;
  let hash = 0x811c9dc5; // FNV-1a over the whole data URL
  for (let i = 0; i < dataUrl.length; i++) hash = Math.imul(hash ^ dataUrl.charCodeAt(i), 0x01000193);
  return `data:${dataUrl.length}:${(hash >>> 0).toString(16)}`;
}

/**
 * Text shared from the iPhone app (Q02 J01-8): handed over in memory on a "kw:share-text" event, like a screenshot,
 * never in the address. Each delivery carries a one-use id.
 */
export const SHARE_TEXT_EVENT = "kw:share-text";
const SHARE_TEXT_LIMIT = 4_000;

/**
 * The shared text, cut to the agreed limit (and marked cut if it was, or the app says so), with its one-use key.
 * Null unless it has a one-use id, a non-empty string and a true/false cut flag.
 */
export function sharedTextDetail(detail: unknown): { text: string; cut: boolean; key: string } | null {
  if (!detail || typeof detail !== "object") return null;
  const { text, cut, id } = detail as { text?: unknown; cut?: unknown; id?: unknown };
  if (typeof text !== "string" || typeof cut !== "boolean" || typeof id !== "string" || !/^[A-Za-z0-9_-]{8,128}$/.test(id)) return null;
  const clean = text.slice(0, SHARE_TEXT_LIMIT);
  if (!clean.trim()) return null;
  return { text: clean, cut: cut || text.length > SHARE_TEXT_LIMIT, key: `id:${id}` };
}

/** Removes the "#share-image" or "#share-text" marker, keeping the query string and the router's history state. */
export function clearShareMarker(win: Pick<Window, "location" | "history">): void {
  if (win.location.hash !== "#share-image" && win.location.hash !== "#share-text") return;
  win.history.replaceState(win.history.state, "", `${win.location.pathname}${win.location.search}`);
}
