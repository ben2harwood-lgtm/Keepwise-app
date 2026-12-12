package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/** Astra round 6: a share leaves nothing behind on the Activity's Intent, whatever it carried. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class SharedPayloadTest {
    private static void assertWiped(Intent intent) {
        assertEquals(Intent.ACTION_MAIN, intent.getAction());
        assertTrue(intent.getExtras() == null || intent.getExtras().isEmpty());
        assertNull(intent.getClipData());
        assertNull(intent.getData());
        assertNull(intent.getType());
    }

    @Test
    public void textHtmlAndClipDataAreAllWiped() {
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.setType("text/plain");
        intent.putExtra(Intent.EXTRA_TEXT, "Your parcel is held: pay £1.99 at evil.example");
        intent.putExtra(Intent.EXTRA_HTML_TEXT, "<p>Your parcel is held</p>");
        intent.putExtra(Intent.EXTRA_SUBJECT, "Parcel");
        intent.setClipData(ClipData.newHtmlText("share", "Your parcel is held", "<p>Your parcel is held</p>"));
        SharedPayload payload = SharedPayload.take(intent);
        assertEquals("text/plain", payload.type);
        assertEquals("Your parcel is held: pay £1.99 at evil.example", payload.text.toString());
        assertWiped(intent);
    }

    @Test
    public void aPictureLinkAndItsClipDataAreWiped() {
        Uri picture = Uri.parse("content://com.example.photos/image/42");
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.setType("image/png");
        intent.putExtra(Intent.EXTRA_STREAM, picture);
        intent.setClipData(ClipData.newRawUri("share", picture));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        SharedPayload payload = SharedPayload.take(intent);
        assertEquals(picture, payload.stream);
        assertWiped(intent);
    }

    @Test
    public void aTypeWeDontTakeIsStillWiped() {
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.setDataAndType(Uri.parse("content://com.example/doc/1"), "application/pdf");
        intent.putExtra(Intent.EXTRA_HTML_TEXT, "<b>secret</b>");
        intent.setClipData(ClipData.newPlainText("share", "secret"));
        SharedPayload.take(intent);
        assertWiped(intent);
    }

    @Test
    public void notAShareIsLeftAlone() {
        Intent intent = new Intent(Intent.ACTION_MAIN);
        intent.putExtra("keep", "me");
        assertNull(SharedPayload.take(intent));
        assertEquals("me", intent.getStringExtra("keep"));
        assertNull(SharedPayload.take(null));
    }
}
