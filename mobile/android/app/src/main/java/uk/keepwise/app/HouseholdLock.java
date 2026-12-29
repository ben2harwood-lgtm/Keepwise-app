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
        // Time away is counted above; idle time starts again from the return.
        lastTouch = now;
    }

    // Q02: when the screen was last touched while the app was in front.
    private long lastTouch = -1;

    void touched(long now) { lastTouch = now; }

    /** Q02: five minutes in front with no touch while unlocked re-locks. True if this call re-locked. */
    boolean idle(long now) {
        if (!unlocked) return false;
        if (lastTouch < 0) {
            lastTouch = now;
            return false;
        }
        if (now - lastTouch < 300_000) return false;
        unlocked = false;
        return true;
    }

    /**
     * On return to the app: a share or widget tap is replacing a locked page with an unprotected one, so stay covered
     * until it loads instead of queuing a lock screen over it. Only for one started in the last 2 seconds; an older
     * flag falls back to the normal lock check.
     */
    static boolean awaitingNewPage(boolean navigating, boolean lockedHere, long sinceStart) {
        return navigating && lockedHere && sinceStart >= 0 && sinceStart < 2_000;
    }

    /** J09-1: how many times a widget's page is loaded before giving up and opening Home instead. */
    static final int WIDGET_LOAD_ATTEMPTS = 3;

    enum WidgetWait { SHOW, RETRY, HOME }

    /** J09-1: a widget's page still hasn't arrived: show it (it is on screen after all), load it again, or go Home. */
    static WidgetWait widgetWait(boolean onScreen, int attempt) {
        if (onScreen) return WidgetWait.SHOW;
        return attempt < WIDGET_LOAD_ATTEMPTS ? WidgetWait.RETRY : WidgetWait.HOME;
    }

    /** The same document: equal apart from the #fragment. Null is never the same as anything. */
    static boolean sameDocument(String a, String b) {
        if (a == null || b == null) return false;
        int hashA = a.indexOf('#');
        int hashB = b.indexOf('#');
        return (hashA < 0 ? a : a.substring(0, hashA)).equals(hashB < 0 ? b : b.substring(0, hashB));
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
        // H11 J01-7: Something's happened keeps records of what happened; its page needs the unlock too.
        return route.equals("/library") || route.startsWith("/library/household") || route.equals("/code-word")
            || route.equals("/library/x/something-happened") || route.startsWith("/library/x/something-happened/");
    }
}
