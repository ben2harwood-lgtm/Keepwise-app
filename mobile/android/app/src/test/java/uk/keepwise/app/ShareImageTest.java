package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class ShareImageTest {

    @Test
    public void imageTypes() {
        assertTrue(ShareImage.isImage("image/png"));
        assertTrue(ShareImage.isImage("image/jpeg; q=1"));
        assertFalse(ShareImage.isImage("text/plain"));
        assertFalse(ShareImage.isImage(null));
    }

    @Test
    public void sampleSizeKeepsAtLeastMaxSide() {
        assertEquals(1, ShareImage.sampleSize(1170, 2532));   // iPhone-size screenshot: no sampling
        assertEquals(2, ShareImage.sampleSize(3000, 4000));
        assertEquals(4, ShareImage.sampleSize(6000, 8000));
        assertEquals(1, ShareImage.sampleSize(100, 100));
    }

    @Test
    public void handOverNeverPutsTheImageInTheUrl() {
        assertEquals("https://keepwise.uk/library/check#share-image", ShareImage.checkUrl("https://keepwise.uk"));
        String script = ShareImage.handOverScript(new byte[] { (byte) 0xff, (byte) 0xd8, 1, 2 });
        assertTrue(script.contains("data:image/jpeg;base64,/9gBAg=="));
        assertTrue(script.contains("kw:share-image"));
        assertTrue(script.contains("__kwShareImageReady"));
        assertTrue(script.contains("location.pathname!=='/library/check'"));
    }

    @Test
    public void refusesEmptyOrOversizedImages() {
        assertNull(ShareImage.handOverScript(new byte[0]));
        assertNull(ShareImage.handOverScript(null));
        assertNull(ShareImage.handOverScript(new byte[ShareImage.MAX_BYTES + 1]));
    }
}
