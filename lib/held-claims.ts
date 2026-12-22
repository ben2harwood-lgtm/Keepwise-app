// No release evidence yet. Lifting any hold needs a separate review for that audience.
// Device simulations cannot stand in for real devices and adult walks (KW162-SPIKE).
// Academy tracks need their own reviews. The course pilot cannot replace the independent
// assessment of Together, Alongside and Hard cases (docs/content/course/assessment.md).
export function heldClaims(context: "register" | "marketing", ...fields: (string | undefined)[]): string[] {
  const text = fields.map(field => String(field ?? "").normalize("NFKC").toLowerCase()
    .replace(/&amp;/g, " ").replace(/[^a-z0-9]+/g, " ")).join("\n");
  const held = [];
  if (/\b(?:device checks?|browser (?:set up )?(?:checks?|tests?)|home network checks?|dns checks?|set up check|mac companion|kw(?:027|029|162|163))\b/.test(text)) {
    held.push("device checks");
  }
  if (/\b(?:academy|library advanced|age tracks?|lesson player|simulation player|kw(?:049|050|051|058))\b/.test(text)) held.push("Academy");
  // Marketing lists can include other courses. Hold ambiguous register claims for review too.
  if (/\b(?:family course|ai fakes (?:and )?what to trust|fin flagship)\b/.test(text)
    || (context === "register" && /\bcourse\b/.test(text))) held.push("course");
  return held;
}
