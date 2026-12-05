import { integer, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";

export const taskVersion = 1;
export const formats = ["full", "simple", "one-step"] as const;
export const supports = ["example", "key-words", "rehearse", "phrases", "helper"] as const;

type SavedTask = {
  format: typeof formats[number];
  supports: (typeof supports)[number][];
  version: typeof taskVersion;
  step: number;
  reviewOn: string | null;
};

export const emptyTask: SavedTask = { version: taskVersion, format: "full", supports: [], step: 0, reviewOn: null };

export function readSlice(input: unknown): SavedTask | null {
  return readRecord<SavedTask>(input, {
    version: oneOf([taskVersion]),
    format: oneOf(formats),
    supports: uniqueTextList(oneOf(supports), supports.length),
    step: integer(0, 2),
    reviewOn: nullable(validDay),
  });
}
