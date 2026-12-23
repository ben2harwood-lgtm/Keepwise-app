import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import HowItWorks from "../../app/how-it-works/page";
import WhatYouGet from "../../app/what-you-get/page";
import { displayItems } from "../../components/marketing/served";
import { claims } from "../../content/claims/register.json";
import { manifest as browser } from "../../features/browser-check/manifest";
import { manifest as mac } from "../../features/dns-check/manifest";
import { serve as middleware } from "../../middleware";
import { checkRegister } from "../../scripts/claims-check.mjs";

// Reuse a valid record so an unrelated approval or source error cannot pass the test.
const approved = claims[0];
const testing = {
  build: "fixture", participants: "adults", task: "simulation", result: "passed",
};

afterEach(() => vi.unstubAllEnvs());

it.each(["r0", "r1"])("keeps both adult checks and the reference API closed in %s", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  for (const key of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) vi.stubEnv(key, "");
  for (const manifest of [browser, mac]) {
    expect(manifest).toMatchObject({ audience: ["adult"], release: "dark" });
  }
  for (const path of ["/library/x/browser-check", "/library/x/dns-check", "/api/set-up-check/reference"]) {
    expect(middleware(new NextRequest(new URL(path, "https://example.invalid"))).status, path).toBe(404);
  }
});

it.each(["r0", "r1"])("suppresses unchecked marketing copy in %s", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  for (const page of [WhatYouGet, HowItWorks]) {
    const html = renderToStaticMarkup(page());
    expect(html).toContain('href="/code-word"');
    expect(html.match(/Device checks|Mac companion|Age tracks and co-play|matched to each child|sessions children want to finish|A family course in short sessions/gi)).toBeNull();
    expect(html.includes("Course: AI, Fakes and What to Trust")).toBe(release === "r1");
    expect(html).not.toContain("planned for February");
    expect(html.match(/href="\/(?:course|library\/(?:academy|x\/))/g)).toBeNull();
  }
});

it("cannot promote a held product by pointing it at an open guide", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  const names = ["Device checks", "Age tracks and co-play sessions", "Course: AI, Fakes and What to Trust"];
  const items = names.map(name => ({ name, status: "now", access: "free", href: "/guides" } as const));
  expect(displayItems(items)).toEqual([]);
});

it("does not pass a claim through the course roadmap label", () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  const item = { name: "Course: AI, Fakes and What to Trust", status: "planned", access: "member",
    when: "Proven in every age group" } as const;
  expect(displayItems([item])).toEqual([]);
});

it.each([
  ["device checks", "Browser set-up check", "testing"],
  ["device checks", "Home network check", "outcome"],
  ["device checks", "Mac companion", "access"],
  ["Academy", "Academy ages 8–10", "testing"],
  ["Academy", "Academy adults", "outcome"],
  ["course", "Family course Together", "testing"],
  ["course", "Family course Alongside", "outcome"],
  ["course", "Family course Hard cases", "outcome"],
  ["course", "Course effectiveness", "outcome"],
  ["course", "Course", "testing"],
  ["course", "Our course improves decisions", "outcome"],
])("holds %s claims for %s despite a recorded approval and simulation", (area, scope, kind) => {
  const claim = { ...approved, scope, kind, testing };
  expect(checkRegister({ claims: [claim] })).toEqual([expect.stringContaining(area)]);
  for (const status of ["pending-ben", "withdrawn"]) {
    const draft = { ...claim, status, approvedBy: undefined, approvedOn: undefined };
    expect(checkRegister({ claims: [draft] })).toEqual([]);
  }
});

it.each(["build", "participants", "task", "result"])("checks the testing record's %s too", field => {
  const claim = { ...approved, kind: "testing", testing: { ...testing, [field]: "Academy adults" } };
  expect(checkRegister({ claims: [claim] })).toEqual([expect.stringContaining("Academy")]);
});

it("leaves unrelated checks and the existing member courses alone", () => {
  const claim = { ...approved, kind: "testing", testing, scope: "First phone checklist", surfaces: ["/library/courses"] };
  expect(checkRegister({ claims: [claim] })).toEqual([]);
});

it("catches a claim in actual offer wording even when the scope omits the product", () => {
  const claim = { ...approved, wording: "AI, Fakes and What to Trust", sources: ["components/marketing/product.ts"] };
  expect(checkRegister({ claims: [claim] })).toEqual([expect.stringContaining("course")]);
});

it.each([
  ["/library/x/browser-check", "device checks"],
  ["/library/x/dns-check", "device checks"],
  ["/api/set-up-check/reference", "device checks"],
  ["/library/academy/11-12", "Academy"],
  ["/library/x/lesson-player", "Academy"],
  ["/course/record", "course"],
])("holds claims on %s even with unrelated wording and scope", (surface, area) => {
  const claim = { ...approved, surfaces: [surface] };
  expect(checkRegister({ claims: [claim] })).toEqual([expect.stringContaining(area)]);
});

it("does not let one audience's evidence clear a combined claim", () => {
  const claim = { ...approved, kind: "testing", testing, scope: "Device checks, Academy and family course" };
  const errors = checkRegister({ claims: [claim] }).join();
  expect(errors).toContain("device checks");
  expect(errors).toContain("Academy");
  expect(errors).toContain("course");
});
