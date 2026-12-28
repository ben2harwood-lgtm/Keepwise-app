package uk.keepwise.app;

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
    public void shareLinkMatchesEncodeURIComponent() {
        assertEquals("https://keepwise.uk/library/check#share=Hi%20Mum%2C%20send%20%C2%A3200%3F%20(now)",
            ShareLink.checkUrl("https://keepwise.uk", "  Hi Mum, send £200? (now) "));
        assertNull(ShareLink.checkUrl("https://keepwise.uk", "  "));
        assertNull(ShareLink.checkUrl("https://keepwise.uk", null));
    }

    @Test
    public void cutSharesSaySo() {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 4000; i++) s.append('a');
        assertFalse(ShareLink.checkUrl("https://keepwise.uk", "  " + s + "  ").contains("&cut"));
        String cut = ShareLink.checkUrl("https://keepwise.uk", s + "b");
        assertTrue(cut.endsWith("&cut=1"));
        assertEquals(4000, cut.length() - "https://keepwise.uk/library/check#share=".length() - "&cut=1".length());
        assertEquals("https://keepwise.uk/library/check#share=a%26cut%3D1", ShareLink.checkUrl("https://keepwise.uk", "a&cut=1"));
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
}
