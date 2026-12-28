package uk.keepwise.app;

import android.content.SharedPreferences;

/**
 * Dry run 28 Dec: a share handed to the checker, then KeepWise closed (swiped away, or stopped by the system) before
 * the checker had it, was lost without a word. Between runs the app keeps only that a hand-over was under way: whether
 * it was text, and when (by elapsed time, with the boot it was measured in). Never what was shared, and nothing about
 * the account. At the next start it is taken once, and only from the same boot and within an hour; a new share or an
 * account change (MainActivity.dropWaitingShare) drops it first. Mirrors LostAfterRestart in KeepWiseBridge.swift.
 * Unit-tested (LostAfterRestartTest).
 */
final class LostAfterRestart {
    /** The note's words (CLM-9322, www/app.js) await approval: until then the app shows nothing. */
    static final boolean APPROVED = false;
    static final String NOTE = "share-lost";
    static final String KEY = "kw.shareUnderWay";
    static final long MAX_AGE_MS = 3_600_000L;

    interface Store {
        String get(String key);
        void put(String key, String value);
        void remove(String key);
    }

    private final Store store;

    LostAfterRestart(Store store) {
        this.store = store;
    }

    static LostAfterRestart in(SharedPreferences prefs) {
        return new LostAfterRestart(new Store() {
            @Override public String get(String key) { return prefs.getString(key, null); }
            @Override public void put(String key, String value) { prefs.edit().putString(key, value).apply(); }
            @Override public void remove(String key) { prefs.edit().remove(key).apply(); }
        });
    }

    void started(boolean text, int boot, long elapsed) {
        store.put(KEY, (text ? "1" : "0") + "|" + boot + "|" + elapsed);
    }

    void ended() {
        store.remove(KEY);
    }

    /** What the last run left: whether it was text, and when it started (elapsed time, this boot). */
    static final class Left {
        final boolean text;
        final long started;

        Left(boolean text, long started) {
            this.text = text;
            this.started = started;
        }

        /** Still within the hour at this elapsed time (checked again when it is finally reported). */
        boolean fresh(long elapsed) {
            long age = elapsed - started;
            return age >= 0 && age <= MAX_AGE_MS;
        }
    }

    /** What the last run left, or null (nothing, damaged, another boot or too old). Once. */
    Left takeLeftOver(int boot, long elapsed) {
        String value = store.get(KEY);
        if (value == null) return null;
        ended();
        String[] parts = value.split("\\|", -1);
        if (parts.length != 3 || !("0".equals(parts[0]) || "1".equals(parts[0])) || boot < 0) return null;
        long stamped;
        try {
            if (Integer.parseInt(parts[1]) != boot) return null;
            stamped = Long.parseLong(parts[2]);
        } catch (NumberFormatException e) {
            return null;
        }
        Left left = new Left("1".equals(parts[0]), stamped);
        return left.fresh(elapsed) ? left : null;
    }
}
