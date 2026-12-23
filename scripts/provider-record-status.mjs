import { readFileSync } from "node:fs";
import { PRIVACY_VERIFICATION, verificationComplete, verificationConsistent } from "../lib/privacy-verification.ts";

// Use the guide as the single source for the explanations. Never print the evidence itself.
const guide = readFileSync(new URL("../docs/launch/PROVIDER_RECORD.md", import.meta.url), "utf8");

export function providerRecordStatus(record) {
  const lines = [`Record ${verificationComplete(record) ? "complete" : "incomplete"} (each part whole or empty)`];
  for (const [scope, name] of [["site", "Free site"], ["accounts", "Sign-in"], ["payments", "Payments"]]) {
    lines.push(`${name}: ${verificationComplete(record, scope) ? "ready" : "not ready"}`);
  }
  for (const [, key, meaning, source] of guide.matchAll(/^\| `([^`]+)` \| ([^|]+) \| ([^|]+) \|$/gm)) {
    const [field, provider] = key.split(".");
    const value = provider ? record.transfers?.[provider] : record[field];
    const blank = value == null || (typeof value === "string" && !value.trim());
    lines.push(`${blank ? "blank" : "present"} ${key} — ${meaning}\n    Evidence — ${source}`);
  }
  return lines.join("\n");
}

if (import.meta.main) {
  console.log(providerRecordStatus(PRIVACY_VERIFICATION));
  if (!verificationConsistent()) process.exitCode = 1;
}
