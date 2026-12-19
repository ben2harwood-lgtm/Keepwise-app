import React from "react";
import Link from "next/link";
import { servedPath } from "../../lib/release";
import { trustClaim } from "../../lib/trust/claims";
import styles from "./Trust.module.css";

const sources = [
  ["NCSC", "/trust/evidence/turn-on-automatic-updates"],
  ["Ofcom", "/research/social-media-and-teenage-mental-health"],
  ["UK government", "/research/screen-time-for-under-5s"],
  ["peer-reviewed studies", "/trust/evidence/phones-out-of-bedrooms-at-night"],
];
const label = "Research we draw on";
const disclaimer = "We cite these sources. None of them endorse KeepWise.";

export function Research({ surface }: { surface: "/about" | "/trust" | "/guides/[slug]" }) {
  if (!trustClaim(label, surface) || !trustClaim(disclaimer, surface)) return null;
  const available = sources.filter(([, href]) => servedPath(href));
  if (!available.length) return null;
  return (
    <div className={styles.prose}>
      <p><strong>{label}</strong>{" · "}
        {available.map(([name, href], i) => (
          <React.Fragment key={href}>{i > 0 && ", "}<Link href={href}>{name}</Link></React.Fragment>
        ))}
      </p>
      <p>{disclaimer}</p>
    </div>
  );
}
