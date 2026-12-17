"use client";

import React, { useState } from "react";
import type { SharePath } from "../../lib/free-tools/next";
import { countShareTap } from "../../lib/funnel-client";
import styles from "./FreeTools.module.css";

// Use the public route supplied by the page, never the current query, fragment or form values.
export async function sharePage(path: SharePath): Promise<string | undefined> {
  const url = new URL(path, window.location.origin).href;
  if (!navigator.share) return url;
  try {
    await navigator.share({ url });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    return url;
  }
}

export function SharePageButton({ path }: { path: SharePath }) {
  const [link, setLink] = useState<string>();
  async function share() {
    countShareTap();
    setLink(await sharePage(path));
  }

  return (
    <>
      <button type="button" className="button button-secondary" onClick={share}>
        Share this page link
      </button>
      <div role="status">
        {link && (
          <label className={styles.label}>
            Copy this page link
            <input className={styles.input} type="text" readOnly value={link} onFocus={e => e.target.select()} />
          </label>
        )}
      </div>
    </>
  );
}
