import type { HouseholdFitter } from "../../contracts/household-fit";
import type { MemberSchema } from "../../lib/member/types";

export const sliceReaders: NonNullable<MemberSchema["sliceReaders"]>;
export const householdFits: readonly HouseholdFitter[];
