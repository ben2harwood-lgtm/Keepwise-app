import React from "react";
import styles from "../../components/free-tools/FreeTools.module.css";

/** A phone number that opens the phone's dialler. The visible text is always the number dialled. */
export function Tel({ n }: { n: string }) {
  return <a className={`${styles.number} ${styles.tel}`} href={`tel:${n.replace(/ /g, "")}`}>{n}</a>;
}

/**
 * One line, word for word, with its call numbers made tappable. 7726 is left as plain text: it only takes texts,
 * and a scam text has to be forwarded from the message itself. 159 is plain text too: this phone may be the one the
 * scammer can control, or still be connected to them, and a tap would skip the warning to use another (Astra A12 J02-7).
 */
export function Line({ text }: { text: string }) {
  return text.split(/\b(999|101|116 123|0300 123 2040|028 9065 0222|0808 2000 247|0808 168 9111|0800 1111|0800 027 1234|0808 80 10 800|0808 802 1414)\b/).map((part, i) => {
    if (i % 2 === 0) return part;
    return <Tel key={i} n={part} />;
  });
}
