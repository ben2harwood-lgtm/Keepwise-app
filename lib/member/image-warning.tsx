import React from "react";

/**
 * Shown right before every member tool that takes an image file (photo-cleaner, evidence-workspace, link-and-qr).
 * Opening, copying or exporting an indecent image of an under-18 is an offence in every UK nation, so the tools
 * send people to the urgent help routes instead. Wording: CLM-7803, CLM-7804.
 */
export function ImageWarning() {
  return <p role="note" style={{ borderInlineStart: "4px solid currentColor", paddingInlineStart: "0.75rem" }}>
    <strong>Never add a nude or sexual image of anyone under 18 here, including fake or AI-made images. Don’t open, save, copy or forward one either.</strong>{" "}
    <a href="/emergency">Get help if an image of a child is being shared or threatened</a>
  </p>;
}
