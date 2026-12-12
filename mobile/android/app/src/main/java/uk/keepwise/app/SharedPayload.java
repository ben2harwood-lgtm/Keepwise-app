package uk.keepwise.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.core.content.IntentCompat;

/**
 * What a share from another app carried, taken out of the Intent once. Taking it wipes the whole share payload from
 * the Intent (every extra, including EXTRA_TEXT, EXTRA_HTML_TEXT, EXTRA_STREAM and EXTRA_SUBJECT, the ClipData, the
 * data URI and the type), so the Activity never keeps a message, its HTML or a picture link after the share is
 * handled, whether or not the checker is on.
 */
final class SharedPayload {
    final String type;
    final CharSequence text;
    final Uri stream;

    private SharedPayload(String type, CharSequence text, Uri stream) {
        this.type = type;
        this.text = text;
        this.stream = stream;
    }

    /** The share, or null if this isn't one. A share Intent is always wiped, even one of a type we don't take. */
    static SharedPayload take(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return null;
        String type = intent.getType();
        CharSequence text = null;
        Uri stream = null;
        try {
            text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            stream = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
        } catch (RuntimeException ignored) {
            // A malformed extra: treat the share as empty (and still wipe it).
        }
        forget(intent);
        return new SharedPayload(type, text, stream);
    }

    /** Wipes everything a share can carry from the Intent, in place. */
    static void forget(Intent intent) {
        intent.setAction(Intent.ACTION_MAIN);
        intent.replaceExtras(new Bundle());
        intent.setClipData(null);
        intent.setDataAndType(null, null);
    }
}
