package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** The native delivery rules for a waiting picture (MainActivity uses PendingShare for every decision). */
public class PendingShareTest {
    private static final String SITE = "https://keepwise.uk";
    private static final String CHECKER = "https://keepwise.uk/library/check#share-image";

    @Test
    public void deliversOnceToTheCheckerInTime() {
        PendingShare p = new PendingShare();
        p.await("A", 1_000);
        assertEquals(PendingShare.Outcome.DELIVER, p.pageFinished(CHECKER, SITE, 500));
        assertEquals("A", p.takeDeliveredScript());
        // Taken once: the picture isn't kept, even if the family stays on the checker and no other page loads.
        assertNull(p.takeDeliveredScript());
        assertFalse(p.isWaiting());
        assertEquals(PendingShare.Outcome.NOTHING, p.pageFinished(CHECKER, SITE, 600));
        assertNull(p.takeDeliveredScript());
    }

    @Test
    public void aRedirectOrOtherPageDropsIt() {
        for (String url : new String[] { "https://keepwise.uk/sign-in#share-image", "https://evil.example/library/check#share-image",
                "https://keepwise.uk/library/check", null }) {
            PendingShare p = new PendingShare();
            p.await("A", 1_000);
            assertEquals(String.valueOf(url), PendingShare.Outcome.DROPPED, p.pageFinished(url, SITE, 500));
            assertFalse(p.isWaiting());
            // The checker loading later doesn't get it either.
            assertEquals(PendingShare.Outcome.NOTHING, p.pageFinished(CHECKER, SITE, 600));
        }
    }

    @Test
    public void aLateLoadIsReportedNotDelivered() {
        PendingShare p = new PendingShare();
        p.await("A", 1_000);
        assertEquals(PendingShare.Outcome.FAILED, p.pageFinished(CHECKER, SITE, 1_001));
        assertNull(p.takeDeliveredScript());
    }

    @Test
    public void comingBackAfterTheDeadlineReportsAndDrops() {
        PendingShare p = new PendingShare();
        p.await("A", 1_000);
        assertEquals(PendingShare.Outcome.NOTHING, p.resumed(999));
        assertTrue(p.isWaiting());
        assertEquals(PendingShare.Outcome.FAILED, p.resumed(1_001));
        assertFalse(p.isWaiting());
        assertEquals(PendingShare.Outcome.NOTHING, p.pageFinished(CHECKER, SITE, 1_002));
    }

    @Test
    public void aReplacementDuringALoadWins() {
        PendingShare p = new PendingShare();
        p.await("OLD", 1_000);
        // A newer share arrives while the checker is still loading for the old one: openShared cancels, then the
        // newer picture waits for its own load.
        p.cancel();
        p.await("NEW", 2_000);
        assertEquals(PendingShare.Outcome.DELIVER, p.pageFinished(CHECKER, SITE, 500));
        assertEquals("NEW", p.takeDeliveredScript());
    }

    @Test
    public void aNewShareThatFailsLeavesNothingWaiting() {
        PendingShare p = new PendingShare();
        p.await("OLD", 1_000);
        p.cancel(); // openShared runs this before reading the new share, whatever happens to it
        assertEquals(PendingShare.Outcome.NOTHING, p.pageFinished(CHECKER, SITE, 500));
    }

    @Test
    public void cancelAndResumeNeverLeaveADeliveredPictureBehind() {
        PendingShare p = new PendingShare();
        p.await("A", 1_000);
        assertEquals(PendingShare.Outcome.DELIVER, p.pageFinished(CHECKER, SITE, 500));
        p.cancel();
        assertNull(p.takeDeliveredScript());
        p.await("B", 1_000);
        assertEquals(PendingShare.Outcome.DELIVER, p.pageFinished(CHECKER, SITE, 500));
        p.await("C", 1_000);
        assertEquals(PendingShare.Outcome.FAILED, p.resumed(1_001));
        assertNull(p.takeDeliveredScript());
    }

    /** Q02 J01-8: shared text waits for the checker opened with #share-text; a page opened for a picture never gets it. */
    @Test
    public void textGoesOnlyToTheCheckerOpenedForText() {
        PendingShare p = new PendingShare();
        p.await("T", 1_000, ShareLink.FRAGMENT);
        assertEquals(PendingShare.Outcome.DELIVER, p.pageFinished("https://keepwise.uk/library/check#share-text", SITE, 500));
        assertEquals("T", p.takeDeliveredScript());
        p.await("T", 1_000, ShareLink.FRAGMENT);
        assertEquals(PendingShare.Outcome.DROPPED, p.pageFinished(CHECKER, SITE, 500));
        p.await("A", 1_000);
        assertEquals(PendingShare.Outcome.DROPPED, p.pageFinished("https://keepwise.uk/library/check#share-text", SITE, 500));
    }
}
