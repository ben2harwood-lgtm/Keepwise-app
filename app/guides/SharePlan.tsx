"use client";

import React, { useState } from "react";
import { christmasCopy, christmasSlug } from "./christmasCopy";

export async function sharePlan(): Promise<string> {
  const text = `${christmasCopy.title} ${window.location.origin}/guides/${christmasSlug}`;
  if (!navigator.share) return text;
  try {
    await navigator.share({ text });
    return "";
  } catch (error) {
    return error instanceof DOMException && error.name === "AbortError" ? "" : text;
  }
}

export function SharePlan() {
  const [message, setMessage] = useState("");
  return (
    <>
      <p className="fine">{christmasCopy.privacy}</p>
      <button type="button" className="button button-primary" onClick={async () => setMessage(await sharePlan())}>
        {christmasCopy.share}
      </button>
      <div role="status">
        {message && <><p>{christmasCopy.fallback}</p><p className="break-words select-all">{message}</p></>}
      </div>
    </>
  );
}
