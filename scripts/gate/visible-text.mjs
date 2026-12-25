/** Shared by the rendered-claims and new-sentence gates (kept separate so neither imports the other). */
// Register wording quotes the source, so Markdown and MDX markup can sit inside a claim. Compare the text a
// reader sees: link text without its URL, emphasis without its markers, tags dropped. Without this, a pending
// sentence with **bold** or a [link](...) in its source never matched the rendered page and slipped past.
export function visibleText(text) {
  return text
    // Link URLs may contain balanced parentheses (two levels deep), and a title in "double", 'single' or (round) quotes.
    .replace(/!?\[([^\]]*)\]\((?:[^()\s]|\((?:[^()\s]|\([^()\s]*\))*\))*(?:\s+(?:"[^"]*"|'[^']*'|\([^()]*\)))?\)/g, "$1")
    // <Tel n="999" /> shows its number.
    .replace(/<Tel\s+n="([^"]*)"\s*\/>/g, "$1")
    // Inline tags add nothing to the visible text; block tags and breaks separate words.
    .replace(/<\/?(?:a|abbr|b|code|em|i|kbd|mark|q|s|small|span|strong|sub|sup|u)\b[^>]*>/gi, "")
    .replace(/<\/?[A-Za-z][^>]*>/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?![\w*])/g, "$1$2")
    .replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, "$1$2");
}
