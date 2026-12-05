import { MAX_INPUT_CHARACTERS } from "../logic/analyse";

export const REDACTION = "[redacted]";

export function countWithinLimit(text: string): number | null {
  if (text.length > MAX_INPUT_CHARACTERS * 2) return null;
  let count = 0;
  for (const _ of text) {
    if (++count > MAX_INPUT_CHARACTERS) return null;
  }
  return count;
}

/** Use the textarea's displayed newline convention before computing offsets or checking length. */
export function replaceSelection(text: string, start: number, end: number, insert: string): string {
  return text.slice(0, start) + insert.replace(/\r\n?/g, "\n") + text.slice(end);
}
