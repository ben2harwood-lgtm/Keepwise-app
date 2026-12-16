import { addressNotes, explainAddress, hostRelationships } from "../../link-and-qr/logic/address";
import { describeQrPayload } from "../../link-and-qr/logic/qr-payload";
import { MAX_INPUT_CHARACTERS } from "./analyse";
import type { TextSpan } from "./text-span";

const bareDomain = /^(?:[\p{L}\p{M}\p{N}\p{Cf}-]+[.。．｡])+(?:\p{L}[\p{L}\p{M}]+|xn--[a-z\d-]+)(?::\d+)?(?:[/?#]|$)/iu;
const ipv4 = /^(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:[/?#]|$)/;

function trimPunctuation(value: string, markdown: boolean): string {
  // Keep balanced parentheses in paths and brackets around IPv6 hosts.
  let round = 0;
  let square = 0;
  let end = value.length;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (markdown && char === ")" && round === 0) {
      end = i;
      break;
    }
    if (char === "(") round++;
    if (char === ")") round--;
    if (char === "[") square++;
    if (char === "]") square--;
  }
  while (end) {
    const last = value[end - 1];
    if (last === ")" && round < 0) round++;
    else if (last === "]" && square < 0) square++;
    else if (!/[.,;:!?}'’”]/.test(last)) break;
    end--;
  }
  return value.slice(0, end);
}

/** Half-open spans in the original checked text, before request matching masks URLs. */
export function extractLinkSpans(text: string): TextSpan[] {
  if (text.length > MAX_INPUT_CHARACTERS * 2 || Array.from(text).length > MAX_INPUT_CHARACTERS) return [];
  const spans: TextSpan[] = [];
  // Take the whole token before inspecting it. Never salvage a plausible host
  // from inside an email address, an unsupported scheme or a URL's query.
  const token = /\[[^\[\]\r\n]*\]\(|(?<=^|[\s<({\["'“‘])[\p{L}\p{N}/][^\s<>"]*/gu;
  let markdownStart = -1;
  let match;
  while ((match = token.exec(text))) {
    if (match[0].startsWith("[")) {
      markdownStart = token.lastIndex;
      continue;
    }
    const markdown = match.index === markdownStart;
    const value = trimPunctuation(match[0], markdown);
    // Resume at the closing parenthesis so an adjacent label can match.
    if (markdown) token.lastIndex = match.index + value.length;
    if (/^(?:https?:)?\/\//i.test(value) || bareDomain.test(value) || ipv4.test(value)) {
      spans.push({ start: match.index, end: match.index + value.length });
    }
  }
  return spans;
}

/** Ephemeral host comparisons only. Never put these in the worker result or saved receipt. */
export function explainMessageLinks(text: string, expectedHost = "") {
  return extractLinkSpans(text).map(span => {
    const value = text.slice(span.start, span.end);
    // KW009 handles full web links. Use KW010 directly for scheme-free
    // addresses, without inventing a protocol or interpreting them as QR text.
    const preview = /^https?:\/\//i.test(value) ? describeQrPayload(value, expectedHost) : null;
    const address = preview?.kind === "address"
      ? preview.address
      : explainAddress(value.replace(/^\/\//, ""), expectedHost);
    if (address.kind === "invalid") return { ...span, ...address };
    // A colon after // can make user information look like a named scheme.
    if (address.kind === "unsupported") return { ...span, kind: "invalid", reason: "format" } as const;

    const { kind, host, scheme, port, expected, invalidExpected, relationship, notes } = address;
    return {
      ...span, kind, host, scheme, port, expected, invalidExpected, relationship,
      explanations: [
        ...(relationship ? [hostRelationships[relationship]] : []),
        ...notes.map(note => addressNotes[note]),
      ],
    };
  });
}
