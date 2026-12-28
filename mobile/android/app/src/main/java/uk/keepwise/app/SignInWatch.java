package uk.keepwise.app;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Q02 J01-1: notices when the signed-in account changes (sign-in, sign-out or another adult), from the site's own
 * sign-in cookies, read natively (they are HttpOnly, so a page can't set them over the real ones). Only a SHA-256 of
 * the account is kept, in memory. The account is the session token's `sub`, so the hourly renewal (which replaces both
 * kw_adult_session and kw_adult_renew with new values for the same adult) is not a change. With only the renewal
 * cookie present (the session ran out and the next page renews it) nothing can be told, and nothing changes. The
 * first look is the starting point. Mirrors SignInWatch in HouseholdLock.swift.
 */
final class SignInWatch {
    static final String SESSION = "kw_adult_session";
    static final String RENEW = "kw_adult_renew";
    private String last;

    /** True when the account in these cookies (a Cookie header: "a=b; c=d") differs from the one seen last time. */
    boolean changed(String cookies) {
        String now = account(cookieValue(cookies, SESSION), cookieValue(cookies, RENEW));
        if (now == null) return false;
        if (last == null) {
            last = now;
            return false;
        }
        if (last.equals(now)) return false;
        last = now;
        return true;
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
