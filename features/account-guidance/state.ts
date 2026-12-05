import { boolean, oneOf, readRecord } from "../../contracts/primitives";

export const storageOptions = [
  ["none", "No location chosen"],
  ["password-manager", "Password manager"],
  ["locked-storage", "Locked physical storage"],
] as const;

export const readinessChecks = [
  ["recoveryMethod", "I know which recovery option the example account uses"],
  ["accessWithoutPhone", "I know what the account owner could use if their usual phone was unavailable"],
  ["instructionsReady", "I know where the example account’s recovery instructions are kept"],
] as const;

export type Readiness = {
  recoveryMethod: boolean;
  accessWithoutPhone: boolean;
  instructionsReady: boolean;
  instructionsLocation: (typeof storageOptions)[number][0];
};

export const emptyReadiness: Readiness = {
  recoveryMethod: false,
  accessWithoutPhone: false,
  instructionsReady: false,
  instructionsLocation: "none",
};

export function readSlice(value: unknown): Readiness | null {
  const ready = readRecord<Readiness>(value, {
    recoveryMethod: boolean,
    accessWithoutPhone: boolean,
    instructionsReady: boolean,
    instructionsLocation: oneOf(storageOptions.map(([key]) => key)),
  });
  return ready ? {
    recoveryMethod: ready.recoveryMethod,
    accessWithoutPhone: ready.accessWithoutPhone,
    instructionsReady: ready.instructionsReady,
    instructionsLocation: ready.instructionsLocation,
  } : null;
}
