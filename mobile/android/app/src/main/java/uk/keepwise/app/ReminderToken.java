package uk.keepwise.app;

import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import org.json.JSONObject;

/**
 * J01-9: a random token made once per install and kept in the app's private storage. The bundled home puts it in each
 * reminder it schedules; a reminder action opens check-in only if it carries it. Another app can send the exported
 * launcher an intent that claims to be a notification action, but it can't know this token.
 */
final class ReminderToken {
    static final String KEY = "kw.reminderToken";
    /** The notification plugin's launcher extras (LocalNotificationManager). "Notfication" is the plugin's spelling. */
    static final String ID_EXTRA = "LocalNotificationId";
    static final String OBJECT_EXTRA = "LocalNotficationObject";
    static final String ACTION_EXTRA = "LocalNotificationUserAction";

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

    /**
     * S2: run on every launcher intent before Capacitor passes it to the plugins. True only for a reminder tap whose
     * notification carries this install's token. Anything else that claims to be a notification action has the
     * plugin's extras removed first, so the plugin can't dismiss a real reminder or forget its record for it.
     */
    static boolean screen(SharedPreferences prefs, Intent intent) {
        if (intent == null) return false;
        boolean claims;
        String notification = null;
        try {
            claims = intent.hasExtra(ID_EXTRA) || intent.hasExtra(OBJECT_EXTRA) || intent.hasExtra(ACTION_EXTRA);
            if (claims) notification = intent.getStringExtra(OBJECT_EXTRA);
        } catch (RuntimeException unreadable) {
            claims = true;
        }
        if (!claims) return false;
        if (matches(prefs, tokenIn(notification))) return Intent.ACTION_MAIN.equals(intent.getAction());
        try {
            intent.removeExtra(ID_EXTRA);
            intent.removeExtra(OBJECT_EXTRA);
            intent.removeExtra(ACTION_EXTRA);
        } catch (RuntimeException unreadable) {
            intent.replaceExtras((Bundle) null);
        }
        return false;
    }

    /** The token in the notification's own extra ({"extra": {"token": ...}}), or null. */
    static String tokenIn(String notification) {
        if (notification == null) return null;
        try {
            JSONObject extra = new JSONObject(notification).optJSONObject("extra");
            return extra == null || !extra.has("token") ? null : extra.optString("token", null);
        } catch (Exception unreadable) {
            return null;
        }
    }
}
