import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../store/shots.cjs", import.meta.url));
const source = readFileSync(script, "utf8");
const { claims } = JSON.parse(readFileSync(new URL("../../content/claims/register.json", import.meta.url)));

test("both contact shots distinguish reading from connecting, with all captions registered", async () => {
  assert.doesNotMatch(source, /without a signal|one tap away|\.checked\s*=|\.textContent\s*=/i);
  const { SHOTS } = (await import("../store/shots.cjs")).default;
  assert.equal(SHOTS.length, 3);
  for (const shot of [SHOTS[0], SHOTS[2]]) {
    assert.equal(shot.caption, "Read UK contact numbers offline");
    assert.equal(shot.sub, "Calls, texts and websites need service.");
  }
  for (const { caption, sub } of SHOTS) {
    for (const wording of [caption, sub]) {
      assert.doesNotMatch(wording, /checker|checking messages|£|buy/i);
      assert.ok(claims.some(c => c.wording === wording && c.status === "pending-ben" &&
        c.sources.includes("mobile/store/shots.cjs")), wording);
    }
  }
});

test("framing requires signed device captures and confirmed reminder and crop checks", async () => {
  assert.throws(() => execFileSync(process.execPath, [script], { stdio: "pipe" }), /signed captures/i);
  const { checkCapture } = (await import("../store/shots.cjs")).default;
  const review = { build: "fixture", scheduled: true, footer: "Delete my account", checkerFree: true };
  for (const bad of [{ build: "" }, { scheduled: false }, { footer: "Account deletion" }, { checkerFree: false }]) {
    assert.throws(() => checkCapture({ ...review, ...bad }));
  }
  assert.doesNotThrow(() => checkCapture(review));
});

test("the frame reserves separate space for copy and a complete, undistorted capture", async () => {
  assert.match(source, /object-fit:\s*contain/);
  const { frameHtml, SHOTS } = (await import("../store/shots.cjs")).default;
  const html = frameHtml(SHOTS[1], "fixture");
  assert.match(html, /display:\s*(grid|flex)/);
  assert.doesNotMatch(html, /position:\s*absolute/);
});

test("rejects overlapping iPad copy and out-of-bounds crops before writing a frame", async () => {
  const { checkLayout } = (await import("../store/shots.cjs")).default;
  const ipad = { w: 2064, h: 2752 };
  const copy = { x: 145, y: 110, width: 1774, height: 480 };
  const frame = { x: 300, y: 680, width: 1464, height: 1952 };
  assert.doesNotThrow(() => checkLayout(ipad, copy, frame));
  for (const bad of [{ y: 560 }, { height: 2150 }, { x: -1 }, { width: 1850 }]) {
    assert.throws(() => checkLayout(ipad, copy, { ...frame, ...bad }), /layout/);
  }
});
