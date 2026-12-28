package uk.keepwise.app;

/**
 * Q03 J01-7 (second reading): a hand-over the checker page still has (www/share-handover.js, share-text-handover.js).
 * Ends when the page says it was delivered, gave up (and showed its own note) or was cancelled, or after its time.
 * A page that stopped being the checker ("failed"), or a main-frame load while it is watched, ends it with the
 * "couldn't check" note. Mirrors iOS HandOverWatch. Pure Java, unit-tested. Times are elapsedRealtime() values; the
 * generation is MainActivity's share generation, which every newer share moves on.
 */
final class HandOverWatch {
    enum Step { KEEP, STOP, NOTE }

    private boolean watching;
    private int generation;
    private long until;

    void start(int generation, long until) {
        this.watching = true;
        this.generation = generation;
        this.until = until;
    }

    void stop() {
        watching = false;
    }

    boolean watching(int generation) {
        return watching && this.generation == generation;
    }

    /** The page's answer to ShareImage.STATE_PROBE, as evaluateJavascript gives it (JSON). */
    Step answer(int generation, String value, long now) {
        if (!watching(generation)) return Step.STOP;
        if ("\"failed\"".equals(value)) {
            watching = false;
            return Step.NOTE;
        }
        if ("\"delivered\"".equals(value) || "\"gave-up\"".equals(value) || "\"cancelled\"".equals(value)
                || "\"reported\"".equals(value) || now > until) {
            watching = false;
            return Step.STOP;
        }
        return Step.KEEP;
    }

    /** A main-frame load started: a hand-over the old page still had can never arrive. */
    Step navigationStarted(int generation) {
        if (!watching(generation)) return Step.STOP;
        watching = false;
        return Step.NOTE;
    }
}
