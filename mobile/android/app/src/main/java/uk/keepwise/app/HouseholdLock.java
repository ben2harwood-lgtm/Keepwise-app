package uk.keepwise.app;

import java.net.URI;
import java.net.URLDecoder;
import java.util.ArrayDeque;
import java.util.Locale;

/** Per activity. Neither the successful unlock nor a destination survives a cold start. */
final class HouseholdLock {
    boolean unlocked;
    private long away = -1;

    void leave(long now) { if (away < 0) away = now; }

    /** A fresh successful unlock: time away before it (such as in the system credential screen) no longer counts. */
    void unlock() {
        unlocked = true;
        away = -1;
    }

    void resume(long now) {
        if (away >= 0 && now - away >= 300_000) unlocked = false;
        away = -1;
    }

    /**
     * On return to the app: a share or widget tap is replacing a locked page with an unprotected one, so stay covered
     * until it loads instead of queuing a lock screen over it. Only for one started in the last 2 seconds; an older
     * flag falls back to the normal lock check.
     */
    static boolean awaitingNewPage(boolean navigating, boolean lockedHere, long sinceStart) {
        return navigating && lockedHere && sinceStart >= 0 && sinceStart < 2_000;
    }

    static boolean requiresUnlock(String url) {
        if (url == null) return false;
        try {
            URI uri = URI.create(url);
            String host = uri.getHost();
            if (host == null) return false;
            if (host.endsWith(".")) host = host.substring(0, host.length() - 1);
            for (String site : StoreRules.KEEPWISE_HOSTS) {
                if (site.equalsIgnoreCase(host)) return matchesPath(uri.getRawPath());
            }
            return false;
        } catch (Exception invalid) {
            return true;
        }
    }

    private static boolean matchesPath(String path) throws Exception {
        for (int i = 0; i < 3 && path.contains("%"); i++) {
            path = URLDecoder.decode(path.replace("+", "%2B"), "UTF-8");
        }
        if (path.contains("%")) return true;
        ArrayDeque<String> parts = new ArrayDeque<>();
        for (String part : path.toLowerCase(Locale.ROOT).replace('\\', '/').split("/")) {
            if (part.isEmpty() || part.equals(".")) continue;
            if (part.equals("..")) parts.pollLast();
            else parts.addLast(part);
        }
        String route = "/" + String.join("/", parts);
        return route.equals("/library") || route.startsWith("/library/household") || route.equals("/code-word");
    }
}
