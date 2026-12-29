package uk.keepwise.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class StoreRulesTest {

    @Test
    public void deletionInApp() {
        assertFalse(StoreRules.isBlocked("https://keepwise.uk/account/delete"));
        assertFalse(StoreRules.isBlocked("https://keepwise.uk/auth/delete-account"));
        assertFalse(StoreRules.isBlocked("https://keepwise.uk/auth/%64elete-account/"));
        // J01-2: every step of the deletion journey opens (confirmation, cancel, done, the POST's children).
        String[] journey = {
            "/account/delete/confirm", "/account/delete/cancel", "/account/delete/done", "/Account/Delete/Done/",
            "/auth/delete-account/confirm", "/auth/delete-account/cancel", "/auth/%64elete-account/done",
        };
        for (String path : journey) assertFalse(path, StoreRules.isBlocked("https://keepwise.uk" + path));
        // A deletion address never becomes a way round the buying block.
        String[] escapes = {
            "/account/delete/../../pricing", "/auth/delete-account/../../checkout/system", "/account/delete/%2e%2e/%2e%2e/gift",
        };
        for (String path : escapes) assertTrue(path, StoreRules.isBlocked("https://keepwise.uk" + path));
        assertTrue(StoreRules.isBlocked("https://keepwise.uk/gift"));
        assertFalse(StoreRules.isBlocked("https://keepwise.uk/account"));
        assertFalse(StoreRules.isBlocked("https://localhost/account-deletion.html"));
    }

    @Test
    public void blocksBuyingPathsHoweverWritten() {
        String[] blocked = {
            "https://keepwise.uk/pricing", "https://keepwise.uk/pricing/", "https://KEEPWISE.UK/Pricing",
            "https://keepwise.uk//pricing", "https://keepwise.uk/guides/../pricing", "https://keepwise.uk/%70ricing",
            "https://www.keepwise.uk/checkout/system", "https://keepwise.uk/api/billing/checkout",
            "https://keepwise.uk./checkout", "https://checkout.stripe.com/c/pay/cs_test", "https://buy.stripe.com/abc",
            "https://billing.stripe.com/p/session", "https://STRIPE.com/",
        };
        for (String url : blocked) assertTrue(url, StoreRules.isBlocked(url));
    }

    @Test
    public void letsEverythingElseThrough() {
        String[] allowed = {
            "https://keepwise.uk/", "https://keepwise.uk/guides/first-iphone", "https://keepwise.uk/library/check#share=hi",
            "https://keepwise.uk/pricing-guide-for-scams", "https://keepwise.uk/account", "https://www.ceop.police.uk/ceop-reporting/",
            "https://localhost/index.html", "tel:999",
        };
        for (String url : allowed) assertFalse(url, StoreRules.isBlocked(url));
    }

    @Test
    public void sharedTextIsCutToTheAgreedLengthAndSaysSo() {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 4000; i++) s.append('a');
        assertFalse(ShareLink.isCut("  " + s + "  "));
        assertTrue(ShareLink.isCut(s + "b"));
        assertEquals(4000, ShareLink.clean(s + "b").length());
        assertNull(ShareLink.clean("  "));
        assertNull(ShareLink.clean(null));
    }

    @Test
    public void shareLinkNeverSplitsAnEmoji() {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 3999; i++) s.append('a');
        s.append("😀"); // 4,001 units: the cut would land inside the emoji
        String clean = ShareLink.clean(s.toString());
        assertEquals(3999, clean.length());
    }

    @Test
    public void acceptsPlainTextWithParameters() {
        assertTrue(ShareLink.isPlainText("text/plain"));
        assertTrue(ShareLink.isPlainText("text/plain; charset=utf-8"));
        assertTrue(ShareLink.isPlainText("TEXT/PLAIN"));
        assertFalse(ShareLink.isPlainText("image/png"));
        assertFalse(ShareLink.isPlainText(null));
    }

    /** J01-7: the addresses history.pushState can show without a load, as doUpdateVisitedHistory sees them. */
    @Test
    public void pushStateToPricingIsBlocked() {
        for (String address : new String[] {"https://keepwise.uk/pricing", "https://keepwise.uk/pricing?plan=family#top",
                "https://www.keepwise.uk/PRICING/", "https://keepwise.uk/library/../pricing"}) {
            assertTrue(address, StoreRules.isBlocked(address));
        }
        assertFalse(StoreRules.isBlocked("https://keepwise.uk/library?from=pricing"));
    }

    /** N6: only the KeepWise site over https counts as a site load. */
    @Test
    public void siteLoadsAreOnlyKeepWisePagesOverHttps() {
        assertTrue(StoreRules.isSite("https://keepwise.uk/library"));
        assertTrue(StoreRules.isSite("https://WWW.keepwise.uk./guides"));
        assertFalse(StoreRules.isSite("http://keepwise.uk/library"));
        assertFalse(StoreRules.isSite("https://example.com/"));
        assertFalse(StoreRules.isSite("https://localhost/index.html"));
        assertFalse(StoreRules.isSite("not a url"));
        assertFalse(StoreRules.isSite(null));
    }

    // A8: save sheet rules (mirrored by FileRulesTests on iOS).

    @Test
    public void fileNamesAndTypesThatAreAllowed() {
        assertEquals("text/plain", StoreRules.fileMimeType("KeepWise recovery code.txt", "text/plain"));
        assertEquals("text/plain", StoreRules.fileMimeType("notes.txt", "text/plain;charset=utf-8"));
        assertEquals("text/calendar", StoreRules.fileMimeType("reminders.ics", "text/calendar"));
        assertEquals("application/json", StoreRules.fileMimeType("household-backup_2026-12-22.json", "application/json"));
        assertEquals("image/png", StoreRules.fileMimeType("card.png", "IMAGE/PNG"));
        assertEquals("audio/wav", StoreRules.fileMimeType("code-word.wav", "audio/wav"));
        assertEquals("audio/wav", StoreRules.fileMimeType("code-word.wav", "audio/x-wav"));
        assertEquals("application/pdf", StoreRules.fileMimeType("plan.pdf", "application/pdf"));
        StringBuilder longest = new StringBuilder();
        for (int i = 0; i < 96; i++) longest.append('a');
        assertEquals("text/plain", StoreRules.fileMimeType(longest + ".txt", "text/plain"));
    }

    @Test
    public void fileNamesThatAreRefused() {
        StringBuilder tooLong = new StringBuilder();
        for (int i = 0; i < 97; i++) tooLong.append('a');
        String[] refused = {
            null, "", ".txt", ".hidden.txt", "a..txt", "..", "notes", "notes.", "notes.exe", "notes.TXT",
            "notes.txt.pdf", "backup.2026.json", "../notes.txt", "a/b.txt", "a\\b.txt", "caf\u00e9.txt", "notes\n.txt",
            "notes.txt ", "notes:txt.txt", "notes%2e.txt", tooLong + ".txt",
        };
        for (String name : refused) assertNull(String.valueOf(name), StoreRules.fileMimeType(name, "text/plain"));
    }

    @Test
    public void extraDotsAreRefusedEvenWithTheRightTypeForTheLastExtension() {
        // J08-12: with the matching type, only the name rule can refuse these, so a broken dot check would show.
        assertNull(StoreRules.fileMimeType("notes.txt.pdf", "application/pdf"));
        assertNull(StoreRules.fileMimeType("backup.2026.json", "application/json"));
        assertNull(StoreRules.fileMimeType("card.exe.png", "image/png"));
        assertNull(StoreRules.fileMimeType("a..txt", "text/plain"));
    }

    @Test
    public void fileTypeMustMatchTheExtension() {
        assertNull(StoreRules.fileMimeType("notes.txt", "application/json"));
        assertNull(StoreRules.fileMimeType("plan.pdf", "text/plain"));
        assertNull(StoreRules.fileMimeType("card.png", "image/jpeg"));
        assertNull(StoreRules.fileMimeType("notes.txt", "audio/x-wav"));
        assertNull(StoreRules.fileMimeType("notes.txt", ""));
        assertNull(StoreRules.fileMimeType("notes.txt", null));
        assertNull(StoreRules.fileMimeType("notes.txt", "text/plainx"));
    }

    @Test
    public void fileSizeIsCappedBeforeDecoding() {
        assertEquals(5, StoreRules.base64FileSize("aGVsbG8="));
        assertArrayEquals("hello".getBytes(java.nio.charset.StandardCharsets.US_ASCII), StoreRules.decodeFile("aGVsbG8="));
        assertEquals(1, StoreRules.base64FileSize("QQ=="));
        assertEquals(3, StoreRules.base64FileSize("QUJD"));
        // Exactly 10 MB is allowed; one byte more is refused without decoding.
        byte[] max = new byte[StoreRules.MAX_FILE_BYTES];
        String atLimit = java.util.Base64.getEncoder().encodeToString(max);
        assertEquals(StoreRules.MAX_FILE_BYTES, StoreRules.base64FileSize(atLimit));
        assertEquals(StoreRules.MAX_FILE_BYTES, StoreRules.decodeFile(atLimit).length);
        String over = java.util.Base64.getEncoder().encodeToString(new byte[StoreRules.MAX_FILE_BYTES + 1]);
        assertEquals(-1, StoreRules.base64FileSize(over));
        assertNull(StoreRules.decodeFile(over));
        StringBuilder huge = new StringBuilder();
        for (int i = 0; i < StoreRules.MAX_BASE64_CHARS + 4; i++) huge.append('A');
        assertEquals(-1, StoreRules.base64FileSize(huge.toString()));
    }

    @Test
    public void badBase64IsRefused() {
        String[] bad = { null, "", "aGVsbG8", "aGVsbG8=\n", "aGV sbG8=", "aGVs*G8=", "aGVsbG8-", "aGVsbG8_",
            "a===", "aG=sbG8=", "====", "QQ=Q" };
        for (String value : bad) {
            assertEquals(String.valueOf(value), -1, StoreRules.base64FileSize(value));
            assertNull(String.valueOf(value), StoreRules.decodeFile(value));
        }
    }

    @Test
    public void savesOnlyIntoAFolderThatCanCreateANewDocument() {
        int create = android.provider.DocumentsContract.Document.FLAG_DIR_SUPPORTS_CREATE;
        assertTrue(StoreRules.canCreateIn(create));
        assertTrue(StoreRules.canCreateIn(create | 1));
        // J01-5: a folder whose provider can't create documents, or won't say: refused, nothing written.
        assertFalse(StoreRules.canCreateIn(0));
        assertFalse(StoreRules.canCreateIn(~create));
        assertFalse(StoreRules.canCreateIn(null));
    }

    @Test
    public void savesOnlyToAGrantedDocumentFromAnotherApp() {
        java.util.Set<String> own = new java.util.HashSet<>(java.util.Arrays.asList("uk.keepwise.app.fileprovider"));
        String downloads = "com.android.providers.downloads.documents";
        assertTrue(StoreRules.isSaveTarget("content", downloads, true, true, own));
        // Not content://, not a document, no write grant, or no provider named.
        assertFalse(StoreRules.isSaveTarget("file", "", true, true, own));
        assertFalse(StoreRules.isSaveTarget("file", null, true, true, own));
        assertFalse(StoreRules.isSaveTarget("CONTENT", downloads, true, true, own));
        assertFalse(StoreRules.isSaveTarget(null, downloads, true, true, own));
        assertFalse(StoreRules.isSaveTarget("content", downloads, false, true, own));
        assertFalse(StoreRules.isSaveTarget("content", downloads, true, false, own));
        assertFalse(StoreRules.isSaveTarget("content", "", true, true, own));
        // The app's own provider: its own access would apply, whatever the picker said.
        assertFalse(StoreRules.isSaveTarget("content", "uk.keepwise.app.fileprovider", true, true, own));
        // Can't tell which providers are the app's own: refuse.
        assertFalse(StoreRules.isSaveTarget("content", downloads, true, true, null));
    }

    @Test
    public void aPrintWithNoFinalCallbackIsStillAnswered() {
        // The job has moved on (queued, printing, cancelled, failed): answer at once.
        assertTrue(StoreRules.settlePrintNow(false, 1));
        // Still only created: check again, but never for ever.
        assertFalse(StoreRules.settlePrintNow(true, 1));
        assertFalse(StoreRules.settlePrintNow(true, StoreRules.PRINT_CHECKS - 1));
        assertTrue(StoreRules.settlePrintNow(true, StoreRules.PRINT_CHECKS));
        assertTrue(StoreRules.settlePrintNow(true, StoreRules.PRINT_CHECKS + 1));
    }

    @Test
    public void onlyAServerThatIsDownCountsAsUnavailable() {
        // Roll-86 Q03 J01-17: 502, 503 and 504 for the page itself go to the bundled Home's note.
        for (int status : new int[] {500, 502, 503, 504, 520, 522, 524, 599}) assertTrue(String.valueOf(status), StoreRules.isUnavailableStatus(status));
        for (int status : new int[] {200, 301, 401, 403, 404, 409, 429, 499, 600}) assertFalse(String.valueOf(status), StoreRules.isUnavailableStatus(status));
    }

    @Test
    public void onlyPagesNotSiteAnswersCountForTheDownNote() {
        assertTrue(StoreRules.isPagePath("/"));
        assertTrue(StoreRules.isPagePath("/app/plan"));
        assertTrue(StoreRules.isPagePath("/apiary"));
        assertFalse(StoreRules.isPagePath("/api/account/membership"));
        assertFalse(StoreRules.isPagePath("/auth/callback"));
        assertFalse(StoreRules.isPagePath("/api"));
    }

    @Test
    public void onlyNetworkErrorsCountAsUnreachable() {
        assertTrue(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_HOST_LOOKUP));
        assertTrue(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_CONNECT));
        assertTrue(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_TIMEOUT));
        assertTrue(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_IO));
        assertTrue(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_FAILED_SSL_HANDSHAKE));
        assertTrue(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_PROXY_AUTHENTICATION));
        assertFalse(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_BAD_URL));
        assertFalse(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_REDIRECT_LOOP));
        assertFalse(StoreRules.isUnreachableError(android.webkit.WebViewClient.ERROR_UNSUPPORTED_SCHEME));
    }

    @Test
    public void thePreviewHostIsAddedOnlyWhenTheBuildSuppliesOne() {
        assertArrayEquals(new String[] { "keepwise.uk", "www.keepwise.uk" }, StoreRules.hosts(""));
        assertArrayEquals(new String[] { "keepwise.uk", "www.keepwise.uk" }, StoreRules.hosts(null));
        assertArrayEquals(new String[] { "keepwise.uk", "www.keepwise.uk", "preview.example" }, StoreRules.hosts("preview.example"));
    }

    // Dry run 28 Dec: the lock screen's mark follows the phone: its fingerprint or face, or a plain lock.
    @Test
    public void lockGlyph() {
        assertEquals("fingerprint", StoreRules.lockGlyph(true, true, false));
        assertEquals("face", StoreRules.lockGlyph(true, false, true));
        // Both, or neither: it isn't known which one the phone will ask for.
        assertEquals("lock", StoreRules.lockGlyph(true, true, true));
        assertEquals("lock", StoreRules.lockGlyph(true, false, false));
        // Nothing set up (or too old to tell): the screen lock unlocks, so no finger or face is drawn.
        assertEquals("lock", StoreRules.lockGlyph(false, true, false));
        assertEquals("lock", StoreRules.lockGlyph(false, false, true));
    }
}
