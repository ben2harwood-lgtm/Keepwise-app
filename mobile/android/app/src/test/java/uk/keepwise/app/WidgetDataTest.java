package uk.keepwise.app;

import static org.junit.Assert.*;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import org.junit.Test;

public class WidgetDataTest {
    private static Set<String> keys(String... names) { return new HashSet<>(Arrays.asList(names)); }
    private static LocalDateTime at(int y, int m, int d, int h, int min) { return LocalDateTime.of(y, m, d, h, min); }

    private static final Long UNTIL = 1_830_000_000_000L;

    @Test public void acceptsOnlyTheThreeChoices() {
        assertEquals("off", WidgetData.checkIn(keys("checkIn"), "off", null));
        assertEquals("monthly", WidgetData.checkIn(keys("checkIn", "until"), "monthly", UNTIL));
        assertEquals("quarterly", WidgetData.checkIn(keys("checkIn", "until"), "quarterly", UNTIL));
        for (Object bad : new Object[] {null, "", "Monthly", " monthly", "weekly", "2027-01-01", 1, true,
                Collections.singletonList("monthly")}) {
            assertNull(String.valueOf(bad), WidgetData.checkIn(keys("checkIn"), bad, null));
            assertNull(String.valueOf(bad), WidgetData.checkIn(keys("checkIn", "until"), bad, UNTIL));
        }
    }

    @Test public void refusesAnyOtherKey() {
        assertNull(WidgetData.checkIn(null, "monthly", UNTIL));
        assertNull(WidgetData.checkIn(keys(), "monthly", UNTIL));
        assertNull(WidgetData.checkIn(keys("checkin", "until"), "monthly", UNTIL));
        assertNull(WidgetData.checkIn(keys("checkIn", "names"), "monthly", UNTIL));
        assertNull(WidgetData.checkIn(keys("checkIn", "until", "codeWord"), "monthly", UNTIL));
        // Off carries nothing else.
        assertNull(WidgetData.checkIn(keys("checkIn", "until"), "off", UNTIL));
    }

    @Test public void aReminderComesWithWhenItsScheduleEnds() {
        // J09-8: a reminder choice without a valid end of schedule is refused.
        assertNull(WidgetData.checkIn(keys("checkIn"), "monthly", null));
        for (Object bad : new Object[] {null, 0, -1L, 1.5, "1830000000000", true}) {
            assertNull(String.valueOf(bad), WidgetData.checkIn(keys("checkIn", "until"), "monthly", bad));
            assertEquals(String.valueOf(bad), -1, WidgetData.lastReminder(bad));
        }
        assertEquals(1_830_000_000_000L, WidgetData.lastReminder(1_830_000_000_000L));
        assertEquals(1_830_000_000_000L, WidgetData.lastReminder(1.83e12));
        assertEquals(7L, WidgetData.lastReminder(Integer.valueOf(7)));
    }

    @Test public void theCountStopsWhenTheScheduledRemindersRunOut() {
        LocalDateTime last = at(2027, 12, 1, 18, 0);
        // Inside the schedule: the same count as the home ring.
        assertEquals(WidgetData.daysUntil("monthly", at(2027, 1, 15, 9, 0)),
            WidgetData.daysUntil("monthly", at(2027, 1, 15, 9, 0), last));
        assertEquals(1, WidgetData.daysUntil("monthly", at(2027, 11, 30, 9, 0), last));
        // The last scheduled reminder itself still counts; after it, nothing is scheduled, so no count.
        assertEquals(0, WidgetData.daysUntil("monthly", at(2027, 12, 1, 9, 0), last));
        assertEquals(-1, WidgetData.daysUntil("monthly", at(2027, 12, 1, 19, 0), last));
        assertEquals(-1, WidgetData.daysUntil("quarterly", at(2028, 3, 2, 9, 0), last));
        // No known schedule: no count.
        assertEquals(-1, WidgetData.daysUntil("monthly", at(2027, 1, 15, 9, 0), null));
        assertEquals(-1, WidgetData.daysUntil("off", at(2027, 1, 15, 9, 0), last));
    }

    @Test public void storedValuesFailToOff() {
        assertEquals("monthly", WidgetData.stored("monthly"));
        assertEquals("quarterly", WidgetData.stored("quarterly"));
        assertEquals("off", WidgetData.stored(null));
        assertEquals("off", WidgetData.stored("tampered"));
    }

    @Test public void offHasNoDays() {
        assertEquals(-1, WidgetData.daysUntil("off", at(2027, 1, 10, 9, 0)));
        assertEquals(-1, WidgetData.daysUntil(null, at(2027, 1, 10, 9, 0)));
        assertEquals(-1, WidgetData.daysUntil("monthly", null));
    }

    @Test public void monthlyCountsToSixPmOnTheFirst() {
        assertEquals(10, WidgetData.daysUntil("monthly", at(2026, 12, 22, 9, 0)));
        // On the 1st before 6pm the reminder is today; from 6pm it is next month's.
        assertEquals(0, WidgetData.daysUntil("monthly", at(2027, 1, 1, 17, 59)));
        assertEquals(31, WidgetData.daysUntil("monthly", at(2027, 1, 1, 18, 0)));
        // February in a leap year, and across the clocks going forward (calendar days, not hours).
        assertEquals(1, WidgetData.daysUntil("monthly", at(2028, 2, 29, 23, 59)));
        assertEquals(6, WidgetData.daysUntil("monthly", at(2027, 3, 26, 12, 0)));
    }

    @Test public void quarterlyLandsInJanuaryAprilJulyOctober() {
        assertEquals(10, WidgetData.daysUntil("quarterly", at(2026, 12, 22, 9, 0)));
        assertEquals(90, WidgetData.daysUntil("quarterly", at(2027, 1, 1, 18, 0)));
        assertEquals(59, WidgetData.daysUntil("quarterly", at(2027, 2, 1, 12, 0)));
        assertEquals(0, WidgetData.daysUntil("quarterly", at(2027, 7, 1, 8, 0)));
        assertEquals(92, WidgetData.daysUntil("quarterly", at(2027, 7, 1, 18, 30)));
        assertEquals(1, WidgetData.daysUntil("quarterly", at(2027, 9, 30, 23, 0)));
    }

    @Test public void eachWidgetOpensOneFixedPage() {
        assertEquals("emergency.html", WidgetData.page("contact"));
        assertEquals("check-in.html", WidgetData.page("checkin"));
        assertEquals("lock.html#card", WidgetData.page("codeword"));
        for (String bad : new String[] {null, "", "CONTACT", "https://keepwise.uk/code-word", "../index.html"}) {
            assertNull(String.valueOf(bad), WidgetData.page(bad));
        }
    }

    @Test public void theWidgetHandOffIsGoodOnlyBriefly() {
        assertTrue(WidgetData.freshHandOff(0));
        assertTrue(WidgetData.freshHandOff(WidgetData.HAND_OFF_MS - 1));
        assertFalse(WidgetData.freshHandOff(WidgetData.HAND_OFF_MS));
        assertFalse(WidgetData.freshHandOff(-1));
    }

    @Test public void aStoredValueOfAnotherTypeIsOffNotACrash() {
        assertEquals(WidgetData.OFF, WidgetData.stored(Integer.valueOf(3)));
        assertEquals(WidgetData.OFF, WidgetData.stored(Boolean.TRUE));
        assertEquals(WidgetData.OFF, WidgetData.stored(Long.valueOf(1L)));
        assertEquals(WidgetData.OFF, WidgetData.stored(Collections.singleton("monthly")));
        assertEquals("quarterly", WidgetData.stored((Object) "quarterly"));
    }

    @org.junit.Test
    public void theCountShowsOnlyWhereItCannotBeOnALockScreenOrHub() {
        int home = WidgetData.HOME_SCREEN;
        // Android 16+: not_keyguard. Before 14: no lock-screen widgets.
        org.junit.Assert.assertTrue(WidgetData.countSafe(36, 900, home));
        org.junit.Assert.assertTrue(WidgetData.countSafe(33, 900, home));
        // Android 14 and 15: phones yes; tablets (hub) and unknown sizes no.
        org.junit.Assert.assertTrue(WidgetData.countSafe(35, 411, home));
        org.junit.Assert.assertFalse(WidgetData.countSafe(35, 800, home));
        org.junit.Assert.assertFalse(WidgetData.countSafe(34, 0, home));
        // A host that says lock screen, or doesn't say: never.
        org.junit.Assert.assertFalse(WidgetData.countSafe(36, 411, WidgetData.KEYGUARD));
        org.junit.Assert.assertFalse(WidgetData.countSafe(36, 411, home | WidgetData.KEYGUARD));
        org.junit.Assert.assertFalse(WidgetData.countSafe(36, 411, -1));
        org.junit.Assert.assertFalse(WidgetData.countSafe(36, 411, 0));
    }

    @Test
    public void anAccountChangeKeepsOnlyEmergencyHelp() {
        String local = "https://localhost";
        assertTrue(WidgetData.keptOnAccountChange(local, local + "/emergency.html"));
        assertFalse(WidgetData.keptOnAccountChange(local, local + "/check-in.html"));
        assertFalse(WidgetData.keptOnAccountChange(local, local + "/lock.html#card"));
        assertFalse(WidgetData.keptOnAccountChange(local, "https://keepwise.uk/emergency.html"));
        assertFalse(WidgetData.keptOnAccountChange(local, local + "/emergency.html#x"));
        assertFalse(WidgetData.keptOnAccountChange(local, null));
        assertFalse(WidgetData.keptOnAccountChange(null, "/emergency.html"));
    }
}
