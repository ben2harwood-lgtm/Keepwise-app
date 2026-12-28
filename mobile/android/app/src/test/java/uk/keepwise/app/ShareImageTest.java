package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import org.junit.Test;

public class ShareImageTest {
    private static final String SITE = "https://keepwise.uk";
    private static final byte[] JPEG = { (byte) 0xff, (byte) 0xd8, 1, 2 };
    private static final long DEADLINE = 1_800_000_030_000L;

    /** The real www/share-handover.js (Gradle runs tests from mobile/android/app). */
    private static String template() throws Exception {
        for (String candidate : new String[] { "../../www/share-handover.js", "mobile/www/share-handover.js", "www/share-handover.js" }) {
            Path path = Paths.get(candidate);
            if (Files.exists(path)) return new String(Files.readAllBytes(path), StandardCharsets.UTF_8);
        }
        throw new AssertionError("www/share-handover.js not found");
    }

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
    public void scaleNeverGrowsAndHandlesExtremeShapes() {
        assertEquals(1f, ShareImage.scaleFor(1170, 2000), 0f);
        assertEquals(0.5f, ShareImage.scaleFor(2000, 4000), 0.0001f);
        assertTrue(ShareImage.scaleFor(1, 4500) > 0f);
    }

    @Test
    public void refusesHugeOrEmptyPicturesBeforeDecoding() {
        assertTrue(ShareImage.withinLimits(4000, 3000));
        assertFalse(ShareImage.withinLimits(0, 100));
        assertFalse(ShareImage.withinLimits(-1, 100));
        assertFalse(ShareImage.withinLimits(25_001, 10));
        assertFalse(ShareImage.withinLimits(20_000, 20_000)); // 400 MP
    }

    @Test
    public void onlyContentUrisFromOtherApps() {
        assertTrue(ShareImage.isReadableUri("content", "com.google.android.apps.photos.contentprovider", "uk.keepwise.app"));
        assertTrue(ShareImage.isReadableUri("content", "media", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("file", "", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("file", null, "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("content", "uk.keepwise.app.example", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("content", "UK.KeepWise.App", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri(null, "media", "uk.keepwise.app"));
        // Android resolves "0@authority" to the provider after the "@", so a user-qualified name could hide ours.
        assertFalse(ShareImage.isReadableUri("content", "0@uk.keepwise.app.example", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("content", "10@media", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("content", "media;uk.keepwise.app.example", "uk.keepwise.app"));
        // Older installations used this authority. It must still be rejected.
        assertFalse(ShareImage.isReadableUri("content", "uk.keepwise.app.fileprovider", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("content", "0@uk.keepwise.app.fileprovider", "uk.keepwise.app"));
        assertFalse(ShareImage.isReadableUri("content", "media;uk.keepwise.app.fileprovider", "uk.keepwise.app"));
    }

    @Test
    public void onlyTheCheckerOnOurOwnSiteGetsThePicture() {
        assertTrue(ShareImage.isCheckerPage("https://keepwise.uk/library/check#share-image", SITE, true));
        assertTrue(ShareImage.isCheckerPage("https://KEEPWISE.uk/library/check#share-image", SITE, true));
        assertTrue(ShareImage.isCheckerPage("https://keepwise.uk/library/check", SITE, false));
        assertFalse(ShareImage.isCheckerPage("https://keepwise.uk/library/check", SITE, true));
        assertFalse(ShareImage.isCheckerPage("https://keepwise.uk/sign-in#share-image", SITE, true));
        assertFalse(ShareImage.isCheckerPage("https://user@keepwise.uk/library/check#share-image", SITE, true));
        assertNull(ShareImage.origin("https://user@keepwise.uk"));
        assertFalse(ShareImage.isCheckerPage("http://keepwise.uk/library/check#share-image", SITE, true));
        assertFalse(ShareImage.isCheckerPage("https://evil.example/library/check#share-image", SITE, true));
        assertFalse(ShareImage.isCheckerPage("https://keepwise.uk.evil.example/library/check#share-image", SITE, true));
        assertFalse(ShareImage.isCheckerPage("https://keepwise.uk:8443/library/check#share-image", SITE, true));
        assertFalse(ShareImage.isCheckerPage("https://keepwise.uk/library/check/../x#share-image", SITE, true));
        assertFalse(ShareImage.isCheckerPage("https://keepwise.uk/x?u=/library/check#share-image", SITE, true));
        assertFalse(ShareImage.isCheckerPage(null, SITE, true));
        assertFalse(ShareImage.isCheckerPage("data:text/html,x#share-image", SITE, true));
    }

    @Test
    public void handOverNeverPutsTheImageInTheUrl() throws Exception {
        assertEquals("https://keepwise.uk/library/check#share-image", ShareImage.checkUrl(SITE));
        String script = ShareImage.handOverScript(template(), SITE, JPEG, DEADLINE);
        assertTrue(script.contains("data:image/jpeg;base64,/9gBAg=="));
        assertTrue(script.contains("\"https://keepwise.uk\""));
        assertTrue(script.contains("kw:share-image"));
        assertTrue(script.contains("location.origin === origin"));
        assertFalse(script.contains(ShareImage.ORIGIN_PLACEHOLDER));
        assertFalse(script.contains(ShareImage.JPEG_PLACEHOLDER));
        assertFalse(script.contains(ShareImage.DEADLINE_PLACEHOLDER));
        assertFalse(script.contains(ShareImage.ID_PLACEHOLDER));
        assertTrue(script.contains("id: \""));
        // A fresh id for every share.
        assertFalse(ShareImage.newShareId().equals(ShareImage.newShareId()));
        assertTrue(ShareImage.handOverScript(template(), SITE, JPEG, DEADLINE, "fixed-id-123").contains("id: \"fixed-id-123\""));
        assertNull(ShareImage.handOverScript(template(), SITE, JPEG, DEADLINE, "short"));
        assertNull(ShareImage.handOverScript(template(), SITE, JPEG, DEADLINE, "bad'id\"quote"));
        assertTrue(script.contains("\"https://keepwise.uk\", 1800000030000, {"));
    }

    @Test
    public void refusesEmptyOrOversizedImagesAndOddSites() throws Exception {
        String t = template();
        assertNull(ShareImage.handOverScript(t, SITE, new byte[0], DEADLINE));
        assertNull(ShareImage.handOverScript(t, SITE, null, DEADLINE));
        assertNull(ShareImage.handOverScript(t, SITE, new byte[ShareImage.MAX_BYTES + 1], DEADLINE));
        assertNull(ShareImage.handOverScript(null, SITE, JPEG, DEADLINE));
        assertNull(ShareImage.handOverScript("no placeholders", SITE, JPEG, DEADLINE));
        assertNull(ShareImage.handOverScript(t, "http://keepwise.uk", JPEG, DEADLINE));
        assertNull(ShareImage.handOverScript(t, "https://kee'pwise.uk", JPEG, DEADLINE));
        assertEquals("https://keepwise.uk", ShareImage.origin("https://keepwise.uk"));
        assertNull(ShareImage.origin("https://keepwise.uk:444"));
        assertNull(ShareImage.handOverScript(t, SITE, JPEG, 0L));
    }

    /** Q03 review: a return to the app shows a lost share's note only on Home or the checker, never over another page. */
    @Test
    public void aLostSharesNoteOnAReturnShowsOnlyOnHomeOrTheChecker() {
        String local = "https://localhost";
        assertTrue(ShareImage.reportsLostShareOn("https://localhost/index.html", local, SITE));
        assertTrue(ShareImage.reportsLostShareOn("https://localhost/", local, SITE));
        assertTrue(ShareImage.reportsLostShareOn("https://keepwise.uk/library/check", local, SITE));
        assertTrue(ShareImage.reportsLostShareOn("https://keepwise.uk/library/check#share-text", local, SITE));
        // Back from a picker or a system dialog on another page: the note waits for the next Home.
        assertFalse(ShareImage.reportsLostShareOn("https://keepwise.uk/account", local, SITE));
        assertFalse(ShareImage.reportsLostShareOn("https://localhost/check-in.html", local, SITE));
        assertFalse(ShareImage.reportsLostShareOn("https://localhost/index.html#share-failed", local, SITE));
        assertFalse(ShareImage.reportsLostShareOn(null, local, SITE));
    }
}
