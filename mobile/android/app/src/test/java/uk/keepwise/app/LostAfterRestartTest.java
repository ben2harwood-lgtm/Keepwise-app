package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.HashMap;
import java.util.Map;
import org.junit.Test;

public class LostAfterRestartTest {
    private final Map<String, String> values = new HashMap<>();
    private final LostAfterRestart restart = new LostAfterRestart(new LostAfterRestart.Store() {
        @Override public String get(String key) { return values.get(key); }
        @Override public void put(String key, String value) { values.put(key, value); }
        @Override public void remove(String key) { values.remove(key); }
    });

    @Test
    public void aHandOverStillUnderWayAtTheNextStartIsReportedOnce() {
        restart.started(true, 7, 1_000L);
        assertTrue(restart.takeLeftOver(7, 61_000L).text);
        assertNull("once", restart.takeLeftOver(7, 62_000L));
        restart.started(false, 7, 1_000L);
        assertFalse(restart.takeLeftOver(7, 61_000L).text);
    }

    @Test
    public void aLeftOverKeptWaitingIsCheckedForAgeAgain() {
        restart.started(true, 7, 1_000L);
        LostAfterRestart.Left left = restart.takeLeftOver(7, 61_000L);
        assertTrue(left.fresh(1_000L + LostAfterRestart.MAX_AGE_MS));
        assertFalse(left.fresh(1_000L + LostAfterRestart.MAX_AGE_MS + 1));
    }

    @Test
    public void aHandOverThatEndedLeavesNothing() {
        restart.started(true, 7, 1_000L);
        restart.ended();
        assertNull(restart.takeLeftOver(7, 1_000L));
    }

    @Test
    public void anotherBootOrAnHourLaterDropsIt() {
        restart.started(true, 7, 1_000L);
        assertNull("too old", restart.takeLeftOver(7, 1_000L + LostAfterRestart.MAX_AGE_MS + 1));
        restart.started(true, 7, 1_000L);
        assertNull("the phone restarted", restart.takeLeftOver(8, 2_000L));
        restart.started(true, -1, 1_000L);
        assertNull("no boot count", restart.takeLeftOver(-1, 2_000L));
        restart.started(true, 7, 1_000L);
        assertNull("earlier than it started", restart.takeLeftOver(7, 999L));
    }

    @Test
    public void onlyTheKindAndTheTimeAreKept() {
        restart.started(true, 7, 1_000L);
        assertEquals(1, values.size());
        assertEquals("1|7|1000", values.get(LostAfterRestart.KEY));
        values.put(LostAfterRestart.KEY, "damaged");
        assertNull(restart.takeLeftOver(7, 1_000L));
    }

    @Test
    public void theNoteStaysOffUntilItsWordsAreApproved() {
        assertFalse(LostAfterRestart.APPROVED);
        assertEquals("share-lost", LostAfterRestart.NOTE);
    }
}
