import React from "react";
import { Dial, withStops } from "../../components/safety/Dial";
import styles from "../../components/free-tools/FreeTools.module.css";

/** A phone number that opens the phone's dialler. The visible text is always the number dialled. */
export function Tel({ n, after }: { n: string; after?: string }) {
  return <Dial n={n} className={`${styles.number} ${styles.tel}`} after={after} />;
}

/** Services a line names, each linked to its own site. */
const SITES: Record<string, string> = {
  "Revenge Porn Helpline": "https://revengepornhelpline.org.uk/",
  StopNCII: "https://stopncii.org/",
};

/**
 * One line, word for word, with its call numbers made tappable. 7726 is left as plain text: it only takes texts,
 * and a scam text has to be forwarded from the message itself. 159 is plain text too: this phone may be the one the
 * scammer can control, or still be connected to them, and a tap would skip the warning to use another (Astra A12 J02-7).
 * In the line that gives another number instead of 101, that 101 is plain text, so nobody taps the one that fails.
 */
export function Line({ text }: { text: string }) {
  return withStops(text.split(/\b(999|(?<!instead of |, not )101|116 123|0300 123 2040|0300 426 0101|028 9065 0222|0808 2000 247|0808 168 9111|0800 1111|0800 027 1234|0808 80 10 800|0808 802 1414|0345 6000 459|Revenge Porn Helpline|StopNCII)\b/), (part) => !SITES[part]).map(({ part, after }, i) => {
    if (i % 2 === 0) return part;
    return SITES[part] ? <a key={i} href={SITES[part]}>{part}</a> : <Tel key={i} n={part} after={after} />;
  });
}
