import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => readFileSync(new URL(`../../docs/mobile/${file}`, import.meta.url), "utf8");
const section = read("STORE-HANDOFF.md").split("## 6. ")[1].split("\n## ")[0];
const row = section.split("\n").find(line => line.startsWith("| Checker off |"));
const readme = read("README.md").replace(/\s+/g, " ");

for (const [name, copy] of [["store privacy row", row], ["mobile README", readme]]) {
  test(`${name} distinguishes local share handling from checker delivery when off`, () => {
    assert.doesNotMatch(copy, /no shared text or image intake|drops the share before reading it/i);
    assert.match(copy, /Android reads (?:the )?shared text and (?:the )?stream URI.*?clears the intent before checking the flag/i);
    assert.match(copy, /stops before reading image bytes/i);
    assert.match(copy, /iOS records a request ID and time.*?before checking the flag/i);
    assert.match(copy, /without reading (?:the )?shared text or image/i);
    assert.match(copy, /nothing is sent to the checker/i);
  });
}
