import type { RequestCheckRelease } from "../request-check/ui/release";
import type { ScamModel } from "./model/score";
import { scamModelReader } from "./model/weights-reader.generated";
import { scamModelRules } from "./model/weights-rules.generated";
import { publishedRelease } from "./publication.generated";

/**
 * The rules and guidance the checker runs with, generated from the authoring packs. Both packs are drafts
 * until the guidance review signs each block (reviewer, reviewedOn). Until then the checker runs in
 * "preview" mode and says so on screen.
 */
export const checkRelease: RequestCheckRelease = publishedRelease;

export const checkMode: "published" | "preview" =
  checkRelease.rules.status === "published" && checkRelease.advice.status === "published" ? "published" : "preview";

/**
 * Also read each message for who is asking, for what, and with what pressure (logic/reader.ts), on top of
 * the phrase checks. Off in the page until Neon's false-alarm findings (7 Dec) are fixed and re-reviewed;
 * `evaluate.ts --reader` or `--rules-only` overrides this for scoring.
 */
export const checkReader = false;

/**
 * The trained scoring model (model/), trained only on training-only sets (evaluation/check-anything/model/corpus/).
 * It can only raise a verdict and never overrules a deliberate calm rule. `evaluate.ts --no-model` scores without it.
 */
export function modelFor(reader: boolean): ScamModel {
  return reader ? scamModelReader : scamModelRules;
}
export const checkModel: ScamModel | undefined = modelFor(checkReader);
