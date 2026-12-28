package uk.keepwise.app;

import java.util.regex.Pattern;

/**
 * Shared text for the scam checker. Q02 J01-8: never in the address (page scripts, history and redirects could
 * carry it). The app opens /library/check#share-text (a marker only), then runs www/share-text-handover.js, which
 * dispatches a "kw:share-text" event with the text once the page says it is ready: in memory, once (a one-use id),
 * only on the checker on the app's own site, before a deadline. Mirrors iOS CheckerPage.textHandOverScript. Plain
 * Java for unit tests.
 */
final class ShareLink {
    static final int MAX_SHARE = 4000;
    static final String FRAGMENT = "share-text";
    static final String TEXT_PLACEHOLDER = "\"__KW_TEXT__\"";
    static final String CUT_PLACEHOLDER = "__KW_CUT__";
    private static final Pattern SHARE_ID = Pattern.compile("[A-Za-z0-9_-]{8,128}");

    private ShareLink() {}

    /** www/share-text-handover.js filled in for this text and site, or null if anything is off. */
    static String handOverScript(String template, String site, String text, boolean cut, long deadlineEpochMs) {
        return handOverScript(template, site, text, cut, deadlineEpochMs, ShareImage.newShareId());
    }

    static String handOverScript(String template, String site, String text, boolean cut, long deadlineEpochMs, String shareId) {
        String origin = ShareImage.origin(site);
        String clean = clean(text);
        if (template == null || origin == null || clean == null || deadlineEpochMs <= 0) return null;
        if (shareId == null || !SHARE_ID.matcher(shareId).matches()) return null;
        if (!template.contains(ShareImage.ORIGIN_PLACEHOLDER) || !template.contains(TEXT_PLACEHOLDER)
            || !template.contains(ShareImage.DEADLINE_PLACEHOLDER) || !template.contains(ShareImage.ID_PLACEHOLDER)
            || !template.contains(CUT_PLACEHOLDER)) return null;
        // The text goes in last, as a JSON string literal, so nothing in it can be read as another placeholder or
        // break out of its place in the script.
        return template.replace(ShareImage.ORIGIN_PLACEHOLDER, origin)
            .replace(ShareImage.DEADLINE_PLACEHOLDER, Long.toString(deadlineEpochMs))
            .replace(ShareImage.ID_PLACEHOLDER, shareId)
            .replace(CUT_PLACEHOLDER, cut || isCut(text) ? "true" : "false")
            .replace(TEXT_PLACEHOLDER, jsonString(clean));
    }

    /** A JSON (and so JavaScript) string literal: quotes, backslashes, control characters and line separators escaped. */
    static String jsonString(String s) {
        StringBuilder out = new StringBuilder(s.length() + 2).append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c < 0x20 || c == 0x2028 || c == 0x2029 || c == '<' || c == '>') out.append(String.format("\\u%04x", (int) c));
            else out.append(c);
        }
        return out.append('"').toString();
    }

    static boolean isCut(String text) {
        return text != null && text.replace("\u0000", "").trim().length() > MAX_SHARE;
    }

    static String clean(String text) {
        if (text == null) return null;
        String clean = text.replace("\u0000", "").trim();
        if (clean.length() > MAX_SHARE) clean = clean.substring(0, MAX_SHARE);
        // Drop lone surrogate halves (an emoji cut in two). Typed text from Home arrives with them already as U+FFFD.
        StringBuilder out = new StringBuilder(clean.length());
        for (int i = 0; i < clean.length(); i++) {
            char c = clean.charAt(i);
            if (Character.isHighSurrogate(c)) {
                if (i + 1 < clean.length() && Character.isLowSurrogate(clean.charAt(i + 1))) {
                    out.append(c).append(clean.charAt(++i));
                }
            } else if (!Character.isLowSurrogate(c)) {
                out.append(c);
            }
        }
        String result = out.toString();
        return result.isEmpty() ? null : result;
    }

    /** "text/plain", also with parameters such as "; charset=utf-8". */
    static boolean isPlainText(String type) {
        if (type == null) return false;
        String base = type.split(";", 2)[0].trim().toLowerCase(java.util.Locale.ROOT);
        return base.equals("text/plain");
    }
}
