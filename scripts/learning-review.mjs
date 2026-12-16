// Offline reviewer aid. Use cumulative findings for this pilot, never individual answers.
const findings = process.argv.slice(2);
const stops = [];
if (findings.includes("harmful=yes")) stops.push("harmful misconception");
if (findings.includes("blocked=yes")) stops.push("blocked access");
if (findings.includes("confusion=repeated")) stops.push("repeated confusion between simulation and reality");

// A known stop takes precedence even when another observation is missing or inconsistent.
if (stops.length) {
  console.log(`STOP expansion — ${stops.join(", ")}.`);
  process.exitCode = 1;
} else if (
  findings.length === 3 &&
  findings.includes("harmful=no") &&
  findings.includes("blocked=no") &&
  (findings.includes("confusion=none") || findings.includes("confusion=once"))
) {
  console.log("No stop reported. Expansion still requires review.");
} else {
  console.log("HOLD expansion — supply one of each finding.");
  console.log("Use yes or no for harmful and blocked. Use none, once or repeated for confusion.");
  process.exitCode = 2;
}
console.log("Independent formal course assessment still required. See docs/content/course/assessment.md.");
