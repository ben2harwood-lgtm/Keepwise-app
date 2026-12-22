// Server stand-in for tesseract.js (next.config.mjs turbopack.resolveAlias). Screenshot reading only runs in the
// browser, so the server bundle never needs the OCR engine; keeping it out holds the worker inside its size budget.
export function createWorker() { throw new Error("Screenshot reading runs in the browser only."); }
export const OEM = {};
export default { createWorker, OEM };
