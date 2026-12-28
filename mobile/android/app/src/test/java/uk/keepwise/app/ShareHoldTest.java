package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Q02 J01-8: what is held while the family is asked, and how shared text is handed to the checker. */
public class ShareHoldTest {
    private static final String SITE = "https://keepwise.uk";
    private static final String TEMPLATE = "(function (origin, deadline, detail) {})(\"__KW_ORIGIN__\", __KW_DEADLINE__, "
        + "{ text: \"__KW_TEXT__\", cut: __KW_CUT__, id: \"__KW_ID__\" });";

    @Test
    public void staysOffUntilTheWordsAreApproved() {
        assertFalse(ShareHold.APPROVED);
        assertEquals("Check what was shared with KeepWise?", ShareHold.TITLE);
        assertEquals("Check it", ShareHold.CHECK);
        assertEquals("Not now", ShareHold.NOT_NOW);
    }

    @Test
    public void textIsHeldCleanAndMarkedCut() {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 4001; i++) s.append('a');
        ShareHold long_ = ShareHold.text(s.toString(), 0);
        assertEquals(4000, long_.content.length());
        assertTrue(long_.cut);
        assertEquals(ShareLink.FRAGMENT, long_.fragment());
        assertFalse(ShareHold.text(" Pay now ", 0).cut);
        assertEquals("Pay now", ShareHold.text(" Pay now ", 0).content);
        assertNull(ShareHold.text("  ", 0));
        assertNull(ShareHold.image(null, 0));
        assertEquals(ShareImage.FRAGMENT, ShareHold.image("AAAA", 0).fragment());
    }

    @Test
    public void typedTextKeepsTheCutHomeMadeAndIsNeverEmpty() {
        ShareHold cutAtHome = ShareHold.typed("Pay now", true, 0);
        assertEquals("Pay now", cutAtHome.content);
        assertTrue(cutAtHome.cut);
        assertEquals(ShareHold.Kind.TEXT, cutAtHome.kind);
        assertFalse(ShareHold.typed("Pay now", false, 0).cut);
        assertNull(ShareHold.typed("   ", false, 0));
        assertNull(ShareHold.typed(null, true, 0));
    }

    @Test
    public void heldOnlyWhileInTimeAndNeverFromTheFuture() {
        ShareHold text = ShareHold.text("Pay now", 1_000);
        assertTrue(text.inTime(1_000 + ShareHold.TEXT_MAX_WAIT_MS));
        assertFalse(text.inTime(1_001 + ShareHold.TEXT_MAX_WAIT_MS));
        assertFalse(text.inTime(999));
        ShareHold picture = ShareHold.image("AAAA", 1_000);
        assertTrue(picture.inTime(1_000 + ShareHold.IMAGE_MAX_WAIT_MS));
        assertFalse(picture.inTime(1_001 + ShareHold.IMAGE_MAX_WAIT_MS));
    }

    @Test
    public void textHandOverKeepsTheTextInertAndOutOfTheAddress() {
        String text = "He said \"pay\"\n</script> __KW_ID__ \\ \u2028";
        String script = ShareLink.handOverScript(TEMPLATE, SITE, text, false, 1_800_000_030_000L, "share-text-0001");
        assertEquals("(function (origin, deadline, detail) {})(\"https://keepwise.uk\", 1800000030000, { text: "
            + "\"He said \\\"pay\\\"\\u000a\\u003c/script\\u003e __KW_ID__ \\\\ \\u2028\", cut: false, id: \"share-text-0001\" });", script);
        assertFalse(script.contains("#share="));
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 4001; i++) s.append('a');
        assertTrue(ShareLink.handOverScript(TEMPLATE, SITE, s.toString(), false, 1L, "share-text-0002").contains("cut: true"));
        assertNull(ShareLink.handOverScript(TEMPLATE, SITE, "  ", false, 1L, "share-text-0003"));
        assertNull(ShareLink.handOverScript(TEMPLATE, "javascript:alert(1)", "x", false, 1L, "share-text-0004"));
        assertNull(ShareLink.handOverScript(TEMPLATE, SITE, "x", false, 0L, "share-text-0005"));
        assertNull(ShareLink.handOverScript(TEMPLATE, SITE, "x", false, 1L, "bad id!"));
        assertNull(ShareLink.handOverScript("no placeholders", SITE, "x", false, 1L, "share-text-0006"));
    }
}
