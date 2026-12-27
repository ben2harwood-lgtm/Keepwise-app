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

    @Test public void acceptsOnlyTheThreeChoices() {
        assertEquals("off", WidgetData.checkIn(keys("checkIn"), "off"));
        assertEquals("monthly", WidgetData.checkIn(keys("checkIn"), "monthly"));
        assertEquals("quarterly", WidgetData.checkIn(keys("checkIn"), "quarterly"));
        for (Object bad : new Object[] {null, "", "Monthly", " monthly", "weekly", "2027-01-01", 1, true,
                Collections.singletonList("monthly")}) {
            assertNull(String.valueOf(bad), WidgetData.checkIn(keys("checkIn"), bad));
        }
    }

    @Test public void refusesAnyOtherKey() {
        assertNull(WidgetData.checkIn(null, "monthly"));
        assertNull(WidgetData.checkIn(keys(), "monthly"));
        assertNull(WidgetData.checkIn(keys("checkin"), "monthly"));
        assertNull(WidgetData.checkIn(keys("checkIn", "names"), "monthly"));
        assertNull(WidgetData.checkIn(keys("checkIn", "codeWord"), "monthly"));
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
}
