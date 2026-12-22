export interface TextSpan {
  /** Half-open UTF-16 offsets into the original display text. */
  start: number;
  end: number;
}

export function sliceTextSpan(text: string, { start, end }: TextSpan): string | null {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)
    || start < 0 || end <= start || end > text.length
    || splitsSurrogatePair(text, start) || splitsSurrogatePair(text, end)) return null;
  return text.slice(start, end);
}

function splitsSurrogatePair(text: string, offset: number): boolean {
  const before = text.charCodeAt(offset - 1);
  const after = text.charCodeAt(offset);
  return before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff;
}
