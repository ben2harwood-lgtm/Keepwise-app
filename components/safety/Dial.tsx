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
 * Any UK number written in groups is found: ten or eleven digits, or Childline's 0800 1111, or 116 123.
 */
const NUMBERS = /(\b116 123\b|\b0\d{2,4}(?: \d{2,6}){1,3}\b)(?!\d| \d)/;

/**
 * The ranges Ofcom keeps for drama (London, Manchester and the other big cities, 01632, mobiles 07700 900, freephone
 * 08081 570, premium 0909 8790 and 03069 990). The course's example scam calls use them, and nobody should dial them,
 * so they stay words.
 */
const DRAMA = /^(?:02079460|01[1-6][1-8]4960|02896496|02920180|01632960|07700900|08081570|09098790|03069990)/;

/** A full UK phone number someone may dial: not a made-up one, and not other digits in groups such as a price. */
export function isPhoneNumber(text: string): boolean {
  const digits = text.replace(/ /g, "");
  if (!/^(?:116123|0\d+)$/.test(digits) || DRAMA.test(digits)) return false;
  return digits === "116123" || digits === "08001111" || digits.length === 10 || digits.length === 11;
}

/** For pages built as HTML text (the course on paper): the same links as Numbers, in text already escaped. */
export function dialHtml(html: string): string {
  return html.split(NUMBERS).map((part, i) => i % 2 && isPhoneNumber(part) ? `<a href="tel:${part.replace(/ /g, "")}">${part}</a>` : part).join("");
}

/** The same words, with each full number made a link that dials. Bold words are read too; anything else, such as a link, is left alone. */
export function Numbers({ children }: { children?: React.ReactNode }): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === "string") {
      const parts = child.split(NUMBERS);
      if (parts.length === 1) return child;
      // A group of digits that isn't a phone number goes back into the words it came from.
      const out: React.ReactNode[] = [];
      let words = "";
      parts.forEach((part, i) => {
        if (i % 2 === 0 || !isPhoneNumber(part)) { words += part; return; }
        if (words) out.push(words);
        out.push(<Dial key={i} n={part} />);
        words = "";
      });
      if (words) out.push(words);
      return out.length === 1 && typeof out[0] === "string" ? child : <>{out}</>;
    }
    if (React.isValidElement<{ children?: React.ReactNode }>(child) && (child.type === "strong" || child.type === "em")) {
      return React.cloneElement(child, undefined, <Numbers>{child.props.children}</Numbers>);
    }
    return child;
  });
}
