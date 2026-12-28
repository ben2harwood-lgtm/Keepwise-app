import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_APP_FILE_BYTES, appSaveClick, applyFileSupport, fileDone, fileMessage, fileSupport, inStoreApp, printPage,
  SAVE_FAILED_MESSAGE, printLabel, resetFileSupportForTests, saveFile, saveFromUrl,
} from "../../lib/files/output";

type Bridge = { fileSupport?: unknown; saveFile?: unknown; print?: unknown; savePdf?: unknown; fileTicket?: unknown };

function setup({ app, bridge }: { app: boolean; bridge?: Bridge }) {
  // The app's one-use ticket for each tap (roll-46 Q01 J01-12): a fixed one unless a test brings its own.
  if (bridge && !("fileTicket" in bridge)) bridge.fileTicket = async () => ({ ticket: "ticket-1" });
  const attrs = new Map<string, string>(app ? [["data-app", "1"]] : []);
  const documentElement = {
    getAttribute: (name: string) => attrs.get(name) ?? null,
    setAttribute: (name: string, value: string) => { attrs.set(name, value); },
    removeAttribute: (name: string) => { attrs.delete(name); },
  };
  const link = { href: "", download: "", rel: "", click: vi.fn(), remove: vi.fn() };
  const nodes = new Map<string, { id: string; textContent: string; hidden: boolean; className: string; attrs: Map<string, string>; setAttribute(n: string, v: string): void }>();
  const status = () => nodes.get("kw-file-status");
  const append = vi.fn((node: { id?: string }) => { if (node.id) nodes.set(node.id, node as never); });
  const createElement = vi.fn((tag: string): unknown => {
    if (tag === "a") return link;
    const attrs = new Map<string, string>();
    return { id: "", textContent: "", hidden: false, className: "", attrs, setAttribute: (n: string, v: string) => { attrs.set(n, v); } };
  });
  vi.stubGlobal("document", { documentElement, createElement, body: { append }, getElementById: (id: string) => nodes.get(id) ?? null });
  const print = vi.fn();
  vi.stubGlobal("window", {
    print,
    location: { href: "https://keepwise.uk/plan", origin: "https://keepwise.uk" },
    Capacitor: bridge ? { Plugins: { StoreRules: bridge } } : undefined,
  });
  const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:file");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  return { attrs, link, append, print, createObjectURL, status };
}

beforeEach(() => { resetFileSupportForTests(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("in a browser", () => {
  it("downloads as before, in the same tap, and says started", async () => {
    const { link, createObjectURL } = setup({ app: false });
    const pending = saveFile({ name: "plan.json", type: "application/json", data: "{}" });
    expect(link.click).toHaveBeenCalledOnce(); // before any await, so the browser keeps the tap
    expect(link.download).toBe("plan.json");
    await expect(pending).resolves.toBe("started");
    expect((createObjectURL.mock.calls[0][0] as Blob).type).toBe("application/json");
    expect(inStoreApp()).toBe(false);
    await expect(fileSupport()).resolves.toEqual({ save: true, print: true });
  });

  it("reports a failed download instead of throwing", async () => {
    const { link } = setup({ app: false });
    link.click.mockImplementationOnce(() => { throw new Error("blocked"); });
    await expect(saveFile({ name: "a.txt", type: "text/plain", data: "x" })).resolves.toBe("failed");
    expect(link.remove).toHaveBeenCalledOnce();
  });

  it("prints with the browser and leaves links alone", async () => {
    const { print } = setup({ app: false });
    await expect(printPage()).resolves.toBe("started");
    expect(print).toHaveBeenCalledOnce();
    const event = { preventDefault: vi.fn(), currentTarget: { getAttribute: () => "data:text/plain,x" } };
    expect(appSaveClick(event, "a.txt", "text/plain")).toBeUndefined();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe("in the apps", () => {
  it("hides both controls when the app has no file support", async () => {
    const { attrs, link, print } = setup({ app: true, bridge: {} });
    await applyFileSupport();
    expect(attrs.has("data-files-save")).toBe(false);
    expect(attrs.has("data-files-print")).toBe(false);
    await expect(saveFile({ name: "a.txt", type: "text/plain", data: "x" })).resolves.toBe("unavailable");
    await expect(printPage()).resolves.toBe("unavailable");
    expect(link.click).not.toHaveBeenCalled();
    expect(print).not.toHaveBeenCalled();
  });

  it("hides the controls when the bridge is slow or fails", async () => {
    setup({ app: true, bridge: { fileSupport: () => new Promise(() => undefined) } });
    const slow = fileSupport();
    await vi.advanceTimersByTimeAsync(1500);
    await expect(slow).resolves.toEqual({ save: false, print: false });
    resetFileSupportForTests();
    setup({ app: true, bridge: { fileSupport: () => Promise.reject(new Error("no")) } });
    await expect(fileSupport()).resolves.toEqual({ save: false, print: false });
    resetFileSupportForTests();
    setup({ app: true, bridge: { fileSupport: async () => ({ save: "yes", print: 1 }) } });
    await expect(fileSupport()).resolves.toEqual({ save: false, print: false });
  });

  it("shows only what the bridge says it can do, and asks once", async () => {
    const ask = vi.fn(async () => ({ save: true, print: false }));
    const { attrs } = setup({ app: true, bridge: { fileSupport: ask } });
    await applyFileSupport();
    await fileSupport();
    expect(attrs.get("data-files-save")).toBe("1");
    expect(attrs.has("data-files-print")).toBe(false);
    expect(ask).toHaveBeenCalledOnce();
  });

  it("sends the file to the native sheet as base64 and maps its answer", async () => {
    const native = vi.fn(async (_file: { name: string; type: string; base64: string }) => ({ outcome: "shared" }));
    const { link } = setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native } });
    await expect(saveFile({ name: "card.txt", type: "text/plain", data: "Hello £" })).resolves.toBe("shared");
    expect(native).toHaveBeenCalledWith({ name: "card.txt", type: "text/plain", base64: "SGVsbG8gwqM=", // padded
      ticket: "ticket-1" });
    await saveFile({ name: "backup.2026.JSON", type: "application/json", data: "{}" });
    expect(native).toHaveBeenLastCalledWith(expect.objectContaining({ name: "backup-2026.json" }));
    expect(link.click).not.toHaveBeenCalled();
    for (const [reply, outcome] of [[{ outcome: "saved" }, "saved"], [{ outcome: "cancelled" }, "cancelled"],
      [{ outcome: "busy" }, "busy"], [{ outcome: "done" }, "failed"], [undefined, "failed"]] as const) {
      native.mockResolvedValueOnce(reply as never);
      await expect(saveFile({ name: "a.txt", type: "text/plain", data: "x" })).resolves.toBe(outcome);
    }
    native.mockRejectedValueOnce(new Error("disk full"));
    await expect(saveFile({ name: "a.txt", type: "text/plain", data: "x" })).resolves.toBe("failed");
  });

  it("keeps the native refusal codes, so a busy tap stays quiet and a refusal says it couldn't", async () => {
    const save = vi.fn();
    const print = vi.fn();
    setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: save, print } });
    for (const [error, outcome] of [[new Error("busy"), "busy"], [new Error("unavailable"), "unavailable"],
      [{ code: "busy", message: "Sheet open" }, "busy"], [new Error("failed"), "failed"], [new Error("Busy"), "failed"],
      ["busy", "failed"], [undefined, "failed"]] as const) {
      save.mockRejectedValueOnce(error);
      await expect(saveFile({ name: "a.txt", type: "text/plain", data: "x" })).resolves.toBe(outcome);
      print.mockRejectedValueOnce(error);
      await expect(printPage()).resolves.toBe(outcome);
    }
    expect(fileMessage("busy", "Saved.", "Could not save.")).toBe("");
  });

  it("refuses files over the native size cap without calling the bridge", async () => {
    const native = vi.fn();
    setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native } });
    const big = new Blob([new Uint8Array(MAX_APP_FILE_BYTES + 1)], { type: "image/png" });
    await expect(saveFile({ name: "a.png", type: "image/png", data: big })).resolves.toBe("failed");
    expect(native).not.toHaveBeenCalled();
  });

  it("prints through the native sheet and maps its answer", async () => {
    const native = vi.fn(async () => ({ outcome: "opened" }));
    const { print } = setup({ app: true, bridge: { fileSupport: async () => ({ save: false, print: true }), print: native } });
    await expect(printPage()).resolves.toBe("opened");
    native.mockResolvedValueOnce({ outcome: "cancelled" });
    await expect(printPage()).resolves.toBe("cancelled");
    native.mockResolvedValueOnce({ outcome: "busy" });
    await expect(printPage()).resolves.toBe("busy");
    native.mockRejectedValueOnce(new Error("no printer"));
    await expect(printPage()).resolves.toBe("failed");
    expect(print).not.toHaveBeenCalled();
  });

  it("turns a download link into a native save, for this page's own data only", async () => {
    const native = vi.fn(async () => ({ outcome: "saved" }));
    setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native } });
    const reply = (body: string, type: string, extra: Partial<{ ok: boolean; redirected: boolean }> = {}) => ({
      ok: true, redirected: false, ...extra, headers: { get: (n: string) => (n === "content-type" ? type : null) },
      blob: async () => new Blob([body], { type }) });
    const fetch = vi.fn(async (url: string) => url.startsWith("data:")
      ? reply(decodeURIComponent(url.split(",")[1] ?? ""), url.slice(5).split(",")[0])
      : reply("{}", "application/json", { ok: !url.includes("signed-out") }));
    vi.stubGlobal("fetch", fetch);
    const event = (href: string) => ({ preventDefault: vi.fn(), currentTarget: { getAttribute: () => href } });
    const local = event("data:text/plain;charset=utf-8,hi");
    await expect(appSaveClick(local, "a.txt", "text/plain")).resolves.toBe("saved");
    expect(local.preventDefault).toHaveBeenCalledOnce();
    await expect(saveFromUrl({ name: "a.txt", type: "text/plain", url: "https://elsewhere.example/a.txt" })).resolves.toBe("failed");
    expect(native).toHaveBeenCalledOnce();
    await expect(saveFromUrl({ name: "a.json", type: "application/json", url: "/api/account/export?signed-out" })).resolves.toBe("failed");
    expect(fetch).toHaveBeenLastCalledWith("https://keepwise.uk/api/account/export?signed-out", { credentials: "same-origin", redirect: "error" });
    expect(native).toHaveBeenCalledOnce();
    await expect(saveFromUrl({ name: "a.json", type: "application/json", url: "/api/account/export" })).resolves.toBe("saved");
    expect(native).toHaveBeenCalledTimes(2);
  });

  it("never saves a wrong file under a right-looking name (Astra PH01 J01-8)", async () => {
    const native = vi.fn(async () => ({ outcome: "shared" }));
    setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native } });
    const answer = { body: "", type: "", redirected: false };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, redirected: answer.redirected,
      headers: { get: (n: string) => (n === "content-type" ? answer.type : null) }, blob: async () => new Blob([answer.body], { type: answer.type }) })));
    const backup = () => saveFromUrl({ name: "backup.json", type: "application/json", url: "/api/account/export" });
    Object.assign(answer, { body: "<html>Sign in</html>", type: "text/html; charset=utf-8" });
    await expect(backup()).resolves.toBe("failed");
    Object.assign(answer, { body: "{not json", type: "application/json" });
    await expect(backup()).resolves.toBe("failed");
    Object.assign(answer, { body: "{}", type: "application/json", redirected: true });
    await expect(backup()).resolves.toBe("failed");
    Object.assign(answer, { body: "{}", type: "", redirected: false });
    await expect(backup()).resolves.toBe("failed"); // a server reply that says no type
    Object.assign(answer, { body: "{\"a\":1}", type: "application/json; charset=utf-8" });
    await expect(backup()).resolves.toBe("shared");
    expect(native).toHaveBeenCalledOnce();
  });

  it("says so when a save in the app didn't happen, and stays quiet for a cancel (Astra PH01 J01-7)", async () => {
    const native = vi.fn();
    const { status } = setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native } });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, redirected: false, headers: { get: () => "text/plain" },
      blob: async () => new Blob([url], { type: "text/plain" }) })));
    const click = () => appSaveClick({ preventDefault: vi.fn(), currentTarget: { getAttribute: () => "data:text/plain,hi" } }, "a.txt", "text/plain");
    native.mockRejectedValueOnce(new Error("failed"));
    await expect(click()).resolves.toBe("failed");
    expect(status()?.textContent).toBe(SAVE_FAILED_MESSAGE);
    expect(status()?.attrs.get("role")).toBe("status");
    native.mockResolvedValueOnce({ outcome: "cancelled" });
    await expect(click()).resolves.toBe("cancelled");
    expect(status()?.textContent).toBe("");
    native.mockRejectedValueOnce(new Error("busy"));
    await expect(click()).resolves.toBe("busy");
    expect(status()?.textContent).toBe("");
    native.mockRejectedValueOnce(new Error("unavailable"));
    await expect(click()).resolves.toBe("unavailable");
    expect(status()?.textContent).toBe(SAVE_FAILED_MESSAGE);
  });
});

describe("a slow file belongs to the page that asked (Astra Q03 J01-12)", () => {
  it("tells the app which page asked and when, and drops the file if the page changed meanwhile", async () => {
    const native = vi.fn(async () => ({ outcome: "shared" }));
    setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native } });
    const location = (window as unknown as { location: { href: string } }).location;
    let answer!: (value: unknown) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => { answer = resolve; })));
    vi.setSystemTime(1_000);
    const pending = appSaveClick({ preventDefault: vi.fn(), currentTarget: { getAttribute: () => "/api/account/export" } },
      "account.json", "application/json");
    await vi.advanceTimersByTimeAsync(0);
    location.href = "https://keepwise.uk/plan/emergency"; // the family moved on before the export arrived
    answer({ ok: true, redirected: false, headers: { get: () => "application/json" }, blob: async () => new Blob(["{}"], { type: "application/json" }) });
    await expect(pending).resolves.toBe("cancelled");
    expect(native).not.toHaveBeenCalled();
    location.href = "https://keepwise.uk/plan";
    await expect(saveFile({ name: "a.txt", type: "text/plain", data: "x" }, { page: "https://keepwise.uk/plan", ticket: Promise.resolve("t-9") })).resolves.toBe("shared");
    expect(native).toHaveBeenLastCalledWith(expect.objectContaining({ ticket: "t-9" }));
    expect(JSON.stringify(native.mock.lastCall)).not.toContain("since");
  });
});

describe("honest messages", () => {
  it("says done only for a real download, save, share or print sheet", () => {
    expect(["started", "saved", "shared", "opened"].every((o) => fileDone(o as never))).toBe(true);
    expect(["cancelled", "failed", "unavailable"].some((o) => fileDone(o as never))).toBe(false);
    expect(fileMessage("saved", "Saved.", "Could not save.")).toBe("Saved.");
    expect(fileMessage("cancelled", "Saved.", "Could not save.")).toBe("");
    expect(fileMessage("busy", "Saved.", "Could not save.")).toBe("");
    expect(fileDone("busy")).toBe(false);
    expect(fileMessage("unavailable", "Saved.", "Could not save.")).toBe("Could not save.");
  });
});

describe("Save as PDF where the app has print off (Astra Q03 J01-4)", () => {
  const LABEL = "Save as PDF to print";

  it("uses the same print tap to save the page as a PDF, with the page and time of the tap", async () => {
    const savePdf = vi.fn(async () => ({ outcome: "shared" }));
    const print = vi.fn();
    const { attrs } = setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: false, pdf: true, pdfLabel: LABEL }), print, savePdf } });
    await applyFileSupport();
    expect(attrs.get("data-files-pdf")).toBe("1");
    expect(attrs.has("data-files-print")).toBe(false);
    await expect(printLabel("Print this card")).resolves.toBe(LABEL);
    await expect(printPage()).resolves.toBe("shared");
    expect(print).not.toHaveBeenCalled();
    expect(savePdf).toHaveBeenCalledWith({ ticket: "ticket-1" });
    expect(fileDone("shared")).toBe(true);
  });

  it("says so when the PDF wasn't saved, and stays quiet for a cancel or a busy tap", async () => {
    const savePdf = vi.fn();
    const { status } = setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: false, pdf: true, pdfLabel: LABEL }), savePdf } });
    savePdf.mockRejectedValueOnce(new Error("unavailable"));
    await expect(printPage()).resolves.toBe("unavailable");
    expect(status()?.textContent).toBe(SAVE_FAILED_MESSAGE);
    savePdf.mockResolvedValueOnce({ outcome: "cancelled" });
    await expect(printPage()).resolves.toBe("cancelled");
    expect(status()?.textContent).toBe("");
    savePdf.mockRejectedValueOnce(new Error("busy"));
    await expect(printPage()).resolves.toBe("busy");
    savePdf.mockResolvedValueOnce({ outcome: "printed" });
    await expect(printPage()).resolves.toBe("failed");
  });

  it("never offers a PDF without the app's label, or where print works", async () => {
    for (const reply of [{ print: false, pdf: true }, { print: false, pdf: true, pdfLabel: "  " }, { print: false, pdf: "yes", pdfLabel: LABEL },
      { print: true, pdf: true, pdfLabel: LABEL }]) {
      resetFileSupportForTests();
      const savePdf = vi.fn();
      const { attrs } = setup({ app: true, bridge: { fileSupport: async () => ({ save: true, ...reply }), savePdf, print: vi.fn(async () => ({ outcome: "opened" })) } });
      await applyFileSupport();
      expect(attrs.has("data-files-pdf")).toBe(false);
      await expect(printLabel("Print")).resolves.toBe("Print");
      await printPage();
      expect(savePdf).not.toHaveBeenCalled();
    }
  });

  it("keeps a browser's own print and labels", async () => {
    const { print } = setup({ app: false });
    await expect(printLabel("Print it")).resolves.toBe("Print it");
    await expect(printPage()).resolves.toBe("started");
    expect(print).toHaveBeenCalled();
  });
});

describe("one native ticket per tap (roll-46 Q01 J01-12 and J01-13)", () => {
  it("asks for the ticket at the tap, before any slow work, and sends only the ticket", async () => {
    const fileTicket = vi.fn(async () => ({ ticket: "abc" }));
    const native = vi.fn(async () => ({ outcome: "shared" }));
    const print = vi.fn(async () => ({ outcome: "opened" }));
    setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native, print, fileTicket } });
    let answer!: (value: unknown) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => { answer = resolve; })));
    const pending = appSaveClick({ preventDefault: vi.fn(), currentTarget: { getAttribute: () => "/api/account/export" } },
      "account.json", "application/json");
    expect(fileTicket).toHaveBeenCalledWith({ page: "https://keepwise.uk/plan" }); // at the tap, before the export arrives
    answer({ ok: true, redirected: false, headers: { get: () => "application/json" }, blob: async () => new Blob(["{}"], { type: "application/json" }) });
    await expect(pending).resolves.toBe("shared");
    expect(native).toHaveBeenCalledWith(expect.objectContaining({ ticket: "abc" }));
    await expect(printPage()).resolves.toBe("opened");
    expect(print).toHaveBeenCalledWith({ ticket: "abc" });
  });

  it("saves and prints nothing without a ticket (an older app, or the page had already changed)", async () => {
    for (const fileTicket of [undefined, async () => ({}), async () => { throw new Error("unavailable"); }, () => { throw new Error("x"); }]) {
      resetFileSupportForTests();
      const native = vi.fn(async () => ({ outcome: "shared" }));
      const print = vi.fn(async () => ({ outcome: "opened" }));
      setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native, print, fileTicket } });
      await expect(saveFile({ name: "a.txt", type: "text/plain", data: "x" })).resolves.toBe("unavailable");
      await expect(printPage()).resolves.toBe("unavailable");
      expect(native).not.toHaveBeenCalled();
      expect(print).not.toHaveBeenCalled();
    }
  });
});

describe("an account that changed before the hand-over (Astra B34 J03-2)", () => {
  it("never hands the file over when stillValid says no, in a browser or the apps", async () => {
    const { link } = setup({ app: false });
    await expect(saveFile({ name: "a.json", type: "application/json", data: "{}" }, undefined, () => false)).resolves.toBe("failed");
    expect(link.click).not.toHaveBeenCalled();
    resetFileSupportForTests();
    const native = vi.fn(async () => ({ outcome: "shared" }));
    setup({ app: true, bridge: { fileSupport: async () => ({ save: true, print: true }), saveFile: native } });
    await expect(saveFile({ name: "a.json", type: "application/json", data: "{}" }, undefined, () => false)).resolves.toBe("failed");
    expect(native).not.toHaveBeenCalled();
  });
});

describe("a change of page without a full load (roll-46 Q01 J01-15)", () => {
  const go = (href: string) => { (window as unknown as { location: { href: string } }).location.href = href; };

  it("asks the app again for the new page, and not for a jump within the same page", async () => {
    const ask = vi.fn(async () => ({ save: true, print: true }));
    setup({ app: true, bridge: { fileSupport: ask } });
    await fileSupport();
    await fileSupport();
    go("https://keepwise.uk/plan#step-2");
    await fileSupport();
    expect(ask).toHaveBeenCalledOnce();
    go("https://keepwise.uk/library/household");
    await fileSupport();
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("shows no Print control on a page where the app refuses print, and hides it while asking", async () => {
    let answer!: (reply: { save: boolean; print: boolean }) => void;
    const ask = vi.fn()
      .mockResolvedValueOnce({ save: true, print: true })
      .mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
    const native = vi.fn(async () => ({ outcome: "opened" }));
    const { attrs } = setup({ app: true, bridge: { fileSupport: ask, print: native } });
    await applyFileSupport();
    expect(attrs.get("data-files-print")).toBe("1");
    go("https://keepwise.uk/library/household");
    const applying = applyFileSupport();
    expect(attrs.has("data-files-print")).toBe(false); // Hidden until the app answers for this page.
    expect(attrs.has("data-files-save")).toBe(false);
    answer({ save: true, print: false });
    await applying;
    expect(attrs.has("data-files-print")).toBe(false);
    expect(attrs.get("data-files-save")).toBe("1");
    await expect(printPage()).resolves.toBe("unavailable");
    expect(native).not.toHaveBeenCalled();
    await expect(printLabel("Print")).resolves.toBe("Print");
  });

  it("hides the last page's controls even when a print label asked about the new page first", async () => {
    let answer!: (reply: { save: boolean; print: boolean }) => void;
    const ask = vi.fn()
      .mockResolvedValueOnce({ save: true, print: true })
      .mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
    const { attrs } = setup({ app: true, bridge: { fileSupport: ask } });
    await applyFileSupport();
    go("https://keepwise.uk/library/household");
    const label = printLabel("Print");
    const applying = applyFileSupport();
    expect(attrs.has("data-files-print")).toBe(false);
    answer({ save: true, print: false });
    await Promise.all([label, applying]);
    expect(attrs.has("data-files-print")).toBe(false);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("shows the controls after the ?part changes while the app is still answering", async () => {
    let answer!: (reply: { save: boolean; print: boolean }) => void;
    const ask = vi.fn()
      .mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }))
      .mockResolvedValue({ save: true, print: true });
    const { attrs } = setup({ app: true, bridge: { fileSupport: ask } });
    const applying = applyFileSupport();
    go("https://keepwise.uk/plan?agreement=shorts");
    answer({ save: false, print: false });
    await applying;
    expect(attrs.get("data-files-print")).toBe("1");
    expect(attrs.get("data-files-save")).toBe("1");
  });

  it("never applies an answer for a page that is no longer on screen", async () => {
    let late!: (reply: { save: boolean; print: boolean }) => void;
    const ask = vi.fn()
      .mockImplementationOnce(() => new Promise((resolve) => { late = resolve; }))
      .mockResolvedValueOnce({ save: false, print: false });
    const { attrs } = setup({ app: true, bridge: { fileSupport: ask } });
    const first = applyFileSupport();
    go("https://keepwise.uk/library/household");
    await applyFileSupport();
    late({ save: true, print: true }); // The old page's answer arrives last.
    await first;
    expect(attrs.has("data-files-print")).toBe(false);
    expect(attrs.has("data-files-save")).toBe(false);
  });

  it("the layout's FileSupport and every print label ask again on each change of page", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("components/FileSupport.tsx", "utf8")).toMatch(/useEffect\(\(\) => \{ void applyFileSupport\(\); \}, \[pathname\]\);/);
    expect(readFileSync("components/files/PrintLabel.tsx", "utf8")).toMatch(/\}, \[children, pathname\]\);/);
  });
});
