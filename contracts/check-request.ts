import { boolean, id, integer, oneOf, readRecord, utcTime, versionTag } from "./primitives";
import { PROBE_FAMILY, PROBE_METHOD, PROBE_TEST_ID } from "./probe-result";

export interface CheckRequest {
  version: 1;
  id: string;
  adapterId: string;
  adapterVersion: string;
  method: typeof PROBE_METHOD;
  addressFamily: typeof PROBE_FAMILY;
  testId: typeof PROBE_TEST_ID;
  consentedAt: string;
  target: "this-adult-owned-mac";
  operation: "read-only-fixed-dns-check";
  timeoutMs: number;
  cancelled: boolean;
}

/** The browser can describe this fixed operation. Parsing confers no authority to run it. */
export function parseCheckRequest(value: unknown): CheckRequest | null {
  return readRecord<CheckRequest>(value, {
    version: oneOf([1]),
    id,
    adapterId: versionTag,
    adapterVersion: versionTag,
    method: oneOf([PROBE_METHOD]),
    addressFamily: oneOf([PROBE_FAMILY]),
    testId: oneOf([PROBE_TEST_ID]),
    consentedAt: utcTime,
    target: oneOf(["this-adult-owned-mac"]),
    operation: oneOf(["read-only-fixed-dns-check"]),
    timeoutMs: integer(1, 30_000),
    cancelled: boolean,
  });
}
