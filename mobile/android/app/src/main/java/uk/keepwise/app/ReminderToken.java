package uk.keepwise.app;

import android.content.SharedPreferences;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

/**
 * J01-9: a random token made once per install and kept in the app's private storage. The bundled home puts it in each
 * reminder it schedules; a reminder action opens check-in only if it carries it. Another app can send the exported
 * launcher an intent that claims to be a notification action, but it can't know this token.
 */
final class ReminderToken {
    static final String KEY = "kw.reminderToken";

    private ReminderToken() {}

    static synchronized String get(SharedPreferences prefs) {
        String token = prefs.getString(KEY, null);
        if (valid(token)) return token;
        byte[] bytes = new byte[16];
        new SecureRandom().nextBytes(bytes);
        StringBuilder hex = new StringBuilder();
        for (byte b : bytes) hex.append(String.format("%02x", b));
        token = hex.toString();
        prefs.edit().putString(KEY, token).commit();
        return token;
    }

    /** True only if the install has a token and this is it. Never makes one. */
    static boolean matches(SharedPreferences prefs, String offered) {
        String token = prefs.getString(KEY, null);
        return valid(token) && offered != null &&
            MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8), offered.getBytes(StandardCharsets.UTF_8));
    }

    private static boolean valid(String token) {
        return token != null && token.matches("[0-9a-f]{32}");
    }
}
