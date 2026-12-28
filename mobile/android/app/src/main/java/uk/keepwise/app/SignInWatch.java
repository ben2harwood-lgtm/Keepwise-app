package uk.keepwise.app;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Q02 J01-1: notices when the signed-in account changes (sign-in, sign-out or another adult), from the site's own
 * sign-in cookies, read natively (they are HttpOnly, so a page can't set them over the real ones). In memory, a SHA-256
 * of the account. The account is the session token's `sub`, so the hourly renewal (which replaces both
 * kw_adult_session and kw_adult_renew with new values for the same adult) is not a change. With only the renewal
 * cookie present (the session ran out and the next page renews it) nothing can be told, and nothing changes. The
 * first look is the starting point. Mirrors SignInWatch in HouseholdLock.swift.
 *
 * Brief D item 1: an account that changed while the app was closed. With a memory, the app also keeps, between runs,
 * a salted SHA-256 of the last signed-in account's `sub` (MARK, with its random SALT; never a cookie), in the app's own
 * preferences, which are excluded from backup and device transfer. The first look of a run compares with it:
 *  - no salt yet (the first start ever, or the first with this version): the account is recorded, nothing is cleared;
 *  - signed in as another account, or signed in with no mark left (the last run ended signed out): a change;
 *  - signed out with a mark stored (the sign-in ran out or was ended while closed): a change, and the mark goes.
 * A change is acted on first, and the mark updated after (commit()), so a stop in between means clearing again.
 */
final class SignInWatch {
    /** The older site's fixed names, read only while no named sign-in cookie is present (choose). */
    static final String SESSION = "kw_adult_session";
    static final String RENEW = "kw_adult_renew";
    /** Which sign-in the site uses: the first 20 characters of its id. A sign-out leaves it behind. */
    static final String CURRENT = "kw_adult_current";
    /** The stored items (the privacy notice names them): a salted SHA-256 of the account's `sub`, and its salt. */
    static final String MARK = "signInMark";
    static final String SALT = "signInSalt";

    /** Where the mark is kept between runs. */
    interface Memory {
        String get(String key);
        void put(String key, String value);
        void remove(String key);
    }

    private final Memory memory;
    private String last;
    /** What commit() writes: a new mark, "" to remove it, or null for nothing. */
    private String pending;

    SignInWatch() { this(null); }

    SignInWatch(Memory memory) { this.memory = memory; }

    /**
     * True when the account in these cookies (a Cookie header: "a=b; c=d") differs from the one seen last time (or, on
     * the first look of a run, from the stored mark). After acting on a change, call commit().
     */
    boolean changed(String cookies) {
        String[] signIn = choose(cookies);
        String session = signIn[0];
        String now = account(session, signIn[1]);
        if (now == null) return false;
        String sub = session != null && !session.isEmpty() ? subject(session) : null;
        boolean signedOut = session == null || session.isEmpty();
        if (last == null) {
            last = now;
            return firstLook(sub, signedOut);
        }
        if (last.equals(now)) return false;
        last = now;
        pending = remembered(sub, signedOut);
        return true;
    }

    /** Whether the cookies have had their first look this run (an account check that really ran). */
    boolean looked() {
        return last != null;
    }

    /** Writes the stored mark for the account now signed in, once its change has been acted on. */
    void commit() {
        if (memory == null || pending == null) return;
        if (pending.isEmpty()) memory.remove(MARK); else memory.put(MARK, pending);
        pending = null;
    }

    private boolean firstLook(String sub, boolean signedOut) {
        if (memory == null) return false;
        String salt = memory.get(SALT);
        boolean firstEver = salt == null || salt.isEmpty();
        if (firstEver) memory.put(SALT, newSalt());
        String stored = memory.get(MARK);
        if (signedOut) {
            if (stored == null) return false;
            pending = "";
            return true;
        }
        if (sub == null) return false; // A session that names no account: nothing to compare.
        String mine = mark(memory.get(SALT), sub);
        if (mine == null || mine.equals(stored)) return false;
        pending = mine;
        if (!firstEver) return true;
        commit(); // The first start ever: recorded, nothing cleared.
        return false;
    }

    /** The mark to keep for who is signed in now: "" when signed out, null when it can't be told (leave it). */
    private String remembered(String sub, boolean signedOut) {
        if (memory == null) return null;
        if (signedOut) return "";
        String salt = memory.get(SALT);
        if (salt == null || salt.isEmpty()) {
            salt = newSalt();
            memory.put(SALT, salt);
        }
        return sub == null ? null : mark(salt, sub);
    }

    /** The salted SHA-256 of an account's `sub`, as kept between runs. */
    static String mark(String salt, String sub) {
        return sha256(salt + "\n" + "account:" + sub);
    }

    private static String newSalt() {
        byte[] bytes = new byte[16];
        new SecureRandom().nextBytes(bytes);
        StringBuilder hex = new StringBuilder(32);
        for (byte b : bytes) hex.append(Character.forDigit((b >> 4) & 0xf, 16)).append(Character.forDigit(b & 0xf, 16));
        return hex.toString();
    }

    /** A SHA-256 of who is signed in ("signed-out" when neither cookie is there), or null if it can't be told. */
    static String account(String session, String renew) {
        String who;
        if (session != null && !session.isEmpty()) {
            String sub = subject(session);
            who = sub != null ? "account:" + sub : "token:" + session;
        } else if (renew != null && !renew.isEmpty()) {
            return null;
        } else {
            who = "signed-out";
        }
        return sha256(who);
    }

    private static String sha256(String who) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(who.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(64);
            for (byte b : digest) hex.append(Character.forDigit((b >> 4) & 0xf, 16)).append(Character.forDigit(b & 0xf, 16));
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            return null;
        }
    }

    /** The token's `sub` claim (read only: the server checks the signature), or null. */
    static String subject(String token) {
        String[] parts = token.split("\\.");
        if (parts.length != 3 || token.length() > 8192) return null;
        try {
            String claims = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
            String sub = new JSONObject(claims).optString("sub", "");
            return sub.isEmpty() ? null : sub;
        } catch (IllegalArgumentException | JSONException e) {
            return null;
        }
    }

    /**
     * The session and renewal values of the sign-in the site uses now, by the website's own rule (lib/auth/renewal.ts,
     * signInHere). Each sign-in has its own cookies, kw_adult_{session,renew,kept}-<36 hex id>. The one in use is the
     * newest id with a session or renewal cookie that kw_adult_current names (its first 20 characters) and that hasn't
     * signed out since. None: signed out (kw_adult_current alone never means signed in). Only while no named cookie and
     * no kw_adult_current is here (today's preview site), the older fixed names count instead: the joined site never
     * clears them, so after its sign-out a leftover one must not hide it. A repeated name: the last one counts, as on
     * the site. Values are used as they are, never URL-decoded, which is right for hex ids, marks, JWTs and renewal
     * tokens. Mirrors SignInWatch.choose in HouseholdLock.swift.
     */
    static String[] choose(String cookies) {
        Map<String, Map<String, String>> found = new TreeMap<>(Collections.reverseOrder());
        if (cookies != null) {
            for (String part : cookies.split(";")) {
                String pair = part.trim();
                int equals = pair.indexOf('=');
                if (equals <= 0 || equals == pair.length() - 1) continue;
                String[] named = named(pair.substring(0, equals));
                if (named == null) continue;
                Map<String, String> signIn = found.get(named[1]);
                if (signIn == null) found.put(named[1], signIn = new HashMap<>());
                signIn.put(named[0], pair.substring(equals + 1));
            }
        }
        String inUse = lastCookieValue(cookies, CURRENT);
        if (found.isEmpty() && inUse == null) {
            return new String[] { lastCookieValue(cookies, SESSION), lastCookieValue(cookies, RENEW) };
        }
        for (Map.Entry<String, Map<String, String>> entry : found.entrySet()) {
            Map<String, String> signIn = entry.getValue();
            String session = signIn.get("session");
            String renew = signIn.get("renew");
            if ((session == null && renew == null) || !currentMark(entry.getKey()).equals(inUse) ||
                signedOutSince(renew, signIn.get("kept"))) continue;
            return new String[] { session, renew };
        }
        return new String[] { null, null };
    }

    /** kw_adult_(session|renew|kept)-([a-f0-9]{36}): { part, id }, or null. */
    static String[] named(String name) {
        for (String part : new String[] { "session", "renew", "kept" }) {
            String prefix = "kw_adult_" + part + "-";
            if (!name.startsWith(prefix)) continue;
            String id = name.substring(prefix.length());
            return isHex(id, 36) ? new String[] { part, id } : null;
        }
        return null;
    }

    /** What kw_adult_current holds for a sign-in: its id without whose it is. */
    static String currentMark(String id) {
        return id.substring(0, Math.min(20, id.length()));
    }

    /** A renewal cookie here without the mark it came with (32 hex, then "."): this browser signed out since. */
    static boolean signedOutSince(String renew, String kept) {
        if (renew == null) return false;
        boolean readable = renew.length() > 32 && renew.charAt(32) == '.' && isHex(renew.substring(0, 32), 32);
        return !readable || !renew.substring(0, 32).equals(kept == null ? "" : kept);
    }

    private static boolean isHex(String value, int length) {
        if (value.length() != length) return false;
        for (int i = 0; i < length; i++) {
            char c = value.charAt(i);
            if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return false;
        }
        return true;
    }

    /** The last value of a cookie in a Cookie header (a repeated name: the last one counts), or null. */
    static String lastCookieValue(String cookies, String name) {
        if (cookies == null) return null;
        String value = null;
        for (String part : cookies.split(";")) {
            String pair = part.trim();
            int equals = pair.indexOf('=');
            if (equals > 0 && pair.substring(0, equals).equals(name)) value = pair.substring(equals + 1);
        }
        return value;
    }

    /** One cookie's value from a Cookie header, or null. */
    static String cookieValue(String cookies, String name) {
        if (cookies == null) return null;
        for (String part : cookies.split(";")) {
            String pair = part.trim();
            int equals = pair.indexOf('=');
            if (equals > 0 && pair.substring(0, equals).equals(name)) return pair.substring(equals + 1);
        }
        return null;
    }
}
