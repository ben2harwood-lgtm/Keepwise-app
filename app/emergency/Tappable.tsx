import React from "react";
import { Dial, withStops } from "../../components/safety/Dial";
import styles from "./print.module.css";

/** A phone number that dials when tapped. The visible text is always the number dialled. */
export function Tel({ n, after }: { n: string; after?: string }) {
  return <Dial n={n} className={styles.tel} after={after} />;
}

/** Words in the lines above that open an official page, or another card on this one. */
export const LINKS: Record<string, string> = {
  "check its website": "https://revengepornhelpline.org.uk/",
  "StopNCII": "https://stopncii.org/",
  "Take It Down": "https://takeitdown.ncmec.org/",
  "victimsupport.org.uk": "https://www.victimsupport.org.uk/help-and-support/get-help/support-near-you/live-chat/",
  "dsahelpline.org": "https://dsahelpline.org/",
  "999bsl.co.uk": "https://999bsl.co.uk/",
  "childline.org.uk": "https://www.childline.org.uk/get-support/1-2-1-counsellor-chat/",
  "Internet Watch Foundation": "https://www.iwf.org.uk/en/uk-report/",
  "picture help": "#image-shared",
  "bullying help": "#bullying",
  "harmful content help": "#platform",
  "missing child help": "#missing",
  "domestic abuse advice": "#support-options",
};

/** Numbers that take texts here, so tapping one never starts a call. */
const TEXTS: Record<string, string> = {
  "85258": "sms:85258",
  "07860 077333": "sms:07860077333",
  "07401 288595": "sms:07401288595",
};

/** One of the lines above, word for word, with its phone numbers and official sites made tappable. */
export function Tappable({ line }: { line: string }) {
  return withStops(line.split(/\b(999|(?<!instead of |, not )101|111|116 123|0345 6000 459|0808 808 8000|0800 1111|0808 800 5000|0808 2000 247|0800 027 1234|0808 80 10 800|0808 802 1414|0808 801 0327|0808 168 9111|0800 197 9995|028 9065 0222|0300 426 0101|07860 077333|07401 288595|85258|check its website|StopNCII|Take It Down|victimsupport\.org\.uk|dsahelpline\.org|childline\.org\.uk|Internet Watch Foundation|picture help|bullying help|harmful content help|missing child help|domestic abuse advice)\b/), (part) => !LINKS[part]).map(({ part, after }, i) => {
    if (i % 2 === 0) return part;
    if (TEXTS[part]) return <Dial key={i} n={part} className={styles.tel} after={after} href={TEXTS[part]} />;
    return LINKS[part] ? <a key={i} href={LINKS[part]}>{part}</a> : <Tel key={i} n={part} after={after} />;
  });
}
