package uk.keepwise.app;

import android.net.Uri;

/** Builds the scam checker link for shared text. Mirrors www/logic.js checkUrl(). */
final class ShareLink {
    static final int MAX_SHARE = 4000;

    private ShareLink() {}

    static String checkUrl(String site, String text) {
        if (text == null) return null;
        String clean = text.replace("\u0000", "").trim();
        if (clean.isEmpty()) return null;
        if (clean.length() > MAX_SHARE) {
            int end = MAX_SHARE;
            // Don't cut a surrogate pair in half.
            if (Character.isHighSurrogate(clean.charAt(end - 1))) end--;
            clean = clean.substring(0, end);
        }
        return site + "/library/check#share=" + Uri.encode(clean);
    }
}
