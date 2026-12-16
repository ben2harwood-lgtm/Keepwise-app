import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";
import { availability } from "../components/marketing/product";
import type { CapabilityManifest } from "../contracts/capability";
import { release as checkerPublication } from "../features/request-check/isolated/publication";
import { isLaunchPath, RENEWAL_PATH } from "../lib/launch";
import { RADAR_ISSUES } from "../lib/notices/radar";
import { verificationComplete } from "../lib/privacy-verification";

// Only exclude known infrastructure, credentials and presentation data. Every new
// environment read needs classification, even without a KEEPWISE_ prefix.
const configuration = new Set([
  "NODE_ENV", "VERCEL", "VERCEL_ENV", "NETLIFY", "CF_PAGES", "AWS_LAMBDA_FUNCTION_NAME",
  "APP_URL", "NEXT_PUBLIC_APP_URL", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPPORT_EMAIL",
  "NEXT_PUBLIC_BRAND_NAME", "NEXT_PUBLIC_BRAND_DESCRIPTOR", "NEXT_PUBLIC_CURRENCY_STAMP",
  "NEXT_PUBLIC_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_NUMBER", "NEXT_PUBLIC_REGISTERED_IN",
  "NEXT_PUBLIC_REGISTERED_OFFICE", "NEXT_PUBLIC_LEGAL_ADDRESS", "NEXT_PUBLIC_SUPPORT_EMAIL",
  "NEXT_PUBLIC_ICO_NUMBER", "NEXT_PUBLIC_VAT_LINE", "NEXT_PUBLIC_HOSTING_PROVIDER",
  "NEXT_PUBLIC_DATA_PROVIDER", "NEXT_PUBLIC_EMAIL_SENDER", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
  "RESEND_API_KEY", "NOTICES_FROM", "NOTICES_REPLY_TO", "NOTICES_OUTBOX",
]);

function sourceFlags() {
  const flags = new Set<string>();
  const files = ts.sys.readDirectory(".", [".ts", ".tsx", ".js", ".jsx", ".mjs"], undefined, [
    "*", "app/**/*", "components/**/*", "lib/**/*", "features/**/*", "contracts/**/*",
    "mobile/www/**/*", "mobile/scripts/configure.mjs",
  ]);
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    if (!/\benv\b|\bfalse\b|args\.includes/.test(text)) continue;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
    const isEnv = (node: ts.Node) => ts.isIdentifier(node) && node.text === "env"
      || ts.isPropertyAccessExpression(node) && node.name.text === "env"
        && ts.isIdentifier(node.expression) && node.expression.text === "process";
    function visit(node: ts.Node) {
      if (ts.isPropertyAccessExpression(node) && isEnv(node.expression)) flags.add(node.name.text);
      if (ts.isElementAccessExpression(node) && isEnv(node.expression)) {
        if (!ts.isStringLiteralLike(node.argumentExpression)) throw new Error(`Classify dynamic env read in ${file}`);
        flags.add(node.argumentExpression.text);
      }
      if (ts.isVariableDeclaration(node) && node.initializer) {
        if (ts.isObjectBindingPattern(node.name) && isEnv(node.initializer)) {
          for (const key of node.name.elements) flags.add((key.propertyName ?? key.name).getText(source));
        }
        let value = node.initializer;
        while (ts.isAsExpression(value) || ts.isParenthesizedExpression(value) || ts.isSatisfiesExpression(value)) {
          value = value.expression;
        }
        if (ts.isIdentifier(node.name) && /^[A-Z][A-Z0-9_]+$/.test(node.name.text)
          && value.kind === ts.SyntaxKind.FalseKeyword) flags.add(node.name.text);
      }
      if (file === "mobile/scripts/configure.mjs" && ts.isCallExpression(node)
        && node.expression.getText(source) === "args.includes" && ts.isStringLiteral(node.arguments[0])) {
        flags.add(node.arguments[0].text);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return [...flags].filter(key => !configuration.has(key));
}

function closedRoutes() {
  const paths = Object.keys(import.meta.glob("../app/**/{page,route}.{ts,tsx,js,jsx}"))
    .map(file => file.slice("../app".length, file.lastIndexOf("/")) || "/");
  // One dynamic checkout page serves two routes with different launch decisions.
  return paths.flatMap(path => path === "/checkout/[tier]" ? ["/checkout/system", RENEWAL_PATH] : [path])
    .filter(path => !isLaunchPath(path.replace(/\[[^\]]+\]/g, "sample")));
}

it("documents each release control, off-list route and dark manifest exactly once", () => {
  const modules = import.meta.glob<{ manifest: CapabilityManifest }>("../features/*/manifest.ts", { eager: true });
  const dark = Object.values(modules).filter(({ manifest }) => manifest.release === "dark")
    .map(({ manifest }) => `release:${manifest.slug}`);
  const planned = Object.entries(availability).filter(([, item]) => item.status === "planned")
    .map(([key]) => `availability.${key}`);
  const expected = [...sourceFlags(), ...closedRoutes(), ...dark, ...planned];
  if (checkerPublication === null) expected.push("publication.release");
  if (!RADAR_ISSUES.length) expected.push("RADAR_ISSUES");
  if (!verificationComplete()) expected.push("PRIVACY_VERIFICATION");

  const registry = readFileSync("docs/launch/FLAG-REGISTRY.md", "utf8");
  const rows = registry.split("\n").map(line => line.trim())
    .filter(line => line.startsWith("|") && !/^\|\s*(Flag\s*\||---)/.test(line));
  const documented = rows.map(row => {
    const cells = row.split("|").slice(1, -1).map(cell => cell.trim());
    expect(cells, row).toHaveLength(7);
    expect(cells.every(Boolean), row).toBe(true);
    expect(cells[0], row).toMatch(/^`[^`]+`$/);
    return cells[0].slice(1, -1);
  });
  expect(documented.sort()).toEqual(expected.sort());
});
