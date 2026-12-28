/**
 * Saving a file or printing, in a browser and inside the iPhone and Android apps (brief A8).
 *
 * The app web views can't download or print by themselves, so inside the apps every file and print control
 * goes through the native StoreRules bridge (saveFile, print). When the bridge can't do it (an older app, or
 * the call fails), the controls stay hidden: html gets data-files-save / data-files-print only when the bridge
 * says yes, and app/globals.css hides [data-kw-save] / [data-kw-print] without them.
 *
 * Results are honest: "started" means a browser was asked to download or print (as before). In the apps,
 * "shared" means the file was handed over: Android's save-to-file picker wrote it, or the iPhone share sheet
 * completed (shared or saved). "saved" is accepted too. "opened" means the print sheet completed. Only those may be followed by a "saved" or "prepared" line.
 * The native side rejects with "busy", "unavailable" or "failed" as the error message; anything else counts as "failed".
 * Each save tells the app which page asked and when (page, since); the app refuses it if that page is no longer on
 * screen or the household lock has come back on since (it rejects "unavailable").
 */

/** "busy": the app already has a save or print sheet open, so this tap did nothing. */
export type SaveOutcome = "started" | "saved" | "shared" | "cancelled" | "busy" | "failed" | "unavailable";
/** "shared": print is off on this page (Android, household lock), so the page was saved as a PDF instead. */
export type PrintOutcome = "started" | "opened" | "shared" | "cancelled" | "busy" | "failed" | "unavailable";
/** pdf: print is off here, but the app can save the page as a PDF to print later; pdfLabel names that action. */
export type FileSupport = { save: boolean; print: boolean; pdf?: boolean; pdfLabel?: string };

type Reply = { outcome?: unknown } | undefined;
type FileBridge = {
  fileSupport?: () => Promise<{ save?: unknown; print?: unknown; pdf?: unknown; pdfLabel?: unknown } | undefined>;
  saveFile?: (file: { name: string; type: string; base64: string; ticket: string }) => Promise<Reply>;
  print?: (request: { ticket: string }) => Promise<Reply>;
  savePdf?: (request: { ticket: string }) => Promise<Reply>;
  fileTicket?: (request: { page: string }) => Promise<{ ticket?: unknown } | undefined>;
};

const SUPPORT_TIMEOUT_MS = 1500;
/** The native side refuses bigger files (brief A8). */
export const MAX_APP_FILE_BYTES = 10 * 1024 * 1024;
/** The app's answer, for the page it was asked on. The app decides per page (Android, the household lock). */
let support: { page: string; answer: Promise<FileSupport> } | null = null;
/** The page <html>'s marks are for. A print label can ask about a new page before the marks are looked at. */
let marked: string | null = null;

function bridge(): FileBridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { Capacitor?: { Plugins?: { StoreRules?: FileBridge } } }).Capacitor?.Plugins?.StoreRules;
}

/** Reads the code a native rejection carries (Capacitor puts it in the error's message, sometimes in code). */
function rejected(error: unknown): "busy" | "unavailable" | "failed" {
  const { message, code } = (error ?? {}) as { message?: unknown; code?: unknown };
  for (const value of [code, message]) if (value === "busy" || value === "unavailable") return value;
  return "failed";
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
    const answer: FileSupport = { save: reply?.save === true, print: reply?.print === true };
    // Save as PDF only replaces print, and only with the app's own (approved) label for it.
    const label = typeof reply?.pdfLabel === "string" ? reply.pdfLabel.trim() : "";
    if (!answer.print && reply?.pdf === true && label) { answer.pdf = true; answer.pdfLabel = label; }
    return answer;
  } catch {
    return { save: false, print: false };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** The page the app is asked about: the address without its #part, which a jump within the page changes. */
function currentPage(): string {
  const href = typeof window === "undefined" ? "" : window.location?.href ?? "";
  const hash = href.indexOf("#");
  return hash < 0 ? href : href.slice(0, hash);
}

/**
 * Browsers can always try; the apps only when the native bridge says so. Asked once per page: again after every
 * change of page, client-side ones included (roll-46 Q01 J01-15), because the app's answer differs from page to page.
 */
export function fileSupport(): Promise<FileSupport> {
  if (!inStoreApp()) return Promise.resolve({ save: true, print: true });
  const page = currentPage();
  if (support?.page !== page) support = { page, answer: askBridge() };
  return support.answer;
}

/**
 * Marks <html> so the CSS shows file and print controls in the apps only when they work. Called on every change of
 * page (components/FileSupport.tsx). While the app is asked about a new page, its controls stay hidden; an answer
 * for a page that is no longer on screen is never applied.
 */
export async function applyFileSupport(): Promise<void> {
  if (!inStoreApp()) return;
  const root = document.documentElement;
  const page = currentPage();
  if (marked !== page) for (const name of ["data-files-pdf", "data-files-save", "data-files-print"]) root.removeAttribute(name);
  const { save, print, pdf } = await fileSupport();
  // Moved on meanwhile: ask for the page now on screen. A change of only the ?part makes no call of its own.
  if (currentPage() !== page) return applyFileSupport();
  marked = page;
  // Print controls stay visible where the page can be saved as a PDF instead (see printPage).
  if (pdf) root.setAttribute("data-files-pdf", "1"); else root.removeAttribute("data-files-pdf");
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
 * Which page asked (Astra Q03 J01-12, roll-46 Q01 J01-12 and J01-13). Taken at the tap. In the apps it also asks
 * the native side for a one-use ticket at once: the app ties the ticket to the page on screen at that moment and
 * cancels it on any navigation (a return to the same address included), a household re-lock or a change of
 * account. Every save, PDF and print carries it, and the app checks it again before showing a sheet and before
 * writing, so a slow file or a late print can never land on another page. No clock is involved.
 */
export type SaveOrigin = { page: string; ticket?: Promise<string | undefined> };
export function saveOrigin(): SaveOrigin {
  const page = typeof window === "undefined" ? "" : window.location?.href ?? "";
  if (!inStoreApp()) return { page };
  const native = bridge();
  if (typeof native?.fileTicket !== "function") return { page, ticket: Promise.resolve(undefined) };
  let asked: Promise<{ ticket?: unknown } | undefined>;
  try { asked = native.fileTicket({ page }); } catch { asked = Promise.resolve(undefined); }
  const ticket = Promise.resolve(asked).then((reply) => (typeof reply?.ticket === "string" && reply.ticket ? reply.ticket : undefined),
    () => undefined);
  return { page, ticket };
}

/** The tap's ticket, or undefined when the app gave none (an older app, or the page had already changed). */
async function ticketOf(origin: SaveOrigin): Promise<string | undefined> {
  return origin.ticket ? await origin.ticket : undefined;
}

/** Saves one file: a browser download, or the app's share or save sheet. Call from a tap or click. */
export async function saveFile(file: { name: string; type: string; data: string | Blob },
  origin: SaveOrigin = saveOrigin(), stillValid?: () => boolean): Promise<SaveOutcome> {
  const blob = typeof file.data === "string" ? new Blob([file.data], { type: file.type }) : file.data;
  // stillValid, when given, is asked again right before the file is handed over: an account that changed meanwhile
  // gets "failed", and the file never reaches a download or the sheet (Astra B34 J03-2).
  if (!inStoreApp()) {
    if (stillValid && !stillValid()) return "failed";
    try { browserDownload(file.name, blob); return "started"; } catch { return "failed"; }
  }
  const native = bridge();
  if (!(await fileSupport()).save || typeof native?.saveFile !== "function") return "unavailable";
  if (blob.size > MAX_APP_FILE_BYTES) return "failed";
  try {
    const base64 = await toBase64(blob);
    // The family moved to another page while the file was being prepared: drop it quietly.
    if (window.location.href !== origin.page) return "cancelled";
    const ticket = await ticketOf(origin);
    if (!ticket) return "unavailable";
    if (stillValid && !stillValid()) return "failed";
    const reply = await native.saveFile({ name: appFileName(file.name), type: file.type, base64, ticket });
    const outcome = reply?.outcome;
    return outcome === "saved" || outcome === "shared" || outcome === "cancelled" || outcome === "busy" ? outcome : "failed";
  } catch (error) {
    return rejected(error);
  }
}

/** The media type without parameters, lower case: "application/json; charset=utf-8" is "application/json". */
const baseType = (type: string | null | undefined) => (type ?? "").split(";")[0].trim().toLowerCase();

/**
 * Saves what a link points to (a data: or blob: address made on this page, or a same-origin path such as the
 * account export). A redirect, or a reply of another type (a sign-in page instead of a backup, say), is refused,
 * and JSON must parse, so a wrong file is never saved under a right-looking name.
 */
export async function saveFromUrl(file: { name: string; type: string; url: string },
  origin: SaveOrigin = saveOrigin()): Promise<SaveOutcome> {
  try {
    const url = new URL(file.url, window.location.href);
    const local = url.protocol === "data:" || url.protocol === "blob:";
    if (!local && url.origin !== window.location.origin) return "failed";
    const response = await fetch(url.href, { credentials: "same-origin", redirect: local ? "follow" : "error" });
    if (!response.ok || response.redirected) return "failed";
    const blob = await response.blob();
    const expected = baseType(file.type);
    const sent = baseType(response.headers.get("content-type")) || baseType(blob.type);
    // A blob made without a type says nothing; anything that does say must match.
    if (sent && sent !== expected && !(expected === "audio/wav" && sent === "audio/x-wav")) return "failed";
    if (!sent && !local) return "failed";
    if (expected === "application/json") JSON.parse(await blob.text());
    return await saveFile({ name: file.name, type: file.type, data: blob }, origin);
  } catch {
    return "failed";
  }
}

/** Shown in the apps when a save didn't happen and the page has no message of its own (Astra PH01 J01-7). */
export const SAVE_FAILED_MESSAGE = "The file couldn't be saved. If a file was made, it may be empty or incomplete, so keep any earlier copy.";

/** One polite status line for the whole page, so a failed save is never silent. Cleared by the next save. */
function announce(message: string): void {
  if (typeof document === "undefined" || !document.body) return;
  let region = document.getElementById("kw-file-status");
  if (!region) {
    region = document.createElement("p");
    region.id = "kw-file-status";
    region.setAttribute("role", "status");
    region.className = "kw-file-status";
    // A tap clears it. It stays in the page while empty, so screen readers announce the next message.
    region.addEventListener?.("click", () => { if (region) region.textContent = ""; });
    document.body.append(region);
  }
  region.textContent = message;
}

/**
 * For an existing <a download> link: in a browser it does nothing and the link downloads as before; in the apps
 * it stops the link and uses the share sheet instead, and says so if the file couldn't be saved. A cancel or a
 * busy tap stays quiet.
 */
export function appSaveClick(event: { preventDefault(): void; currentTarget: { getAttribute(name: string): string | null } },
  name: string, type: string): Promise<SaveOutcome> | undefined {
  if (!inStoreApp()) return undefined;
  event.preventDefault();
  const origin = saveOrigin();
  announce("");
  const url = event.currentTarget.getAttribute("href");
  return (url ? saveFromUrl({ name, type, url }, origin) : Promise.resolve<SaveOutcome>("failed")).then((outcome) => {
    if (outcome === "failed" || outcome === "unavailable") announce(SAVE_FAILED_MESSAGE);
    return outcome;
  });
}

/**
 * Prints the page: the browser's print, or the app's print sheet. Where the app has print off (Android, pages the
 * household lock protects) but offers Save as PDF, the same tap saves the page as a PDF instead, and says so if
 * that fails. Call from a tap or click.
 */
export async function printPage(): Promise<PrintOutcome> {
  if (!inStoreApp()) {
    try { window.print(); return "started"; } catch { return "failed"; }
  }
  const origin = saveOrigin();
  const native = bridge();
  const can = await fileSupport();
  if (!can.print && can.pdf && typeof native?.savePdf === "function") {
    announce("");
    let outcome: PrintOutcome;
    try {
      const ticket = await ticketOf(origin);
      if (!ticket) throw new Error("unavailable");
      const reply = await native.savePdf({ ticket });
      outcome = reply?.outcome === "shared" || reply?.outcome === "cancelled" || reply?.outcome === "busy" ? reply.outcome : "failed";
    } catch (error) {
      outcome = rejected(error);
    }
    if (outcome === "failed" || outcome === "unavailable") announce(SAVE_FAILED_MESSAGE);
    return outcome;
  }
  if (!can.print || typeof native?.print !== "function") return "unavailable";
  try {
    const ticket = await ticketOf(origin);
    if (!ticket) return "unavailable";
    const reply = await native.print({ ticket });
    const outcome = reply?.outcome;
    return outcome === "opened" || outcome === "cancelled" || outcome === "busy" ? outcome : "failed";
  } catch (error) {
    return rejected(error);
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

/**
 * The words for a print control: its own label, or, where the app saves a PDF instead of printing, the app's
 * label for that. Asked for the page on screen; a print control renders <PrintLabel> (components/files), which asks
 * again on each change of page.
 */
export async function printLabel(label: string): Promise<string> {
  const can = await fileSupport();
  return !can.print && can.pdf && can.pdfLabel ? can.pdfLabel : label;
}

/** Test seam: forget the cached answer. */
export function resetFileSupportForTests(): void {
  marked = null;
  support = null;
}
