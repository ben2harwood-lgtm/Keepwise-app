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
