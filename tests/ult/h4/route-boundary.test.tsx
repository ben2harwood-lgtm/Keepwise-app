import { expect, it, vi } from "vitest";
import AccountGuidanceScreen from "../../../features/account-guidance/ui";
import { getMemberSchema } from "../../../lib/member/content";

vi.mock("../../../features/account-guidance/ui/account-guidance-with-slices", () => ({
  AccountGuidanceWithSlices: () => null,
}));

it("passes only serializable member choices across the route boundary", () => {
  const { schema } = AccountGuidanceScreen().props;
  expect(schema).toEqual(getMemberSchema());
  expect(schema).not.toHaveProperty("sliceReaders");
  expect(JSON.parse(JSON.stringify(schema))).toEqual(schema);
});
