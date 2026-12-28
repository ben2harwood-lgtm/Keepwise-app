package uk.keepwise.app;

/**
 * A shared picture waiting for the checker page to load, in memory only. Pure logic (no Android types), so the
 * delivery rules are unit-tested: the picture is used once or dropped, only on the checker page opened for it, and
 * never after its deadline. Times are SystemClock.elapsedRealtime() values. Main thread only.
 */
final class PendingShare {
    /**
     * LOST (Q03): a page other than the checker opened for this share finished first (the person went elsewhere, or
     * a redirect or error page): dropped now, and reported on their next Home or return (MainActivity). A newer share
     * never reaches here: it cancels this one first.
     */
    enum Outcome { DELIVER, FAILED, LOST, NOTHING }

    private String script = null;
    private long expires = 0L;
    /** The marker the checker was opened with for this share: #share-image, or #share-text (Q02 J01-8). */
    private String fragment = ShareImage.FRAGMENT;
    /** The script to run when the last outcome was DELIVER. */
    private String delivered = null;

    boolean isWaiting() {
        return script != null;
    }

    void await(String script, long expires) {
        await(script, expires, ShareImage.FRAGMENT);
    }

    void await(String script, long expires, String fragment) {
        delivered = null;
        this.script = script;
        this.expires = expires;
        this.fragment = fragment;
    }

    void cancel() {
        script = null;
        expires = 0L;
        delivered = null;
    }

    /** A page finished loading: deliver to the checker page opened with this share's marker, in time; otherwise it is lost. */
    Outcome pageFinished(String url, String site, long now) {
        delivered = null;
        if (script == null) return Outcome.NOTHING;
        String waiting = script;
        long deadline = expires;
        String marker = fragment;
        cancel();
        if (now > deadline) return Outcome.FAILED;
        if (!ShareImage.isCheckerPage(url, site, marker)) return Outcome.LOST;
        delivered = waiting;
        return Outcome.DELIVER;
    }

    /** Back in the foreground: a picture past its deadline is dropped and reported, never delivered late. */
    Outcome resumed(long now) {
        delivered = null;
        if (script == null || now <= expires) return Outcome.NOTHING;
        cancel();
        return Outcome.FAILED;
    }

    /** The script to run after DELIVER. Taken once: the picture is not kept here afterwards. */
    String takeDeliveredScript() {
        String script = delivered;
        delivered = null;
        return script;
    }
}
