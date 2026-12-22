import { expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { checkRegister } from "../../scripts/claims-check.mjs";
import { newIdProblems } from "../../scripts/gate/new-claim-ids.mjs";

const register = (...ids: string[]) => ({ claims: ids.map((id) => ({ id })) });
const problems = (...ids: string[]) => newIdProblems({ head: register("CLM-001", ...ids), base: register("CLM-001"), plain: [[6000, 6010]], pr: 390 });

it("accepts ids with a pull request's number, ids already on the main branch and set-aside plain numbers", () => {
  expect(problems("CLM-390-001", "CLM-384-012", "CLM-395-001", "CLM-6000", "CLM-6010")).toEqual([]);
});

it("refuses a new plain number", () => {
  expect(problems("CLM-6011")).toEqual([expect.stringContaining("such as CLM-390-001")]);
});

it("accepts the new shape in the register and nothing looser", () => {
  const shape = (id: string) => checkRegister({ claims: [{ ...claims[0], id }] }).join();
  expect(shape("CLM-384-001")).toBe("");
  for (const id of ["CLM-384-1", "CLM-0384-001", "CLM-384-0001", "CLM-384-001-1", "CLM-38-001"]) expect(shape(id)).toMatch(/id must/);
});
