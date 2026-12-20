import { readFileSync } from "node:fs";
import { parse } from "postcss";
import { expect, it } from "vitest";

const tokens = parse(readFileSync("app/tokens.css", "utf8"));
const palette = new Map<string, string>();
tokens.walkDecls(/^--kw-/, decl => {
  const rule = decl.parent;
  if (rule?.type === "rule" && rule.selector === ":root" && rule.parent?.type === "root") {
    palette.set(decl.prop, decl.value);
  }
});

function rgb(token: string, under = [255, 255, 255]): number[] {
  const value = palette.get("--kw-" + token);
  if (!value) throw new Error("Missing shared colour " + token);
  if (value.startsWith("#")) return value.slice(1).match(/../g)!.map(n => parseInt(n, 16));
  const [r, g, b, alpha] = value.slice(5, -1).split(",").map(Number);
  return [r, g, b].map((v, i) => v * alpha + under[i] * (1 - alpha));
}

function luminance(channels: number[]) {
  const [r, g, b] = channels.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}

it("keeps Version B text at 4.5:1 on the canvas, cards, controls and emerald bands", () => {
  const mist = rgb("b-mist");
  const night = rgb("b-night-green");
  const check = (text: string, background: number[]) => {
    const a = luminance(rgb(text));
    const b = luminance(background);
    expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05), text).toBeGreaterThanOrEqual(4.5);
  };
  for (const bg of [mist, rgb("b-glass", mist), rgb("b-solid")]) {
    for (const text of ["b-ink", "ink-500", "brass-800"]) check(text, bg);
  }
  for (const bg of [night, rgb("b-night-glass", night), rgb("b-emerald-strong"), rgb("b-emerald-solid")]) {
    for (const text of ["white", "b-muted", "b-brass"]) check(text, bg);
  }
  check("b-ink", rgb("b-brass"));
  check("white", rgb("b-emerald"));
  check("b-ink", rgb("b-glass", rgb("b-emerald-strong-solid")));
  for (const bg of [rgb("b-dock"), rgb("b-emerald-strong-solid")]) {
    for (const text of ["white", "b-muted", "b-brass"]) check(text, bg);
  }
});
