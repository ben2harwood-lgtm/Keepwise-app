/**
 * Inside the iPhone and Android apps only, the site's text follows the phone's text size (Helper three, 28 Dec).
 *
 * The website itself must not change (Ben, 27 Dec), so this never edits a rule. For each rule that sets a text size
 * in px, or a large text size in rem, it adds a twin straight after it that only matches in app mode
 * (html[data-app="1"], set by app/layout.tsx from the app's user agent). The twin has the same specificity
 * (:where adds none) and sits in the same place, so the cascade is the same; on the web it never matches.
 *
 * --kw-type-scale is the phone's text size over the default (1 at the default size, about 3.1 at the largest
 * accessibility size). Only the iPhone app sets it (app/layout.tsx); Android's WebView scales text itself.
 *  - Text up to 24px grows with it.
 *  - Larger text (headings) grows too, but stops at 13% of the screen width, or the body size if that is larger.
 *    The cap never takes a heading below its web size, so from the default size up a heading is never smaller
 *    than on the web; at the sizes below the default (scale under 1) it shrinks with the rest of the text.
 *    So a heading never runs off a phone screen.
 *  - Line heights in px grow with the scale and are never capped: a capped line height under an uncapped font
 *    size would make lines overlap.
 */
const SCALE = "var(--kw-type-scale, 1)";
const ROOT_PX = 17; // app/brand.css: html { font-size: 17px }
const LARGE_PX = 24;
const APP = '[data-app="1"]';
const TEXT_TOKEN = /^--kw-text-/;
const LENGTH = /(-?\d*\.?\d+)(px|rem)\b/g;
const made = new WeakSet();

/** The largest size a value can come to, in px at the web's root size; null when it has no px or rem length. */
function largest(value) {
  let most = null;
  for (const [, n, unit] of value.matchAll(LENGTH)) {
    const px = Number(n) * (unit === "rem" ? ROOT_PX : 1);
    most = most === null ? px : Math.max(most, px);
  }
  return most;
}

/**
 * A text size as it should be in the app, or null when the web value already follows the phone (or can't be read).
 * capped: large sizes stop at 13vw (or the body size), but never below the web size; below scale 1 they shrink with
 * the scale like everything else. Line heights are never capped (see the top of the file).
 */
function appSize(value, capped = true) {
  if (/var\(|calc\(.*%|\b(inherit|initial|unset|revert)\b/.test(value) || /\d(em|%|ch|ex)\b/.test(value)) return null;
  const most = largest(value);
  if (most === null) return null;
  const hasPx = /\dpx\b/.test(value);
  if (!hasPx && most < LARGE_PX) return null; // rem already follows the root, which the app scales.
  const scaled = value.replace(/(-?\d*\.?\d+)px\b/g, (_, n) => `calc(${n}px * ${SCALE})`);
  if (most < LARGE_PX || !capped) return scaled;
  return `min(${scaled}, max(calc(${scaled} / ${SCALE}), 13vw, 1.0625rem))`;
}

/** The font shorthand: its size, and a line height after "/". */
function appFont(value) {
  const match = /(^|\s)(-?\d*\.?\d+(?:px|rem))(?:\/(-?\d*\.?\d+(?:px|rem)?))?(?=\s)/.exec(value);
  if (!match) return null;
  const [whole, lead, size, height] = match;
  const newSize = appSize(size);
  const newHeight = height && /px$/.test(height) ? appSize(height, false) : null;
  if (!newSize && !newHeight) return null;
  const rebuilt = `${lead}${newSize ?? size}${height ? `/${newHeight ?? height}` : ""}`;
  return value.slice(0, match.index) + rebuilt + value.slice(match.index + whole.length);
}

function appValue(prop, value) {
  if (prop === "font") return appFont(value);
  if (prop === "line-height") return appSize(value, false);
  if (prop === "font-size" || TEXT_TOKEN.test(prop)) return appSize(value);
  return null;
}

/** The same selector, matching only in app mode, with the same specificity. */
function appSelector(selector) {
  const start = /^(\s*)(html|:root)(?![\w-])/.exec(selector);
  if (start) return `${start[1]}${start[2]}:where(${APP})${selector.slice(start[0].length)}`;
  return `:where(html${APP}) ${selector.trim()}`;
}

function insideKeyframes(node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === "atrule" && /keyframes$/i.test(parent.name)) return true;
  }
  return false;
}

const plugin = () => ({
  postcssPlugin: "kw-app-text-size",
  OnceExit(root) {
    root.walkRules(rule => {
      if (made.has(rule) || insideKeyframes(rule)) return;
      const decls = [];
      rule.each(node => {
        if (node.type !== "decl") return;
        const value = appValue(node.prop.toLowerCase(), node.value);
        if (value && value !== node.value) decls.push(node.clone({ value }));
      });
      if (!decls.length) return;
      const twin = rule.clone({ nodes: [] });
      twin.selectors = rule.selectors.map(appSelector);
      twin.append(decls);
      made.add(twin);
      rule.after(twin);
    });
  },
});
plugin.postcss = true;

module.exports = plugin;
module.exports.appValue = appValue;
module.exports.appSelector = appSelector;
