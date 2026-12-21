import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const register = JSON.parse(readFileSync(new URL("content/claims/register.json", root), "utf8"));
// Fail closed if a row goes missing or a section is only partly signed off.
// Each group is a list of [first, last] id runs, in register order (later additions take ids above the current max).
const ranges = {"dashboard": [[1800, 1812], [5300, 5309], [5312, 5312]], "times": [[1813, 1827]], "child": [[1828, 1857], [5310, 5311]],
  "provider": [[1858, 1866]], "directory": [[1867, 1874]],
  // Wave 3 groups: placeholder runs (fail closed) until the final ids are wired at merge.
  "w3-birthday": [[7000, 7199]], "w3-school": [[7200, 7399]], "w3-homes": [[7400, 7599]], "w3-learn": [[7600, 7799]]};

export function dashboardApprovals(claims = register.claims, today = new Date().toISOString().slice(0, 10)) {
  const dated = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  const complete = ([group, runs]) => {
    const ids = runs.flatMap(([start, end]) => Array.from({ length: end - start + 1 }, (_, i) => "CLM-" + (start + i)));
    const rows = claims.filter(c => c.owner === "KW-352/" + group);
    if (rows.length !== ids.length) return false;
    return rows.every((c, i) => c.id === ids[i] && c.status === "approved" &&
      c.approvedBy === "Ben" && dated(c.approvedOn) && (!c.endsOn || c.endsOn >= today) &&
      c.editor?.trim() && dated(c.editedOn) && c.approvedOn >= c.editedOn &&
      c.sources.length && c.sources.every(file => {
        const source = readFileSync(new URL(file, root), "utf8");
        return [c.wording, ...(c.fixedParts ?? [])].every(text => source.includes(text));
      }));
  };
  return Object.entries(ranges).filter(complete).map(([group]) => group).join(",");
}
