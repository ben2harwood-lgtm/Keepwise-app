package uk.keepwise.app;

import java.net.URI;
import java.util.Base64;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * A shared screenshot for the scam checker, handed over in memory (agreed with Team 5): the app opens
 * /library/check#share-image, then runs www/share-handover.js, which dispatches a "kw:share-image" event with the
 * image once the page says it is ready. Never in the URL, never written to disk. Plain Java for unit tests.
 */
final class ShareImage {
    static final int MAX_SIDE = 2000;
    static final int MAX_BYTES = 4 * 1024 * 1024;
    static final int JPEG_QUALITY = 85;
    /** Refused before decoding: bigger than any real camera or screenshot, and a sign of a decompression bomb. */
    static final int MAX_DIMENSION = 25_000;
    static final long MAX_PIXELS = 100_000_000L;
    static final String CHECK_PATH = "/library/check";
    static final String FRAGMENT = "share-image";
    static final String ORIGIN_PLACEHOLDER = "__KW_ORIGIN__";
    static final String JPEG_PLACEHOLDER = "__KW_JPEG__";
    static final String DEADLINE_PLACEHOLDER = "__KW_DEADLINE__";
    static final String ID_PLACEHOLDER = "__KW_ID__";
    private static final Pattern SHARE_ID = Pattern.compile("[A-Za-z0-9_-]{8,128}");
    /** A shared picture must reach the checker within this time of being shared, or it is dropped. */
    static final long DELIVERY_WINDOW_MS = 30_000L;
    /** The most we read from the sharing app before giving up (bigger than any real photo). */
    static final int MAX_INPUT_BYTES = 40 * 1024 * 1024;
    /** A sharing app that hasn't handed over the whole picture by then is cut off (a cloud photo that never loads). */
    static final long READ_TIMEOUT_MS = 15_000L;
    /** Q03: the bundled Home with no #note of its own (index.html, or the start page itself). */
    static boolean isPlainHome(String url, String local) {
        if (url == null || local == null) return false;
        return url.equals(local) || url.equals(local + "/") || url.equals(local + "/index.html");
    }

    /**
     * Q03: where a return to the app may show a lost share's "couldn't check" note: Home, or the checker. Never over
     * another page: closing a picker or a system dialog also resumes the app, on whatever page was open, and the note
     * then waits for the next Home (said on the next Home or return, not over the page they went to).
     */
    static boolean reportsLostShareOn(String url, String local, String site) {
        return isPlainHome(url, local) || isCheckerPage(url, site, (String) null);
    }

    /** Q03 J01-7 (second reading): evaluateJavascript's JSON answer when a hand-over script ran on an unexpected page. */
    static boolean handOverFailed(String value) {
        return "\"failed\"".equals(value);
    }
    /**
     * Q03 J01-7 (second reading): where the page's hand-over is: "failed" once if the page stopped being the checker
     * while it waited, otherwise its state. Same as iOS CheckerPage.stateProbe.
     */
    static final String STATE_PROBE = "(function(){var s=window.__kwShareState;if(s==='lost'){window.__kwShareState='reported';return 'failed';}return typeof s==='string'?s:null;})()";
    /** Asked this often, for this long: past the script's last try (it waits at most 10 seconds, every 500 ms). */
    static final long WATCH_EVERY_MS = 500L;
    static final long WATCH_FOR_MS = 11_000L;

    /** Stops a hand-over still waiting in the page (www/share-handover.js), so an older picture never arrives late. */
    static final String CANCEL_SCRIPT = "if(window.__kwShareImageTimer){clearTimeout(window.__kwShareImageTimer);window.__kwShareImageTimer=0;}"
        + "if(window.__kwShareImageCancel){window.__kwShareImageCancel();window.__kwShareImageCancel=null;}";
    private static final Pattern HOST = Pattern.compile("[a-z0-9.-]+");

    private ShareImage() {}

    static String checkUrl(String site) {
        return site + CHECK_PATH + "#" + FRAGMENT;
    }

    static boolean isImage(String type) {
        if (type == null) return false;
        return type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT).startsWith("image/");
    }

    /** "https://host" for the site the app was built for, or null if it isn't a plain https origin. */
    static String origin(String site) {
        try {
            URI uri = new URI(site);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || uri.getPort() != -1
                || uri.getRawUserInfo() != null) return null;
            host = host.toLowerCase(Locale.ROOT);
            return HOST.matcher(host).matches() ? "https://" + host : null;
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * True only for the scam checker on the app's own site, over https. With needFragment, also requires the
     * #share-image the app opened it with (so a redirect elsewhere, or a different page, never gets the image).
     */
    static boolean isCheckerPage(String url, String site, boolean needFragment) {
        return isCheckerPage(url, site, needFragment ? FRAGMENT : null);
    }

    /** Q02 J01-8: the same, opened with this marker (#share-image or #share-text); a null marker accepts any. */
    static boolean isCheckerPage(String url, String site, String fragment) {
        String expected = origin(site);
        if (url == null || expected == null) return false;
        try {
            URI uri = new URI(url);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getPort() != -1
                || uri.getRawUserInfo() != null) return false;
            if (!expected.equals("https://" + uri.getHost().toLowerCase(Locale.ROOT))) return false;
            if (!CHECK_PATH.equals(uri.getRawPath())) return false;
            return fragment == null || fragment.equals(uri.getRawFragment());
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Only content:// images from another app. Refuses file:// paths and our own provider, so another app can't use
     * KeepWise to read KeepWise's files. Refuses user-qualified authorities ("0@provider"), which Android resolves to
     * the provider after the "@" and which would otherwise slip past the name check. MainActivity also checks which
     * app actually owns the provider before opening anything.
     */
    static boolean isReadableUri(String scheme, String authority, String ownPackage) {
        if (!"content".equals(scheme) || authority == null || authority.isEmpty()) return false;
        if (authority.indexOf('@') >= 0 || authority.indexOf(';') >= 0) return false;
        String a = authority.toLowerCase(Locale.ROOT);
        String own = ownPackage.toLowerCase(Locale.ROOT);
        return !a.equals(own) && !a.startsWith(own + ".");
    }

    static boolean withinLimits(int width, int height) {
        return width > 0 && height > 0 && width <= MAX_DIMENSION && height <= MAX_DIMENSION
            && (long) width * height <= MAX_PIXELS;
    }

    /** Power-of-two sample size so the decoded bitmap's longest side is close to, but not under, MAX_SIDE. */
    static int sampleSize(int width, int height) {
        int longest = Math.max(width, height);
        int sample = 1;
        while (longest / (sample * 2) >= MAX_SIDE) sample *= 2;
        return sample;
    }

    /** Scale that brings the longest side down to MAX_SIDE (never up). */
    static float scaleFor(int width, int height) {
        int longest = Math.max(width, height);
        return longest > MAX_SIDE ? (float) MAX_SIDE / longest : 1f;
    }

    /** www/share-handover.js filled in for this image and site, or null if anything is off. */
    /** A one-use id for one share (the checker offers each id once). */
    static String newShareId() {
        return java.util.UUID.randomUUID().toString();
    }

    static String handOverScript(String template, String site, byte[] jpeg, long deadlineEpochMs) {
        return handOverScript(template, site, jpeg, deadlineEpochMs, newShareId());
    }

    static String handOverScript(String template, String site, byte[] jpeg, long deadlineEpochMs, String shareId) {
        String origin = origin(site);
        if (template == null || origin == null || jpeg == null || jpeg.length == 0 || jpeg.length > MAX_BYTES) return null;
        if (deadlineEpochMs <= 0 || shareId == null || !SHARE_ID.matcher(shareId).matches()) return null;
        if (!template.contains(ORIGIN_PLACEHOLDER) || !template.contains(JPEG_PLACEHOLDER) || !template.contains(DEADLINE_PLACEHOLDER)
            || !template.contains(ID_PLACEHOLDER)) return null;
        // Base64 is only [A-Za-z0-9+/=], the origin only [a-z0-9.:/-], the deadline only digits and the id only
        // [A-Za-z0-9_-], so none can break out of its place in the script.
        return template.replace(ORIGIN_PLACEHOLDER, origin)
            .replace(DEADLINE_PLACEHOLDER, Long.toString(deadlineEpochMs))
            .replace(ID_PLACEHOLDER, shareId)
            .replace(JPEG_PLACEHOLDER, Base64.getEncoder().encodeToString(jpeg));
    }
}
