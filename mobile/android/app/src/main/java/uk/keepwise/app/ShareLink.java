package uk.keepwise.app;

import java.nio.charset.StandardCharsets;

/** Builds the scam checker link for shared text. Mirrors www/logic.js checkUrl(). Plain Java for unit tests. */
final class ShareLink {
    static final int MAX_SHARE = 4000;
    private static final String UNRESERVED = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()";

    private ShareLink() {}

    /** A share longer than MAX_SHARE is cut, and the link says so ("&cut=1", agreed with Team 5). */
    static String checkUrl(String site, String text) {
        String clean = clean(text);
        if (clean == null) return null;
        return site + "/library/check#share=" + encodeURIComponent(clean) + (isCut(text) ? "&cut=1" : "");
    }

    static boolean isCut(String text) {
        return text != null && text.replace("\u0000", "").trim().length() > MAX_SHARE;
    }

    static String clean(String text) {
        if (text == null) return null;
        String clean = text.replace("\u0000", "").trim();
        if (clean.length() > MAX_SHARE) clean = clean.substring(0, MAX_SHARE);
        // Drop lone surrogate halves (an emoji cut in two), as logic.js does.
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

    /** Same output as JavaScript's encodeURIComponent for well-formed text. */
    static String encodeURIComponent(String s) {
        StringBuilder out = new StringBuilder();
        for (byte b : s.getBytes(StandardCharsets.UTF_8)) {
            char c = (char) (b & 0xff);
            if (c < 128 && UNRESERVED.indexOf(c) >= 0) out.append(c);
            else out.append('%').append(String.format("%02X", b & 0xff));
        }
        return out.toString();
    }

    /** "text/plain", also with parameters such as "; charset=utf-8". */
    static boolean isPlainText(String type) {
        if (type == null) return false;
        String base = type.split(";", 2)[0].trim().toLowerCase(java.util.Locale.ROOT);
        return base.equals("text/plain");
    }
}
