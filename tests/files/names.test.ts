import { describe, expect, it } from "vitest";
import { appFileName } from "../../lib/files/output";
import { projects } from "../../features/creator-studio/project";
import { ANSWERS_FILE_NAME } from "../../components/FirstPhonePlan";

// The native side's rules (brief A8, bridge build dc232787): 1-100 characters; letters, digits, space, dash,
// underscore; exactly one dot; a lower-case allowed extension; the type must match the extension.
const TYPES: Record<string, string> = { txt: "text/plain", ics: "text/calendar", json: "application/json",
  png: "image/png", wav: "audio/wav", pdf: "application/pdf" };
function nativeAccepts(name: string, type: string): boolean {
  const match = /^([A-Za-z0-9 _-]+)\.([a-z]+)$/.exec(name);
  return Boolean(match) && name.length <= 100 && TYPES[match![2]] === type;
}

const day = "2026-12-22";
// Every file name the callers pass, with their real or worst-case dynamic parts.
const CALLERS: Array<[string, string]> = [
  ["household-reminder.ics", "text/calendar"],
  ["keepwise-recheck.ics", "text/calendar"],
  [ANSWERS_FILE_NAME, "application/json"],
  ["household-choices.json", "application/json"],
  ["household-restore-sample-1a2b3c4d.txt", "text/plain"],
  ["household-restore-reference-1a2b3c4d.json", "application/json"],
  ["household-restore-receipt.json", "application/json"],
  ["household-offline-pack.txt", "text/plain"],
  ["household-readiness-pack.json", "application/json"],
  ["fictional-creator-plan.json", "application/json"],
  ...projects.map((project): [string, string] => [`${project.id}-fictional.png`, "image/png"]),
  ["ask-a-trusted-person.txt", "text/plain"],
  [`contact-move-${day}.txt`, "text/plain"],
  [`continuity-pack-${day}.txt`, "text/plain"],
  ["set-up-check-receipt.txt", "text/plain"],
  ["help-handshake-card.txt", "text/plain"],
  [`household-maintenance-${day}.txt`, "text/plain"],
  ["photo-copy.png", "image/png"],
  ["edited-photo.png", "image/png"],
  ["account-purchases.json", "application/json"],
  // lib/media-manifest.ts: guidance-v<version>-<date>-<12 hex>; a dotted version must still pass.
  [`guidance-v3-${day}-0123456789ab.wav`, "audio/wav"],
  [`guidance-v1.2-${day}-0123456789ab.txt`, "text/plain"],
];

describe("file names meet the app's rules", () => {
  it.each(CALLERS)("%s", (name, type) => {
    expect(nativeAccepts(appFileName(name), type)).toBe(true);
  });

  it("leaves already-valid names alone and fixes the rest", () => {
    expect(appFileName("household-choices.json")).toBe("household-choices.json");
    expect(appFileName("backup.2026.JSON")).toBe("backup-2026.json");
    expect(appFileName("a/b:c.txt")).toBe("a-b-c.txt");
    expect(appFileName(`${"x".repeat(120)}.txt`)).toHaveLength(100);
  });
});
