package uk.keepwise.app;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * No buying inside the app (Google Play payments policy; same rule as the iPhone app, which mirrors this
 * in ios/App/App/KeepWiseBridge.swift). Fails closed: Stripe anywhere, and the buying paths on KeepWise.
 * Plain Java so it runs in unit tests (src/test/.../StoreRulesTest.java).
 */
final class StoreRules {
    static final String[] BLOCKED_PATHS = { "/checkout", "/pricing", "/gift", "/api/billing" };
    static final String[] KEEPWISE_HOSTS = { "keepwise.uk", "www.keepwise.uk", "keepwise-preview.ben2harwood.workers.dev" };

    private StoreRules() {}

    /** N6: how long a load of the site may go without the server answering before the bundled Home's note shows. */
    static final long FIRST_PAINT_TIMEOUT_MS = 8_000;

    /**
     * N6: the WebView errors that mean the site couldn't be reached (WebViewClient.ERROR_*): host lookup, connect,
     * timeout, I/O, SSL handshake and proxy authentication. Others (a bad URL, too many redirects, an unsupported
     * scheme) are not "unreachable".
     */
    static boolean isUnreachableError(int code) {
        switch (code) {
            case android.webkit.WebViewClient.ERROR_HOST_LOOKUP:
            case android.webkit.WebViewClient.ERROR_CONNECT:
            case android.webkit.WebViewClient.ERROR_TIMEOUT:
            case android.webkit.WebViewClient.ERROR_IO:
            case android.webkit.WebViewClient.ERROR_FAILED_SSL_HANDSHAKE:
            case android.webkit.WebViewClient.ERROR_PROXY_AUTHENTICATION:
                return true;
            default:
                return false;
        }
    }

    /** N6: a KeepWise site address over https (not the app's own bundled pages, nor another site). */
    static boolean isSite(String url) {
        if (url == null) return false;
        try {
            URI uri = new URI(url.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) return false;
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            if (host.endsWith(".")) host = host.substring(0, host.length() - 1);
            for (String h : KEEPWISE_HOSTS) if (host.equals(h)) return true;
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    static boolean isBlocked(String url) {
        if (url == null) return false;
        URI uri;
        try {
            uri = new URI(url.trim());
        } catch (Exception e) {
            // Anything we can't read is refused rather than let through.
            return true;
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if (host.endsWith(".")) host = host.substring(0, host.length() - 1);
        if (host.equals("stripe.com") || host.endsWith(".stripe.com")) return true;
        boolean keepwise = false;
        for (String h : KEEPWISE_HOSTS) if (host.equals(h)) keepwise = true;
        if (!keepwise) return false;
        return isBlockedPath(uri.getRawPath());
    }

    /** Lower-cased, percent-decoded, repeated slashes and dot segments folded, trailing slash dropped. */
    static boolean isBlockedPath(String rawPath) {
        String path = rawPath == null ? "" : rawPath;
        try {
            path = URLDecoder.decode(path.replace("+", "%2B"), StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            return true;
        }
        path = path.toLowerCase(Locale.ROOT).replace('\\', '/').replaceAll("/+", "/");
        try {
            path = URI.create("http://x" + (path.startsWith("/") ? "" : "/") + path.replace(" ", "%20")).normalize().getPath();
        } catch (Exception e) {
            return true;
        }
        while (path.length() > 1 && path.endsWith("/")) path = path.substring(0, path.length() - 1);
        if (path.startsWith("/account/delete/") || path.startsWith("/auth/delete-account/")) return true;
        for (String blocked : BLOCKED_PATHS) {
            if (path.equals(blocked) || path.startsWith(blocked + "/")) return true;
        }
        return false;
    }
}
