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

it("uses shared Version B tokens throughout the store app", () => {
  for (const file of ["app/tokens.css", "app/store-app.css", "app/app/learn/learn.css", "components/course/SessionPlayer.module.css"]) {
    expect(readFileSync(file, "utf8").match(/--kw-b-[\w-]+/), file).toBeNull();
  }
});

it("keeps Version B text at 4.5:1 on the canvas, cards, controls and emerald bands", () => {
  const mist = rgb("mist-100");
  const night = rgb("forest-900");
  const glow = rgb("forest-glow");
  const check = (text: string, background: number[]) => {
    const a = luminance(rgb(text));
    const b = luminance(background);
    expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05), text).toBeGreaterThanOrEqual(4.5);
  };
  for (const bg of [mist, rgb("glass-bg", mist), rgb("white"), rgb("sand-100"), rgb("deep-pill-bg", night), rgb("sage-100")]) {
    for (const text of ["forest-800", "ink-500", "brass-800"]) check(text, bg);
  }
  for (const bg of [
    night, glow, rgb("deep-glass-bg", glow), rgb("deep-glass-bg-strong"), rgb("forest-850"),
    rgb("header-bg"), rgb("deep-chip-bg", rgb("deep-glass-bg", glow)),
  ]) {
    for (const text of ["white", "deep-text-muted", "brass-400"]) check(text, bg);
  }
  check("forest-800", rgb("brass-400"));
  check("white", rgb("deep-glass-bg"));
  check("white", rgb("forest-800"));
  check("forest-800", rgb("glass-bg", night));
});
