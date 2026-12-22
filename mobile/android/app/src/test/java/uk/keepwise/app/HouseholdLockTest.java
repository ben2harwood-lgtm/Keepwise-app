package uk.keepwise.app;

import static org.junit.Assert.*;
import org.junit.Test;

public class HouseholdLockTest {
    @Test public void guardedPaths() {
        for (String path : new String[] {"/library", "/LiBrArY/?next=x", "//LIBRARY//household#x",
                "/%6cibrary/%68ousehold/child", "/guides/../library/household-new", "/../library%5chousehold",
                "/library%252fhousehold", "/library/other/%2e%2e/household", "/code-word"}) {
            assertTrue(path, HouseholdLock.requiresUnlock("https://keepwise.uk" + path));
        }
        for (String path : new String[] {"/", "/emergency", "/library/../emergency",
                "/library/household/../../emergency", "/library/guides", "/library/check",
                "/library-other", "/guides?next=/library"}) {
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
}
