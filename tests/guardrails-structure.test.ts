import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

/**
 * Architecture guardrail invariants (spec §2). These are static-analysis checks
 * that keep passing as the codebase grows, and fail loudly if a future change
 * breaks a hard constraint. The HTTP-level gating tests (302 on /library when
 * logged-out, 200 on /emergency) become meaningful once auth lands in M2; at M1
 * there is no gate to bypass, so the equivalent guarantees are enforced here
 * structurally.
 */

const ROOT = process.cwd();

function allFiles(dir: string, out: string[] = []): string[] {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return out;
  for (const entry of readdirSync(abs)) {
    const rel = join(dir, entry);
    if (statSync(join(ROOT, rel)).isDirectory()) allFiles(rel, out);
    else out.push(rel);
  }
  return out;
}

/** Inspect executable syntax, so a type-only status contract is not a write. */
function hasDeliveredStatusWrite(source: string, fileName = "fixture.ts"): boolean {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true,
    fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const unwrap = (node: ts.Expression): ts.Expression => {
    while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ||
      ts.isTypeAssertionExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node)) node = node.expression;
    return node;
  };
  const literalIs = (node: ts.Expression, text: string): boolean => {
    const value = unwrap(node);
    return (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) && value.text === text;
  };
  const statusName = (name: ts.PropertyName | ts.BindingName): boolean =>
    (ts.isIdentifier(name) || ts.isStringLiteral(name)) ? name.text === "status" :
      ts.isComputedPropertyName(name) && literalIs(name.expression, "status");
  const statusTarget = (target: ts.Expression): boolean => {
    const value = unwrap(target);
    return ts.isIdentifier(value) ? value.text === "status" :
      ts.isPropertyAccessExpression(value) ? value.name.text === "status" :
        ts.isElementAccessExpression(value) && literalIs(value.argumentExpression, "status");
  };
  let found = false;
  const visit = (node: ts.Node): void => {
    if ((ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node) || ts.isVariableDeclaration(node) ||
        ts.isParameter(node) || ts.isBindingElement(node)) &&
        node.initializer && statusName(node.name) && literalIs(node.initializer, "delivered")) found = true;
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === "status" && node.initializer) {
      const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      if (value && literalIs(value, "delivered")) found = true;
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        node.operatorToken.kind <= ts.SyntaxKind.LastAssignment && statusTarget(node.left) &&
        literalIs(node.right, "delivered")) found = true;
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe("emergency signpost is ungated and non-monetised (§7.7)", () => {
  const path = join(ROOT, "app/emergency/page.tsx");
  const src = readFileSync(path, "utf8");

  it("exists as a public route", () => {
    expect(existsSync(path)).toBe(true);
  });
  it("has no purchase/quiz upsell CTA", () => {
    expect(src).not.toMatch(/href=["']\/pricing/);
    expect(src).not.toMatch(/href=["']\/quiz/);
    expect(src).not.toMatch(/href=["']\/checkout/);
    expect(src).not.toMatch(/Start the Readiness Check|button-primary/);
  });
  it("does not use the marketing header (which carries the Start-check CTA)", () => {
    // Precise: it must not IMPORT or RENDER SiteHeader (a prose comment may
    // legitimately name it).
    expect(src).not.toMatch(/from\s+["']@\/components\/SiteHeader["']/);
    expect(src).not.toMatch(/<SiteHeader\b/);
  });
  it("links to the official authorities (routing-only)", () => {
    expect(src).toMatch(/ceop\.police\.uk/);
    expect(src).toMatch(/childline\.org\.uk/);
    expect(src).toMatch(/nspcc\.org\.uk/);
  });
  it("does not preserve suspected under-18 image material", () => {
    expect(src).toMatch(/Do not save,\s*screenshot,\s*copy,\s*download,\s*forward/);
    expect(src).not.toMatch(/don(?:'|&apos;)t delete anything/i);
    expect(src).not.toMatch(/it(?:'|&apos;)s evidence/i);
    expect(src).not.toMatch(/preserve evidence/i);
  });
  it("does not send anyone to the closed Papyrus HOPELINE247 (administration 7 Sep 2026)", () => {
    // Re-checked 2026-11-20: papyrus-uk.org and /help-me/hopeline-24-7/ now 301 to the
    // administrators' page, which says joint administrators were appointed on
    // 7 September 2026, Papyrus has closed and HopeLine24/7 is no longer operating.
    // A dead crisis line on the free signpost is a child-safety fault. The remaining
    // distress routes must stay. Verify crisis numbers against the live page, never
    // search snippets.
    expect(src).not.toMatch(/papyrus|hopeline|0300 102 2470|88247/i);
    expect(src).toMatch(/116 123/);
    expect(src).toMatch(/text SHOUT to 85258/);
    expect(src).toMatch(/0800 1111/);
    expect(src).toMatch(/999/);
    expect(src).not.toMatch(/0800 068 4141/);
  });
});

describe("no dead Papyrus HOPELINE247 route anywhere in shipped code", () => {
  it("no .ts/.tsx under app/, components/, lib/, content/ carries the closed line", () => {
    const files = ["app", "components", "lib", "content"]
      .flatMap((d) => allFiles(d))
      .filter((f) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    const hits = files.filter((f) =>
      /hopeline|0300 102 2470|88247/i.test(readFileSync(join(ROOT, f), "utf8")),
    );
    expect(hits).toEqual([]);
  });
});

describe("no user-to-user features anywhere (§2)", () => {
  const forbiddenRouteSegments = [
    "forum",
    "chat",
    "messages",
    "comments",
    "community",
    "profile",
  ];
  it("no app route directory implements a U2U feature", () => {
    const dirs: string[] = [];
    function walk(dir: string) {
      const abs = join(ROOT, dir);
      if (!existsSync(abs)) return;
      for (const entry of readdirSync(abs)) {
        const rel = join(dir, entry);
        if (statSync(join(ROOT, rel)).isDirectory()) {
          dirs.push(entry.toLowerCase());
          walk(rel);
        }
      }
    }
    walk("app");
    for (const seg of forbiddenRouteSegments) {
      expect(dirs).not.toContain(seg);
    }
  });
  it("no child-account or child-facing route exists", () => {
    const dirs: string[] = [];
    function walk(dir: string) {
      const abs = join(ROOT, dir);
      if (!existsSync(abs)) return;
      for (const entry of readdirSync(abs)) {
        const rel = join(dir, entry);
        if (statSync(join(ROOT, rel)).isDirectory()) {
          dirs.push(entry.toLowerCase());
          walk(rel);
        }
      }
    }
    walk("app");
    expect(dirs).not.toContain("child");
    expect(dirs).not.toContain("kids");
  });
});

describe("emergency signpost is linked in the global footer (§7.7)", () => {
  it("SiteFooter links to /emergency", () => {
    const src = readFileSync(join(ROOT, "components/SiteFooter.tsx"), "utf8");
    expect(src).toMatch(/href=["']\/emergency["']|href="\/emergency"/);
  });
});

describe("plan-safety: no plan is marked delivered outside an admin path (§7.5)", () => {
  it.each([
    "const plan = { status: 'delivered' };",
    "plan.status = 'delivered';",
    "plan['status'] = ('delivered' as const);",
    "const plan = { ['status']: `delivered` };",
    "let status = 'delivered';",
    "function f(status = 'delivered') {}",
    "const { status = 'delivered' } = input;",
  ])("detects a runtime delivered-status write: %s", (source) => {
    expect(hasDeliveredStatusWrite(source)).toBe(true);
  });
  it.each(['const page = <Plan status="delivered" />;', "const page = <Plan status={'delivered'} />;"])(
    "detects a delivered status passed at runtime through JSX: %s", (source) => {
      expect(hasDeliveredStatusWrite(source, "fixture.tsx")).toBe(true);
    },
  );
  it.each([
    "interface Plan { status: 'delivered' }",
    "type Plan = { status: 'delivered' };",
    "let status: 'delivered';",
    "const example = \"status: 'delivered'\";",
    "// plan.status = 'delivered'\nconst plan = { status: 'draft' };",
    "if (plan.status === 'delivered') render(plan);",
  ])("does not mistake types, prose or comparisons for a write: %s", (source) => {
    expect(hasDeliveredStatusWrite(source)).toBe(false);
  });
  it("no non-admin source writes plans.status = 'delivered'", () => {
    const offenders = allFiles("app")
      .concat(allFiles("lib"))
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => !f.includes(join("admin", "")) && !f.includes("/admin/"))
      .filter((f) => {
        const src = readFileSync(join(ROOT, f), "utf8");
        return hasDeliveredStatusWrite(src, f);
      });
    expect(offenders).toEqual([]);
  });
});

describe("family-agreement builder stores nothing about the child (§7.10)", () => {
  const src = readFileSync(
    join(ROOT, "components/FamilyAgreementBuilder.tsx"),
    "utf8",
  );
  it("makes no network call and uses no client storage", () => {
    // Match actual API usage, not mentions in comments.
    expect(src).not.toMatch(/\bfetch\s*\(/);
    expect(src).not.toMatch(/(?:window\.)?localStorage\./);
    expect(src).not.toMatch(/(?:window\.)?sessionStorage\./);
    expect(src).not.toMatch(/\.setItem\s*\(/);
  });
  it("includes the under-18 image carve-out and avoids evidence-preservation wording", () => {
    expect(src).toMatch(/do not save, screenshot, copy, download, forward/);
    expect(src).not.toMatch(/do not delete anything/i);
    expect(src).not.toMatch(/preserve evidence/i);
  });
  it("the page gates behind requireLibraryAccess", () => {
    const page = readFileSync(
      join(ROOT, "app/library/family-agreement/page.tsx"),
      "utf8",
    );
    expect(page).toMatch(/requireLibraryAccess\(\)/);
  });
});

describe("scenario trainer remains static draft content until review", () => {
  const scenarioPath = join(ROOT, "lib/ai-safety-scenarios.ts");
  const src = readFileSync(scenarioPath, "utf8");

  it("exists only as unapproved static data", () => {
    expect(existsSync(scenarioPath)).toBe(true);
    expect(src).toMatch(/draft_needs_safeguarding_review/);
    expect(src).not.toMatch(/reviewStatus:\s*["']approved["']/);
  });
  it("does not include input, upload, scoring, storage, or inference hooks", () => {
    expect(src).not.toMatch(/\bfetch\s*\(/);
    expect(src).not.toMatch(/(?:window\.)?localStorage\./);
    expect(src).not.toMatch(/(?:window\.)?sessionStorage\./);
    expect(src).not.toMatch(/\bfreeText\s*:|\btextarea\s*:|\bfileInput\s*:|\buploadUrl\s*:/i);
    expect(src).not.toMatch(/\bscore\s*:|\briskBand\s*:|\bdiagnosis\s*:|\bprofile\s*:/i);
  });
  it("has the image carve-out and route-out pattern", () => {
    expect(src).toMatch(/do not save, screenshot, copy, download, forward/);
    expect(src).toMatch(/routeOut:\s*true/);
  });
  it("is not exposed as a library route or hub card yet", () => {
    expect(existsSync(join(ROOT, "app/library/scenario-trainer/page.tsx"))).toBe(false);
    const hub = readFileSync(join(ROOT, "app/library/page.tsx"), "utf8");
    expect(hub).not.toMatch(/scenario-trainer|Scenario Trainer/i);
  });
});

describe("readiness self-check remains navigation-only draft content until review", () => {
  const selfCheckPath = join(ROOT, "lib/ai-safety-self-check.ts");
  const src = readFileSync(selfCheckPath, "utf8");

  it("exists only as unapproved static data", () => {
    expect(existsSync(selfCheckPath)).toBe(true);
    expect(src).toMatch(/draft_needs_wording_and_safeguarding_review/);
    expect(src).not.toMatch(/reviewStatus:\s*["']approved["']/);
  });
  it("does not include scoring, profiling, storage, upload, or inference hooks", () => {
    expect(src).not.toMatch(/\bfetch\s*\(/);
    expect(src).not.toMatch(/(?:window\.)?localStorage\./);
    expect(src).not.toMatch(/(?:window\.)?sessionStorage\./);
    expect(src).not.toMatch(/\bpoints\s*:|\bweight\s*:|\bscore\s*:|\briskBand\s*:/i);
    expect(src).not.toMatch(/\bchildProfile\s*:|\bdiagnosis\s*:|\bverdict\s*:/i);
    expect(src).not.toMatch(/\bfreeText\s*:|\btextarea\s*:|\bfileInput\s*:|\buploadUrl\s*:/i);
  });
  it("has route-out options and the image carve-out", () => {
    expect(src).toMatch(/liveRouteId/);
    expect(src).toMatch(/Do not save, screenshot, copy, download, forward/);
  });
  it("is not exposed as a library route or hub card yet", () => {
    expect(existsSync(join(ROOT, "app/library/self-check/page.tsx"))).toBe(false);
    expect(existsSync(join(ROOT, "app/library/readiness-self-check/page.tsx"))).toBe(false);
    const hub = readFileSync(join(ROOT, "app/library/page.tsx"), "utf8");
    expect(hub).not.toMatch(/self-check|Readiness Self-Check/i);
  });
});

describe("stay-current update stream remains internal and review-gated", () => {
  const updateStreamPath = join(ROOT, "lib/ai-safety-update-stream.ts");
  const src = readFileSync(updateStreamPath, "utf8");

  it("exists as an internal workflow, not a public feed", () => {
    expect(existsSync(updateStreamPath)).toBe(true);
    expect(src).toMatch(/draft_internal_workflow_not_public/);
    expect(src).toMatch(/Candidate updates remain internal/);
  });
  it("does not include sending, storage, or network hooks", () => {
    expect(src).not.toMatch(/\bfetch\s*\(/);
    expect(src).not.toMatch(/\bsendEmail\b|\bResend\b|\bmail\b|\bnewsletter\b/i);
    expect(src).not.toMatch(/(?:window\.)?localStorage\./);
    expect(src).not.toMatch(/(?:window\.)?sessionStorage\./);
  });
  it("keeps the seed backlog as candidate-only", () => {
    const backlog = src.slice(src.indexOf("export const updateBacklog"));
    expect(backlog).toMatch(/status:\s*["']candidate["']/);
    expect(backlog).not.toMatch(/status:\s*["'](?:approved|published|corrected)["']/);
  });
  it("is not exposed as a library route or hub card yet", () => {
    expect(existsSync(join(ROOT, "app/library/stay-current-updates/page.tsx"))).toBe(false);
    expect(existsSync(join(ROOT, "app/admin/update-stream/page.tsx"))).toBe(false);
    const hub = readFileSync(join(ROOT, "app/library/page.tsx"), "utf8");
    expect(hub).not.toMatch(/update-stream|stay-current-updates/i);
  });
});

describe("routing card remains draft-only until route review", () => {
  const routingPath = join(ROOT, "lib/ai-safety-routing-card.ts");
  const src = readFileSync(routingPath, "utf8");

  it("exists as draft route data, not a print-ready card", () => {
    expect(existsSync(routingPath)).toBe(true);
    expect(src).toMatch(/draft_needs_route_recheck_and_human_review/);
    expect(src).not.toMatch(/printReady:\s*true/);
  });
  it("includes image-risk carve-out and avoids evidence-preservation wording", () => {
    expect(src).toMatch(/do not save, screenshot, copy, download, forward/);
    expect(src).not.toMatch(/preserve evidence/i);
    expect(src).not.toMatch(/screenshot it/i);
  });
  it("does not include incident input, upload, storage, or inference hooks", () => {
    expect(src).not.toMatch(/\bfetch\s*\(/);
    expect(src).not.toMatch(/(?:window\.)?localStorage\./);
    expect(src).not.toMatch(/(?:window\.)?sessionStorage\./);
    expect(src).not.toMatch(/\bfreeText\s*:|\btextarea\s*:|\bfileInput\s*:|\buploadUrl\s*:/i);
    expect(src).not.toMatch(/\bverdict\s*:|\bclassifier\s*:|\btriageEngine\s*:/i);
  });
  it("is not exposed as a printable route or hub card yet", () => {
    expect(existsSync(join(ROOT, "app/library/routing-card/page.tsx"))).toBe(false);
    expect(existsSync(join(ROOT, "app/library/incident-routing-card/page.tsx"))).toBe(false);
    const hub = readFileSync(join(ROOT, "app/library/page.tsx"), "utf8");
    expect(hub).not.toMatch(/routing-card|Incident Routing Card|routing card/i);
  });
});

describe("checkout is not self-serve for the Concierge (§7.3)", () => {
  it("no STRIPE_PRICE_CONCIERGE env is referenced", () => {
    const offenders = allFiles("app")
      .concat(allFiles("lib"))
      .filter((f) => /\.(ts|tsx|mjs)$/.test(f))
      .filter((f) =>
        /STRIPE_PRICE_CONCIERGE/.test(readFileSync(join(ROOT, f), "utf8")),
      );
    expect(offenders).toEqual([]);
  });
  it("no Concierge checkout route or link exists", () => {
    expect(existsSync(join(ROOT, "app/checkout/concierge/page.tsx"))).toBe(false);
    const offenders = allFiles("app")
      .concat(allFiles("components"))
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => /checkout\/concierge/.test(readFileSync(join(ROOT, f), "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("commercial CTAs are wired to action routes", () => {
  it("pricing links to checkout via the one buy box, and does not sell a second tier", () => {
    // KW-A1: one membership. The buy link lives in lib/offer.ts and is rendered by BuyBox on the pricing page.
    const src = readFileSync(join(ROOT, "app/pricing/page.tsx"), "utf8");
    expect(src).toMatch(/<BuyBox\b/);
    expect(readFileSync(join(ROOT, "lib/offer.ts"), "utf8")).toMatch(/buyHref:\s*["']\/checkout\/system["']/);
    expect(src).not.toMatch(/checkout\/stay-current/);
  });

  it("pricing carries no retired-offer copy (Concierge, founding, human-review claims)", () => {
    // Concierge retired 2026-07-04 (per-customer labour); the automated offer
    // makes every "a person checks/reviews your plan" claim false. None of it
    // may reappear on the pricing page.
    const src = readFileSync(join(ROOT, "app/pricing/page.tsx"), "utf8");
    expect(src).not.toMatch(/href=["']\/concierge["']/);
    expect(src).not.toMatch(/Concierge/i);
    expect(src).not.toMatch(/founding/i);
    expect(src).not.toMatch(/human-review/i);
    expect(src).not.toMatch(/real person/i);
    expect(src).not.toMatch(/reviewed for you/i);
    expect(src).not.toMatch(/chatbot/i);
  });

  it("the safety-check recommendation lands on the matching next action", () => {
    // Concierge retired 2026-07-04: every non-emergency household routes to the
    // Household System checkout. No recommendation may point at /concierge, and
    // the copy may not carry the retired review/Concierge claims.
    const src = readFileSync(
      join(ROOT, "components/StartSafetyCheck.tsx"),
      "utf8",
    );
    expect(src).toMatch(/primaryHref:\s*["']\/checkout\/system["']/);
    expect(src).not.toMatch(/primaryHref:\s*["']\/concierge["']/);
    expect(src).not.toMatch(/Concierge/i);
    expect(src).not.toMatch(/reviewed plan/i);
    expect(src).toMatch(/primaryHref:\s*["']\/emergency["']/);
  });

  it("checkout handoff routes know which Stripe Payment Link env vars unlock them", () => {
    const src = readFileSync(join(ROOT, "lib/checkout.ts"), "utf8");
    expect(src).toMatch(/STRIPE_PAYMENT_LINK_SYSTEM/);
    expect(src).toMatch(/STRIPE_PAYMENT_LINK_STAY_CURRENT/);
    // Founding-cohort pricing is retired — the env var must not reappear.
    expect(src).not.toMatch(/STRIPE_PAYMENT_LINK_SYSTEM_FOUNDING/);
  });
});
