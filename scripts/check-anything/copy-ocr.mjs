#!/usr/bin/env node
/**
 * Copies the on-device text reader (Tesseract.js, Apache-2.0) into public/ocr so the screenshot check loads it
 * from KeepWise's own address and never from a third party. public/ocr is generated, not committed.
 * Runs before dev and build (package.json).
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const out = "public/ocr";
mkdirSync(out, { recursive: true });
const tesseract = dirname(require.resolve("tesseract.js/package.json"));
const core = dirname(require.resolve("tesseract.js-core/package.json"));
const eng = dirname(require.resolve("@tesseract.js-data/eng/package.json"));
const files = [
  [join(tesseract, "dist/worker.min.js"), "worker.min.js"],
  [join(core, "tesseract-core-simd-lstm.wasm.js"), "tesseract-core-simd-lstm.wasm.js"],
  [join(core, "tesseract-core-lstm.wasm.js"), "tesseract-core-lstm.wasm.js"],
  [join(core, "tesseract-core-relaxedsimd-lstm.wasm.js"), "tesseract-core-relaxedsimd-lstm.wasm.js"],
  [join(eng, "4.0.0_best_int/eng.traineddata.gz"), "eng.traineddata.gz"],
  [join(tesseract, "LICENSE.md"), "LICENSE-tesseract.js.md"],
];
for (const [from, to] of files) copyFileSync(from, join(out, to));
