package uk.keepwise.app;

/**
 * Q02 J01-8: a share held in memory while the family is asked whether to show it, so whoever opens KeepWise next
 * on a shared phone doesn't see the last person's message or screenshot straight away. Only "Check it" sends it to
 * the checker; "Not now", leaving the app, a newer share or an account change drops it. Mirrors iOS ShareConfirm and
 * askBeforeShowing. Pure Java (no Android types), unit-tested. Times are SystemClock.elapsedRealtime() values.
 */
final class ShareHold {
    /** The question's words (CLM-418-003 to CLM-418-005) need approval. Until then nothing shared is ever shown. */
    static final boolean APPROVED = false;
    static final String TITLE = "Check what was shared with KeepWise?";
    static final String CHECK = "Check it";
    static final String NOT_NOW = "Not now";
    /** How long after it was shared it may still be shown: text 10 minutes, a picture 2 (as on iOS). */
    static final long TEXT_MAX_WAIT_MS = 10 * 60_000L;
    static final long IMAGE_MAX_WAIT_MS = 2 * 60_000L;

    enum Kind { TEXT, IMAGE }

    final Kind kind;
    /** The cleaned text, or the shrunk picture as base64. */
    final String content;
    final boolean cut;
    final long sharedAt;

    private ShareHold(Kind kind, String content, boolean cut, long sharedAt) {
        this.kind = kind;
        this.content = content;
        this.cut = cut;
        this.sharedAt = sharedAt;
    }

    /**
     * Q03: Home's note for a share that wasn't checked. Text has its own line (#share-text-failed, CLM-418-007), only
     * while shares are open; otherwise, and for pictures, the existing line.
     */
    static String failureNote(boolean text, boolean sharesOpen) {
        return text && sharesOpen ? "share-text-failed" : "share-failed";
    }

    /** Shared text, cut to the agreed length (and marked cut if it was); null if there is nothing to check. */
    static ShareHold text(String text, long sharedAt) {
        String clean = ShareLink.clean(text);
        return clean == null ? null : new ShareHold(Kind.TEXT, clean, ShareLink.isCut(text), sharedAt);
    }

    /** Q03 J01-6: words typed on the bundled Home, already cut there if too long (cut says so); null if none. */
    static ShareHold typed(String text, boolean cut, long sharedAt) {
        String clean = ShareLink.clean(text);
        return clean == null ? null : new ShareHold(Kind.TEXT, clean, cut || ShareLink.isCut(text), sharedAt);
    }

    /** A shrunk picture (base64 JPEG); null if there is none. */
    static ShareHold image(String base64, long sharedAt) {
        return base64 == null || base64.isEmpty() ? null : new ShareHold(Kind.IMAGE, base64, false, sharedAt);
    }

    /** Still in time to show: never "from the future", never past its wait. */
    boolean inTime(long now) {
        long age = now - sharedAt;
        return age >= 0 && age <= (kind == Kind.TEXT ? TEXT_MAX_WAIT_MS : IMAGE_MAX_WAIT_MS);
    }

    /** The checker page's marker for this share (no content in it). */
    String fragment() {
        return kind == Kind.TEXT ? ShareLink.FRAGMENT : ShareImage.FRAGMENT;
    }
}
