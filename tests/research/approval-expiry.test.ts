import { afterEach, expect, it, vi } from "vitest";

const STUDY = "vanluydt-2026-full-vs-partial-phone-bans";

// Approve one study until the end of 31 March 2027, then check the gate drops it the next day in the SAME loaded
// module, as a Worker that keeps serving past midnight would (Astra R01, J01-13).
vi.mock("../../lib/trust/claims-slim.generated.json", async (importOriginal) => {
  const real: any = await importOriginal();
  const { sources } = await import("../../content/research/library/wellbeing.json");
  const s = (sources as any[]).find((x) => x.id === STUDY);
  const entry = {
    id: "CLM-TEST", wording: s.headline, status: "approved", approvedBy: "Ben", approvedOn: "2027-01-01", endsOn: "2027-03-31",
    complete: true, surfaces: ["/research"],
    lines: [...s.claims.flatMap((c: any) => ("certaintyWhy" in c ? [c.statement, c.certaintyWhy] : [c.statement])), ...s.caveats],
  };
  const claims = [...(real.claims ?? real.default?.claims ?? []), entry];
  return { ...real, claims, default: { ...(real.default ?? real), claims } };
});

afterEach(() => { vi.useRealTimers(); });

it("stops showing a study the day after its approval ends, without reloading", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-03-31T23:59:00Z"));
  const lib = await import("../../lib/research/library");
  const study = () => lib.getLibrarySourcesForChecks().find((s) => s.id === STUDY)!;
  expect(lib.isApprovedStudy(study())).toBe(true);
  expect(lib.getLibrarySources().some((s) => s.id === STUDY)).toBe(true);

  vi.setSystemTime(new Date("2027-04-01T00:01:00Z"));
  expect(lib.isApprovedStudy(study())).toBe(false);
  expect(lib.getLibrarySources().some((s) => s.id === STUDY)).toBe(false);
});
