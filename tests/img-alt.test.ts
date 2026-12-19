import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SCAN_ROOTS = ["components", "app"] as const;

interface MissingAltViolation {
  file: string;
  line: number;
  tag: string;
}

function collectTsxFiles(roots: readonly string[]): string[] {
  const out: string[] = [];

  function walk(dir: string): void {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (entry.endsWith(".tsx")) {
        out.push(full);
      }
    }
  }

  for (const root of roots) {
    walk(join(ROOT, root));
  }

  return out.sort();
}

function collectNextImageAliases(sf: ts.SourceFile): Set<string> {
  const aliases = new Set<string>();

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    if (stmt.moduleSpecifier.text !== "next/image") continue;

    const clause = stmt.importClause;
    if (!clause) continue;

    if (clause.name) {
      aliases.add(clause.name.text);
    }

    if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      for (const spec of clause.namedBindings.elements) {
        if ((spec.propertyName?.text ?? spec.name.text) === "default") {
          aliases.add(spec.name.text);
        }
      }
    }
  }

  return aliases;
}

function unwrapParens(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (ts.isParenthesizedExpression(current)) {
    current = current.expression;
  }
  return current;
}

function hasValidAltAttribute(attributes: ts.JsxAttributes): boolean {
  for (const prop of attributes.properties) {
    if (!ts.isJsxAttribute(prop)) continue;
    const name = ts.isIdentifier(prop.name) ? prop.name.text : prop.name.getText();
    if (name !== "alt") continue;

    // Bare `<img alt />` passes boolean `true` in JSX, not alt text.
    if (!prop.initializer) return false;

    // `alt="description"` or `alt=""` (decorative)
    if (ts.isStringLiteral(prop.initializer)) return true;

    // `alt={...}`
    if (ts.isJsxExpression(prop.initializer)) {
      if (!prop.initializer.expression) return false;
      const expr = unwrapParens(prop.initializer.expression);
      if (
        expr.kind === ts.SyntaxKind.NullKeyword ||
        expr.kind === ts.SyntaxKind.TrueKeyword ||
        expr.kind === ts.SyntaxKind.FalseKeyword ||
        ts.isVoidExpression(expr)
      ) {
        return false;
      }
      if (ts.isIdentifier(expr) && expr.text === "undefined") {
        return false;
      }
      return true;
    }

    return false;
  }

  return false;
}

function findMissingImgAlt(source: string, file: string): MissingAltViolation[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const nextImageAliases = collectNextImageAliases(sf);
  const violations: MissingAltViolation[] = [];

  function visit(node: ts.Node): void {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      if (ts.isIdentifier(node.tagName)) {
        const tag = node.tagName.text;
        if (tag === "img" || tag === "Image" || nextImageAliases.has(tag)) {
          if (!hasValidAltAttribute(node.attributes)) {
            const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
            violations.push({ file, line: line + 1, tag });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return violations;
}

describe("image alt text guardrail", () => {
  it("every img and Image element in components/** and app/** TSX has an alt attribute", () => {
    const files = collectTsxFiles(SCAN_ROOTS);
    expect(files.length).toBeGreaterThan(0);

    const violations: MissingAltViolation[] = [];
    for (const absPath of files) {
      const relPath = relative(ROOT, absPath);
      const source = readFileSync(absPath, "utf8");
      violations.push(...findMissingImgAlt(source, relPath));
    }

    const report = violations
      .map((v) => `${v.file}:${v.line} <${v.tag}> is missing an alt attribute`)
      .join("\n");

    expect(violations, `Images missing alt attribute:\n${report}`).toEqual([]);
  });

  it("accepts descriptive alt text, decorative alt=\"\", and dynamic alt expressions", () => {
    const sample = `
      import Image from "next/image";
      export function Valid({ label, name }: { label: string; name: string }) {
        const fakeTag = "<img src='/not-jsx.png' />";
        // <Image src="/commented.png" />
        return (
          <div>
            <img src="/a.png" alt="Family checklist preview" />
            <img src="/divider.png" alt="" />
            <img src="/expr-empty.png" alt={""} />
            <img src="/dynamic.png" alt={label} />
            <Image
              src="/hero.png"
              width={640}
              height={360}
              alt={\`Guide cover for \${name}\`}
            />
            <ImageCard src="/card.png" />
            <span>{fakeTag}</span>
          </div>
        );
      }
    `;

    expect(findMissingImgAlt(sample, "sample-valid.tsx")).toEqual([]);
  });

  it("flags img, Image, and aliased next/image elements missing a valid alt attribute", () => {
    const sample = `
      import NextImg from "next/image";
      export function Invalid(props: Record<string, unknown>) {
        return (
          <div>
            <img src="/missing.png" />
            <Image src="/missing-next.png" width={100} height={100} />
            <NextImg src="/missing-alias.png" width={100} height={100} />
            <img src="/bool.png" alt />
            <img src="/undef.png" alt={undefined} />
            <img src="/null.png" alt={null} />
            <img src="/false.png" alt={false} />
            <img src="/spread.png" {...props} />
          </div>
        );
      }
    `;

    expect(findMissingImgAlt(sample, "sample-invalid.tsx")).toEqual([
      { file: "sample-invalid.tsx", line: 6, tag: "img" },
      { file: "sample-invalid.tsx", line: 7, tag: "Image" },
      { file: "sample-invalid.tsx", line: 8, tag: "NextImg" },
      { file: "sample-invalid.tsx", line: 9, tag: "img" },
      { file: "sample-invalid.tsx", line: 10, tag: "img" },
      { file: "sample-invalid.tsx", line: 11, tag: "img" },
      { file: "sample-invalid.tsx", line: 12, tag: "img" },
      { file: "sample-invalid.tsx", line: 13, tag: "img" },
    ]);
  });
});
