import type { AdvicePack, RulePack } from "../logic/bundle";

type DisplayBlock = AdvicePack["blocks"][number] & {
  readonly explanation: string;
  readonly action: string;
};

export interface RequestCheckRelease {
  readonly rules: RulePack;
  readonly advice: Omit<AdvicePack, "blocks"> & { readonly blocks: readonly DisplayBlock[] };
}

export interface RequestCheckRun extends RequestCheckRelease {
  readonly text: string;
  readonly runId: string;
  readonly today: string;
}
