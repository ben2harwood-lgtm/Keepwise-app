import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { createWorker, OEM } from "tesseract.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CheckAnything, MessageResult } from "../../components/check-anything/CheckAnything";
import { readScreenshot, screenshotText, type ScreenshotRead } from "../../features/check-anything/ui/read-screenshot";

vi.mock("../../features/check-anything/ui/read-screenshot", async original => ({
  ...await original<typeof import("../../features/check-anything/ui/read-screenshot")>(),
  readScreenshot: vi.fn(),
}));

// Replay the component's own handlers without serving the closed page or mounting a browser.
const hooks = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useId: () => "test",
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (current: unknown) => hooks.values[hooks.index++] ??= { current },
  useState(initial: unknown) {
    const i = hooks.index++;
    if (!(i in hooks.values)) hooks.values[i] = initial;
    return [hooks.values[i], (next: unknown) => {
      hooks.values[i] = typeof next === "function" ? next(hooks.values[i]) : next;
    }];
  },
}));

function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap(child => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}

function screen() {
  hooks.index = 0;
  const nodes = elements(CheckAnything());
  return {
    file: nodes.find(n => n.props.type === "file")?.props,
    mode: nodes.find(n => n.props.value === "screenshot")!.props,
    editor: nodes.find(n => n.type === "textarea")?.props,
    check: nodes.find(n => n.type === "button" && n.props.children === "Check it")?.props,
    clear: nodes.find(n => n.type === "button" && n.props.children === "Clear")?.props,
    result: nodes.find(n => n.type === MessageResult)?.props,
    copy: nodes.flatMap(n => Children.toArray(n.props.children)).filter(c => typeof c === "string").join(" "),
  };
}

async function choose(read: ScreenshotRead) {
  vi.mocked(readScreenshot).mockResolvedValueOnce(read);
  screen().file.onChange({ currentTarget: { files: [new File([], "fixture.png")] } });
  await Promise.resolve();
  return screen();
}

const message = "See you at six for tea";
const correction = "Hi Mum this is my new number. Can you send me £300?";
beforeEach(() => {
  hooks.values = [];
  screen().mode.onChange();
});

describe("Screenshot review", () => {
  it("discards stray low-confidence marks but preserves short words and codes", () => {
    expect(screenshotText("I]\n", 15)).toBe("");
    expect(screenshotText("£!?", 10)).toBe("");
    expect(screenshotText("Pay\n", 15)).toBe("Pay");
    expect(screenshotText("432100", 15)).toBe("432100");
  });

  it("shows crop and rotate hints, waits for confirmation and checks the corrected words", async () => {
    const review = await choose({ kind: "read", text: message, confidence: 95, qr: null });
    expect(review.result).toBeUndefined();
    expect(review.copy).toMatch(/crop/i);
    expect(review.copy).toMatch(/rotate/i);
    expect(review.editor.value).toBe(message);
    review.editor.onChange({ currentTarget: { value: correction } });
    expect(screen().result).toBeUndefined();
    screen().check.onClick();
    expect(screen().result.text).toBe(correction);
    expect(screen().result.outcome.verdict).toBe("check-first");
    screen().editor.onChange({ currentTarget: { value: message } });
    expect(screen().result).toBeUndefined();
    screen().clear.onClick();
    expect(screen().editor).toBeUndefined();
  });

  it.each([{ kind: "read", text: "", confidence: 0, qr: null }, { kind: "unreadable-image" },
    { kind: "reader-unavailable" }, { kind: "too-large" }, { kind: "unsupported-image" }] as const)(
    "offers manual entry without judging a failed read ($kind)", async read => {
      const review = await choose(read);
      expect(review.result).toBeUndefined();
      if (read.kind === "read" || read.kind === "unreadable-image") expect(review.copy).toMatch(/I could not read this/i);
      expect(review.editor.value).toBe("");
      expect(review.check.disabled).toBe(true);
      review.editor.onChange({ currentTarget: { value: message } });
      expect(screen().check.disabled).toBeFalsy();
      screen().check.onClick();
      expect(screen().result.outcome.verdict).toBe("nothing-matched");
    });

  it("warns before checking partial text and keeps its confidence until corrected", async () => {
    const review = await choose({ kind: "read", text: message, confidence: 30, qr: null });
    expect(review.copy).toMatch(/part of the picture/i);
    expect(review.result).toBeUndefined();
    review.check.onClick();
    expect(screen().result.outcome.verdict).toBe("could-not-check");
    screen().editor.onChange({ currentTarget: { value: "See you at seven for tea" } });
    screen().check.onClick();
    expect(screen().result.outcome.verdict).toBe("nothing-matched");
  });

  it("keeps a decoded QR address available for review even without words", async () => {
    const review = await choose({ kind: "read", text: "", confidence: 0, qr: "https://example.org" });
    expect(review.editor.value).toContain("https://example.org");
    expect(review.result).toBeUndefined();
    review.check.onClick();
    expect(screen().result.outcome.links[0].host).toBe("example.org");
  });
});

// Synthetic chat crops only. Use the same bundled English data as copy-ocr.mjs.
// The Node worker replaces browser image decoding, then its output drives the review UI.
it("shows the local OCR result from ten screenshot fixtures before any verdict", async () => {
  const fixtures = [
    ["parcel.png", "parcel"], ["family.jpg", "new number"], ["code.png", "432100"],
    ["school.jpg", "school trip"], ["refund.png", "refund"], ["bank.png", "payment"],
    ["match.png", "Training"], ["ticket.jpg", "deposit"], ["gift.png", "gift card"], ["empty.png", ""],
  ];
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    langPath: join(process.cwd(), "node_modules/@tesseract.js-data/eng/4.0.0_best_int"),
    cacheMethod: "none",
  });
  try {
    for (const [name, phrase] of fixtures) {
      const { data } = await worker.recognize(readFileSync(join(__dirname, "screenshots", name)));
      const text = screenshotText(data.text, data.confidence);
      if (phrase) expect(text, name).toContain(phrase);
      else expect(text, name).toBe("");
      const review = await choose({ kind: "read", text, confidence: data.confidence, qr: null });
      expect(review.editor.value, name).toBe(text);
      expect(review.result, name).toBeUndefined();
      expect(review.check.disabled, name).toBe(!phrase);
    }
  } finally {
    await worker.terminate();
  }
}, 20_000);
