package uk.keepwise.app;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Set;

/**
 * A5 Home Screen widgets: what they may hold and where a tap goes. Plain Java (no Android), so it tests on the JVM.
 *
 * The widgets hold one value: the check-in reminder choice the app home already keeps on this phone ("off",
 * "monthly" or "quarterly"). No names, no numbers, no code word, nothing from the household plan.
 */
final class WidgetData {
    static final String OFF = "off";
    static final String KEY = "checkIn";

    /** The intent a widget tap sends to MainActivity, and which widget it came from. */
    static final String ACTION = "uk.keepwise.app.OPEN_FROM_WIDGET";
    static final String EXTRA = "uk.keepwise.app.widget";
    static final String CONTACT = "contact";
    static final String CHECK_IN = "checkin";
    static final String CODE_WORD = "codeword";

    private WidgetData() {}

    private static boolean isChoice(Object value) {
        return OFF.equals(value) || "monthly".equals(value) || "quarterly".equals(value);
    }

    /** Widgets.update({ checkIn }): exactly one key, checkIn, and one of the three choices. Anything else: null. */
    static String checkIn(Set<String> keys, Object value) {
        if (keys == null || keys.size() != 1 || !keys.contains(KEY)) return null;
        return value instanceof String && isChoice(value) ? (String) value : null;
    }

    /**
     * What was stored, read back. Anything unexpected counts as off, including a value that isn't a string at all
     * (J09-7: read raw, so a malformed preference can't throw before it gets here).
     */
    static String stored(Object value) {
        return isChoice(value) ? (String) value : OFF;
    }

    /**
     * Calendar days until the next check-in reminder, -1 when off. The same dates as www/logic.js reminderDates and
     * reminderProgress: 6pm on the 1st of the month; quarterly only in January, April, July and October.
     */
    static int daysUntil(String choice, LocalDateTime now) {
        int step = "monthly".equals(choice) ? 1 : "quarterly".equals(choice) ? 3 : 0;
        if (step == 0 || now == null) return -1;
        LocalDateTime due = now.toLocalDate().withDayOfMonth(1).atTime(18, 0);
        if (!due.isAfter(now)) due = due.plusMonths(1);
        while (step == 3 && (due.getMonthValue() - 1) % 3 != 0) due = due.plusMonths(1);
        return (int) ChronoUnit.DAYS.between(now.toLocalDate(), due.toLocalDate());
    }

    /** J09-5: how long WidgetTapActivity's in-process hand-off stays good for MainActivity to pick up. */
    static final long HAND_OFF_MS = 10_000;

    static boolean freshHandOff(long ageMs) {
        return ageMs >= 0 && ageMs < HAND_OFF_MS;
    }

    /** The bundled page each widget opens. Fixed here; nothing in the intent chooses a page. Unknown: null. */
    static String page(String widget) {
        if (CONTACT.equals(widget)) return "emergency.html";
        if (CHECK_IN.equals(widget)) return "check-in.html";
        // The code word card is on the lock screen page and shows only after the device unlock (A3).
        if (CODE_WORD.equals(widget)) return "lock.html#card";
        return null;
    }
}
