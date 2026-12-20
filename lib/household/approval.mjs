import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const register = JSON.parse(readFileSync(new URL("content/claims/register.json", root), "utf8"));
// Fail closed if a row goes missing or a section is only partly signed off.
const ranges = {"dashboard": [1800, 1812], "times": [1813, 1827], "child": [1828, 1857], "provider": [1858, 1866], "directory": [1867, 1874]};

export function dashboardApprovals(claims = register.claims, today = new Date().toISOString().slice(0, 10)) {
  const dated = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  const complete = ([group, [start, end]]) => {
    const rows = claims.filter(c => c.owner === "KW-352/" + group);
    if (rows.length !== end - start + 1) return false;
    return rows.every((c, i) => c.id === "CLM-" + (start + i) && c.status === "approved" &&
      c.approvedBy === "Ben" && dated(c.approvedOn) && (!c.endsOn || c.endsOn >= today) &&
      c.editor?.trim() && dated(c.editedOn) && c.approvedOn >= c.editedOn &&
      c.sources.length && c.sources.every(file => {
        const source = readFileSync(new URL(file, root), "utf8");
        return [c.wording, ...(c.fixedParts ?? [])].every(text => source.includes(text));
      }));
  };
  return Object.entries(ranges).filter(complete).map(([group]) => group).join(",");
}
