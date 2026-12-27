/**
 * Saving a file or printing, in a browser and inside the iPhone and Android apps (brief A8).
 *
 * The app web views can't download or print by themselves, so inside the apps every file and print control
 * goes through the native StoreRules bridge (saveFile, print). When the bridge can't do it (an older app, or
 * the call fails), the controls stay hidden: html gets data-files-save / data-files-print only when the bridge
 * says yes, and app/globals.css hides [data-kw-save] / [data-kw-print] without them.
 *
 * Results are honest: "started" means a browser was asked to download or print (as before). In the apps,
 * "saved" means Android's save-to-file picker wrote the file, "shared" means the iPhone share sheet completed
 * (shared or saved), and "opened" means the print sheet completed. Anything else must not be followed by a "saved" or "prepared" line.
 */

/** "busy": the app already has a save or print sheet open, so this tap did nothing. */
export type SaveOutcome = "started" | "saved" | "shared" | "cancelled" | "busy" | "failed" | "unavailable";
export type PrintOutcome = "started" | "opened" | "cancelled" | "busy" | "failed" | "unavailable";
export type FileSupport = { save: boolean; print: boolean };

type Reply = { outcome?: unknown } | undefined;
type FileBridge = {
  fileSupport?: () => Promise<{ save?: unknown; print?: unknown } | undefined>;
  saveFile?: (file: { name: string; type: string; base64: string }) => Promise<Reply>;
  print?: () => Promise<Reply>;
};

const SUPPORT_TIMEOUT_MS = 1500;
/** The native side refuses bigger files (brief A8). */
export const MAX_APP_FILE_BYTES = 10 * 1024 * 1024;
let support: Promise<FileSupport> | null = null;

function bridge(): FileBridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { Capacitor?: { Plugins?: { StoreRules?: FileBridge } } }).Capacitor?.Plugins?.StoreRules;
}

/** True inside the iPhone and Android apps (app/layout.tsx sets data-app before first paint). */
export function inStoreApp(): boolean {
  return typeof document !== "undefined" && document.documentElement?.getAttribute("data-app") === "1";
}

async function askBridge(): Promise<FileSupport> {
  const native = bridge();
  if (typeof native?.fileSupport !== "function") return { save: false, print: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<undefined>((resolve) => { timer = setTimeout(() => resolve(undefined), SUPPORT_TIMEOUT_MS); });
    const reply = await Promise.race([native.fileSupport(), timeout]);
    return { save: reply?.save === true, print: reply?.print === true };
  } catch {
    return { save: false, print: false };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Browsers can always try; the apps only when the native bridge says so. Asked once per page load. */
export function fileSupport(): Promise<FileSupport> {
  if (!inStoreApp()) return Promise.resolve({ save: true, print: true });
  support ??= askBridge();
  return support;
}

/** Marks <html> so the CSS shows file and print controls in the apps only when they work. */
export async function applyFileSupport(): Promise<void> {
  if (!inStoreApp()) return;
  const { save, print } = await fileSupport();
  const root = document.documentElement;
  if (save) root.setAttribute("data-files-save", "1"); else root.removeAttribute("data-files-save");
  if (print) root.setAttribute("data-files-print", "1"); else root.removeAttribute("data-files-print");
}

function browserDownload(name: string, blob: Blob): void {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  try {
    document.body?.append(link);
    link.click();
  } finally {
    link.remove?.();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * The app's file-name rules (brief A8): letters, digits, space, dash and underscore, then one dot and a lower-case
 * extension, at most 100 characters. Extra dots and other characters become dashes. Browsers keep the original name.
 */
export function appFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const base = (dot > 0 ? name.slice(0, dot) : name).replace(/[^A-Za-z0-9 _-]/g, "-") || "file";
  const room = 100 - (extension ? extension.length + 1 : 0);
  return extension ? `${base.slice(0, room)}.${extension}` : base.slice(0, 100);
}

/** Standard, padded base64 (as btoa makes it), which the native side requires. */
async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/**
 * Saves one file: a browser download, or the app's share or save sheet. Call from a tap or click. `stillValid`, when
 * given, is asked again right before the file is handed over, after the waits for the app's answer and the encoding:
 * an account that changed meanwhile gets "failed", and the file never reaches the sheet (Astra B34 J03-2).
 */
export async function saveFile(file: { name: string; type: string; data: string | Blob }, stillValid?: () => boolean): Promise<SaveOutcome> {
  const blob = typeof file.data === "string" ? new Blob([file.data], { type: file.type }) : file.data;
  if (!inStoreApp()) {
    if (stillValid && !stillValid()) return "failed";
    try { browserDownload(file.name, blob); return "started"; } catch { return "failed"; }
  }
  const native = bridge();
  if (!(await fileSupport()).save || typeof native?.saveFile !== "function") return "unavailable";
  if (blob.size > MAX_APP_FILE_BYTES) return "failed";
  try {
    const base64 = await toBase64(blob);
    if (stillValid && !stillValid()) return "failed";
    const reply = await native.saveFile({ name: appFileName(file.name), type: file.type, base64 });
    const outcome = reply?.outcome;
    return outcome === "saved" || outcome === "shared" || outcome === "cancelled" || outcome === "busy" ? outcome : "failed";
  } catch {
    return "failed";
  }
}

/** Saves what a link points to (a data: or blob: address made on this page). */
export async function saveFromUrl(file: { name: string; type: string; url: string }): Promise<SaveOutcome> {
  try {
    // Only this page's own content: data and blob URLs, or a same-origin path.
    const url = new URL(file.url, window.location.href);
    if (url.protocol !== "data:" && url.protocol !== "blob:" && url.origin !== window.location.origin) return "failed";
    // A sign-in redirect or an error page must never be saved as the file (Astra B34 J03-3): a redirected answer fails,
    // and a JSON file must come back as JSON and parse.
    const response = await fetch(url.href, { credentials: "same-origin" });
    if (!response.ok || response.redirected) return "failed";
    const blob = await response.blob();
    if (/json/i.test(file.type)) {
      if (url.protocol !== "data:" && url.protocol !== "blob:" && !/json/i.test(response.headers.get("content-type") ?? "")) return "failed";
      try { JSON.parse(await blob.text()); } catch { return "failed"; }
    }
    return await saveFile({ name: file.name, type: file.type, data: blob });
  } catch {
    return "failed";
  }
}

/**
 * For an existing <a download> link: in a browser it does nothing and the link downloads as before; in the apps
 * it stops the link and uses the share sheet instead.
 */
export function appSaveClick(event: { preventDefault(): void; currentTarget: { getAttribute(name: string): string | null } },
  name: string, type: string): Promise<SaveOutcome> | undefined {
  if (!inStoreApp()) return undefined;
  event.preventDefault();
  const url = event.currentTarget.getAttribute("href");
  return url ? saveFromUrl({ name, type, url }) : Promise.resolve("failed");
}

/** Prints the page: the browser's print, or the app's print sheet. */
export async function printPage(): Promise<PrintOutcome> {
  if (!inStoreApp()) {
    try { window.print(); return "started"; } catch { return "failed"; }
  }
  const native = bridge();
  if (!(await fileSupport()).print || typeof native?.print !== "function") return "unavailable";
  try {
    const reply = await native.print();
    const outcome = reply?.outcome;
    return outcome === "opened" || outcome === "cancelled" || outcome === "busy" ? outcome : "failed";
  } catch {
    return "failed";
  }
}

/** True only when it is honest to say a file was saved or prepared. */
export function fileDone(outcome: SaveOutcome | PrintOutcome): boolean {
  return outcome === "started" || outcome === "saved" || outcome === "shared" || outcome === "opened";
}

/** The line to show after a save or print: the done line, nothing after a cancel, otherwise the failure line. */
export function fileMessage(outcome: SaveOutcome | PrintOutcome, done: string, failed: string): string {
  return fileDone(outcome) ? done : outcome === "cancelled" || outcome === "busy" ? "" : failed;
}

/** Test seam: forget the cached answer. */
export function resetFileSupportForTests(): void {
  support = null;
}
