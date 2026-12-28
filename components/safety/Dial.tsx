import React from "react";

/** A stop, comma or bracket straight after a number. */
const AFTER = /^[.,;:)]+/;

/**
 * A phone number that dials, or opens a text, when tapped. The visible text is always the number dialled.
 * `after` is the punctuation that follows it, kept with it so it never starts the next line. The number itself may
 * still break at its spaces when the type is very large.
 */
export function Dial({ n, className, after, href = `tel:${n.replace(/ /g, "")}` }: { n: string; className?: string; after?: string; href?: string }) {
  if (!after) return <a className={className} href={href}>{n}</a>;
  return <span style={{ whiteSpace: "nowrap" }}><a className={className} style={{ whiteSpace: "normal" }} href={href}>{n}</a>{after}</span>;
}

/** For a line split into words and numbers in turn: moves the punctuation after each number out of the words and beside it. */
export function withStops(parts: string[], isNumber: (part: string) => boolean): { part: string; after?: string }[] {
  return parts.map((part, i) => {
    if (i % 2 === 1) return { part, after: isNumber(part) ? parts[i + 1].match(AFTER)?.[0] : undefined };
    return { part: i > 0 && isNumber(parts[i - 1]) ? part.replace(AFTER, "") : part };
  });
}

/**
 * Full phone numbers that dial wherever a page names one. The site turns off the iPhone's own number links
 * (formatDetection in app/layout.tsx), because Safari rewrites the page before React starts and React then draws it
 * all again. So a number is a link only where we make it one. 999, 101, 159 and the numbers for texts stay as words here.
 */
const NUMBERS = /(0300 426 0101|0300 123 2040|028 9065 0222|0345 6000 459|0800 1111|0808 800 5000|0808 808 8000|0808 2000 247|0808 168 9111|0800 027 1234|0808 80 10 800|0808 802 1414|0800 197 9995|\b116 123\b)(?!\d| \d)/;

/** The same words, with each full number made a link that dials. Bold words are read too; anything else, such as a link, is left alone. */
export function Numbers({ children }: { children?: React.ReactNode }): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === "string") {
      const parts = child.split(NUMBERS);
      return parts.length === 1 ? child : <>{parts.map((part, i) => (i % 2 ? <Dial key={i} n={part} /> : part))}</>;
    }
    if (React.isValidElement<{ children?: React.ReactNode }>(child) && (child.type === "strong" || child.type === "em")) {
      return React.cloneElement(child, undefined, <Numbers>{child.props.children}</Numbers>);
    }
    return child;
  });
}
