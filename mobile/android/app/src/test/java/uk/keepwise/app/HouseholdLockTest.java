package uk.keepwise.app;

import static org.junit.Assert.*;
import org.junit.Test;

public class HouseholdLockTest {
    @Test public void guardedPaths() {
        for (String path : new String[] {"/library", "/LiBrArY/?next=x", "//LIBRARY//household#x",
                "/%6cibrary/%68ousehold/child", "/guides/../library/household-new", "/../library%5chousehold",
                "/library%252fhousehold", "/library/other/%2e%2e/household", "/code-word",
                "/library/x/something-happened", "/Library/X/Something-Happened/?open=1", "/library/x/something-happened/record"}) {
            assertTrue(path, HouseholdLock.requiresUnlock("https://keepwise.uk" + path));
        }
        for (String path : new String[] {"/", "/emergency", "/library/../emergency",
                "/library/household/../../emergency", "/library/guides", "/library/check",
                "/library-other", "/guides?next=/library", "/library/x/something-happened-other", "/library/x/other"}) {
            assertFalse(path, HouseholdLock.requiresUnlock("https://keepwise.uk" + path));
        }
        assertFalse(HouseholdLock.requiresUnlock("https://localhost/emergency.html"));
        assertFalse(HouseholdLock.requiresUnlock("https://example.org/library"));
    }

    @Test public void coldStartAndBackground() {
        HouseholdLock lock = new HouseholdLock();
        assertFalse(lock.unlocked);
        lock.unlocked = true;
        lock.leave(1000);
        lock.resume(300999);
        assertTrue(lock.unlocked);
        lock.leave(400000);
        lock.resume(700000);
        assertFalse(lock.unlocked);
    }

    @Test public void unlockAfterLongCredentialScreenIsNotUndoneOnResume() {
        HouseholdLock lock = new HouseholdLock();
        lock.leave(1000);
        lock.unlock();
        lock.resume(400000);
        assertTrue(lock.unlocked);
        lock.leave(500000);
        lock.resume(800000);
        assertFalse(lock.unlocked);
    }

    // A share or widget tap replacing a locked page: stay covered for the new page, not the stale URL (CLM-8810).
    @Test public void aNewUnprotectedPageDecidesTheLock() {
        assertTrue(HouseholdLock.awaitingNewPage(true, true, 0));
        assertTrue(HouseholdLock.awaitingNewPage(true, true, 1_999));
        assertFalse(HouseholdLock.awaitingNewPage(true, true, 2_000));
        assertFalse(HouseholdLock.awaitingNewPage(true, true, -1));
        assertFalse(HouseholdLock.awaitingNewPage(false, true, 0));
        assertFalse(HouseholdLock.awaitingNewPage(true, false, 0));
    }

    @Test public void aWidgetPageThatNeverArrivesEndsAtHomeNotTheLock() {
        assertEquals(HouseholdLock.WidgetWait.SHOW, HouseholdLock.widgetWait(true, 1));
        assertEquals(HouseholdLock.WidgetWait.SHOW, HouseholdLock.widgetWait(true, HouseholdLock.WIDGET_LOAD_ATTEMPTS));
        assertEquals(HouseholdLock.WidgetWait.RETRY, HouseholdLock.widgetWait(false, 1));
        assertEquals(HouseholdLock.WidgetWait.RETRY, HouseholdLock.widgetWait(false, HouseholdLock.WIDGET_LOAD_ATTEMPTS - 1));
        assertEquals(HouseholdLock.WidgetWait.HOME, HouseholdLock.widgetWait(false, HouseholdLock.WIDGET_LOAD_ATTEMPTS));
    }

    @Test public void fragmentOnlyChangesAreTheSameDocument() {
        assertTrue(HouseholdLock.sameDocument("https://localhost/lock.html", "https://localhost/lock.html#card"));
        assertTrue(HouseholdLock.sameDocument("https://localhost/lock.html#card", "https://localhost/lock.html#card"));
        assertFalse(HouseholdLock.sameDocument("https://keepwise.uk/library/household", "https://localhost/emergency.html"));
        assertFalse(HouseholdLock.sameDocument("https://localhost/index.html", "https://localhost/lock.html#card"));
        assertFalse(HouseholdLock.sameDocument(null, "https://localhost/lock.html#card"));
        assertFalse(HouseholdLock.sameDocument("https://localhost/lock.html", null));
    }

    @Test public void fiveMinutesInFrontWithNoTouchReLocks() {
        HouseholdLock lock = new HouseholdLock();
        assertFalse("locked: nothing to re-lock", lock.idle(1_000_000));
        lock.unlock();
        lock.touched(0);
        assertFalse(lock.idle(299_999));
        lock.touched(200_000);
        assertFalse("a touch starts the five minutes again", lock.idle(499_999));
        assertTrue(lock.idle(500_000));
        assertFalse(lock.unlocked);
    }

    @Test public void idleTimeStartsAgainOnReturn() {
        HouseholdLock lock = new HouseholdLock();
        lock.unlock();
        lock.touched(0);
        lock.leave(200_000);
        lock.resume(400_000); // four minutes before leaving and away: not idle in front
        assertTrue(lock.unlocked);
        assertFalse(lock.idle(699_999));
        assertTrue(lock.idle(700_000));
    }
}
