package uk.keepwise.app;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** J01-3: a reminder tap opens check-in once, and never after a newer share, widget tap or emergency help. */
public class ReminderTapsTest {
    @Test
    public void aReminderTapOpensCheckInOnce() {
        ReminderTaps.tapped();
        assertTrue(ReminderTaps.take());
        assertFalse(ReminderTaps.take());
    }

    @Test
    public void nothingOpensWithoutATap() {
        ReminderTaps.take();
        assertFalse(ReminderTaps.take());
    }

    @Test
    public void aQueuedTapIsDroppedOnceEmergencyHelpOpens() {
        ReminderTaps.tapped();
        ReminderTaps.superseded();
        assertFalse(ReminderTaps.take());
    }

    @Test
    public void aTapIsPendingUntilTakenOrSuperseded() {
        ReminderTaps.take();
        assertFalse(ReminderTaps.pending());
        ReminderTaps.tapped();
        assertTrue(ReminderTaps.pending());
        ReminderTaps.take();
        assertFalse(ReminderTaps.pending());
        ReminderTaps.tapped();
        ReminderTaps.superseded();
        assertFalse(ReminderTaps.pending());
    }

    @Test
    public void aNewerTapAfterEmergencyHelpStillOpens() {
        ReminderTaps.tapped();
        ReminderTaps.superseded();
        ReminderTaps.tapped();
        assertTrue(ReminderTaps.take());
    }
}
