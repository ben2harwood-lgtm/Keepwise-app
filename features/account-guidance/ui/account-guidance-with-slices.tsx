"use client";

import { useMemo } from "react";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import { AccountGuidance } from "./account-guidance";

export function AccountGuidanceWithSlices({ schema }: { schema: Omit<MemberSchema, "sliceReaders"> }) {
  const extendedSchema = useMemo(() => ({ ...schema, sliceReaders }), [schema]);
  return <AccountGuidance schema={extendedSchema} />;
}
