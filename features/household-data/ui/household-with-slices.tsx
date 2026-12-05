"use client";

import React, { type ComponentProps, useMemo } from "react";
import { MemberHousehold } from "../../../components/MemberHousehold";
import { sliceReaders } from "../../_shell/generated-state";

export function HouseholdWithSlices({ schema, ...props }: ComponentProps<typeof MemberHousehold>) {
  const extendedSchema = useMemo(() => ({ ...schema, sliceReaders }), [schema]);
  return <MemberHousehold {...props} schema={extendedSchema} />;
}
