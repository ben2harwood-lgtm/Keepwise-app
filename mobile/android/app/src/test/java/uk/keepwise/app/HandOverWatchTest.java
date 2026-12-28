package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Q03 J01-7 (second reading): a full page load while the page still has the hand-over is a failure. */
public class HandOverWatchTest {
    @Test
    public void aPageLoadWhileTheHandOverWaitsEndsItWithTheNote() {
        HandOverWatch watch = new HandOverWatch();
        assertEquals(HandOverWatch.Step.STOP, watch.navigationStarted(1));
        watch.start(1, 11_000);
        assertEquals(HandOverWatch.Step.KEEP, watch.answer(1, "\"waiting\"", 0));
        assertEquals(HandOverWatch.Step.KEEP, watch.answer(1, "null", 0));
        assertEquals("a newer share's load is not this one's", HandOverWatch.Step.STOP, watch.navigationStarted(2));
        assertEquals(HandOverWatch.Step.NOTE, watch.navigationStarted(1));
        assertFalse(watch.watching(1));
        assertEquals(HandOverWatch.Step.STOP, watch.navigationStarted(1));
    }

    @Test
    public void theWatchEndsWhenThePageAnswers() {
        HandOverWatch watch = new HandOverWatch();
        watch.start(1, 11_000);
        assertEquals(HandOverWatch.Step.NOTE, watch.answer(1, "\"failed\"", 0));
        assertEquals(HandOverWatch.Step.STOP, watch.answer(1, "\"failed\"", 0));
        for (String done : new String[] {"\"delivered\"", "\"gave-up\"", "\"cancelled\"", "\"reported\""}) {
            watch.start(1, 11_000);
            assertEquals(HandOverWatch.Step.STOP, watch.answer(1, done, 0));
            assertEquals(HandOverWatch.Step.STOP, watch.navigationStarted(1));
        }
        watch.start(1, 11_000);
        assertTrue(watch.watching(1));
        assertEquals(HandOverWatch.Step.STOP, watch.answer(1, "\"waiting\"", 11_001));
        watch.start(1, 11_000);
        watch.stop();
        assertEquals(HandOverWatch.Step.STOP, watch.navigationStarted(1));
    }

    @Test
    public void textHasItsOwnNoteOnlyWhileSharesAreOpen() {
        assertEquals("share-text-failed", ShareHold.failureNote(true, true));
        assertEquals("share-failed", ShareHold.failureNote(true, false));
        assertEquals("share-failed", ShareHold.failureNote(false, true));
        assertEquals("share-failed", ShareHold.failureNote(false, false));
    }
}
