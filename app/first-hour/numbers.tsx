import React from "react";
import styles from "../../components/free-tools/FreeTools.module.css";

/** A phone number that opens the phone's dialler. The visible text is always the number dialled. */
export function Tel({ n }: { n: string }) {
  return <a className={`${styles.number} ${styles.tel}`} href={`tel:${n.replace(/ /g, "")}`}>{n}</a>;
}

/**
 * One line, word for word, with its call numbers made tappable. 7726 is left as plain text: it only takes texts,
 * and a scam text has to be forwarded from the message itself.
 */
export function Line({ text }: { text: string }) {
  return text.split(/\b(999|101|dial 159|116 123|0300 123 2040)\b/).map((part, i) => {
    if (i % 2 === 0) return part;
    // Only the instruction to dial 159 is a link, not the sentences that explain it.
    return part === "dial 159" ? <React.Fragment key={i}>dial <Tel n="159" /></React.Fragment> : <Tel key={i} n={part} />;
  });
}
