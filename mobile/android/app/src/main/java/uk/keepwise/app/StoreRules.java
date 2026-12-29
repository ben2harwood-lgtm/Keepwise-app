package uk.keepwise.app;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Locale;

/**
 * No buying inside the app (Google Play payments policy; same rule as the iPhone app, which mirrors this
 * in ios/App/App/KeepWiseBridge.swift). Fails closed: Stripe anywhere, and the buying paths on KeepWise.
 * Plain Java so it runs in unit tests (src/test/.../StoreRulesTest.java).
 */
final class StoreRules {
    static final String[] BLOCKED_PATHS = { "/checkout", "/pricing", "/gift", "/api/billing" };
    /**
     * The KeepWise hosts, plus the preview site's host in a test build (BuildConfig.PREVIEW_HOST, from the Gradle
     * property kwPreviewHost or the git-ignored mobile/preview-site.local; never committed).
     */
    static final String[] KEEPWISE_HOSTS = hosts(BuildConfig.PREVIEW_HOST);

    static String[] hosts(String preview) {
        if (preview == null || preview.isEmpty()) return new String[] { "keepwise.uk", "www.keepwise.uk" };
        return new String[] { "keepwise.uk", "www.keepwise.uk", preview };
    }

    private StoreRules() {}

    /** N6: how long a load of the site may go without the server answering before the bundled Home's note shows. */
    static final long FIRST_PAINT_TIMEOUT_MS = 8_000;

    /** Roll-86 Q03 J01-17: a page, not an answer from the site's own /api/ or /auth/ routes. */
    static boolean isPagePath(String path) {
        if (path == null) return true;
        return !(path.equals("/api") || path.startsWith("/api/") || path.equals("/auth") || path.startsWith("/auth/"));
    }

    /** Roll-86 Q03 J01-17: an answer that means the site is down for now (bad gateway, unavailable, gateway timeout). */
    static boolean isUnavailableStatus(int status) {
        return status == 502 || status == 503 || status == 504;
    }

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

    /**
     * Dry run 28 Dec: the lock screen's mark (www/lock.js draws it). The fingerprint or face this phone unlocks with,
     * or a plain lock when no strong biometric is set up, or the phone has both kinds or neither (it isn't known which
     * one it will ask for). Glyph only.
     */
    static String lockGlyph(boolean biometricReady, boolean fingerprint, boolean face) {
        if (!biometricReady || fingerprint == face) return "lock";
        return fingerprint ? "fingerprint" : "face";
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
        // The whole deletion journey stays open: /account/delete, /auth/delete-account and their child routes.
        for (String blocked : BLOCKED_PATHS) {
            if (path.equals(blocked) || path.startsWith(blocked + "/")) return true;
        }
        return false;
    }

    // A8: one file from the KeepWise site to the system save sheet. Same rules as FileRules in the iPhone app
    // (ios/App/App/FileSave.swift). Fail closed: anything not plainly allowed is refused.
    static final int MAX_FILE_BYTES = 10 * 1024 * 1024;
    /** Longest padded base64 that can hold MAX_FILE_BYTES. Checked before anything is decoded. */
    static final int MAX_BASE64_CHARS = (MAX_FILE_BYTES + 2) / 3 * 4;
    static final String[][] FILE_TYPES = {
        { ".txt", "text/plain" }, { ".ics", "text/calendar" }, { ".json", "application/json" },
        { ".png", "image/png" }, { ".wav", "audio/wav" }, { ".pdf", "application/pdf" },
    };

    /**
     * The MIME type the system is given for this name and type, or null if they are refused. The name is 1 to 100
     * characters of letters, digits, space, dot, dash and underscore, with exactly one dot (so one extension), not
     * leading, and the extension is one of FILE_TYPES. The type (before any ";" parameters) must be that
     * extension's type; audio/x-wav is also accepted for .wav.
     */
    static String fileMimeType(String name, String type) {
        if (name == null || type == null || name.isEmpty() || name.length() > 100) return null;
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            boolean ok = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')
                || c == ' ' || c == '.' || c == '_' || c == '-';
            if (!ok) return null;
        }
        if (name.startsWith(".") || name.contains("..")) return null;
        int dot = name.indexOf('.');
        if (dot < 1 || dot != name.lastIndexOf('.')) return null;
        String extension = name.substring(dot);
        int semicolon = type.indexOf(';');
        String base = (semicolon < 0 ? type : type.substring(0, semicolon)).trim().toLowerCase(Locale.ROOT);
        for (String[] pair : FILE_TYPES) {
            if (!pair[0].equals(extension)) continue;
            if (base.equals(pair[1]) || (pair[1].equals("audio/wav") && base.equals("audio/x-wav"))) return pair[1];
            return null;
        }
        return null;
    }

    /**
     * The decoded size of standard padded base64, or -1 if it isn't that or is empty, or the file would be over
     * MAX_FILE_BYTES. Looks only at the length and characters: nothing is decoded.
     */
    static int base64FileSize(String base64) {
        if (base64 == null) return -1;
        int length = base64.length();
        if (length == 0 || length > MAX_BASE64_CHARS || length % 4 != 0) return -1;
        int padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
        for (int i = 0; i < length - padding; i++) {
            char c = base64.charAt(i);
            boolean ok = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '+' || c == '/';
            if (!ok) return -1;
        }
        int size = length / 4 * 3 - padding;
        return size > MAX_FILE_BYTES ? -1 : size;
    }

    /** The file's bytes, or null if the base64 is refused. Only call this once the sheet has a destination. */
    static byte[] decodeFile(String base64) {
        int size = base64FileSize(base64);
        if (size < 0) return null;
        try {
            byte[] bytes = Base64.getDecoder().decode(base64);
            return bytes.length == size ? bytes : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /**
     * J01-5 (replaces J08-1's empty-file check): the save writes only into a document it has just created with
     * createDocument, in a folder whose provider says it can create documents. Unknown flags refuse.
     */
    static boolean canCreateIn(Integer folderFlags) {
        return folderFlags != null && (folderFlags & android.provider.DocumentsContract.Document.FLAG_DIR_SUPPORTS_CREATE) != 0;
    }

    /**
     * J08-2: where the save may write. Only a content:// folder (tree) URI the app holds write access to, from a
     * provider that isn't the app's own (a file:// URI or one of the app's providers would be written with the app's
     * own access). Unknown own authorities (null) refuse.
     */
    static boolean isSaveTarget(String scheme, String authority, boolean documentUri, boolean writeGranted,
            java.util.Set<String> ownAuthorities) {
        return "content".equals(scheme) && authority != null && !authority.isEmpty() && documentUri && writeGranted &&
            ownAuthorities != null && !ownAuthorities.contains(authority);
    }

        /** J08-5: how many times a print still open after returning to the app is checked before it is answered. */
    static final int PRINT_CHECKS = 3;

    /** J08-5: answer a print now (its job has moved on, or this was the last check), or check again later. */
    static boolean settlePrintNow(boolean jobStillCreated, int check) {
        return !jobStillCreated || check >= PRINT_CHECKS;
    }
}
