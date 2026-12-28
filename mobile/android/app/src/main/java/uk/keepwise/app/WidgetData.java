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
    /** J09-8: when the last reminder actually scheduled on this phone is due (ms since 1970). */
    static final String UNTIL = "until";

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

    /**
     * Widgets.update: { checkIn: "off" }, or { checkIn: "monthly" or "quarterly", until: when the last reminder
     * actually scheduled is due } (J09-8). Exactly those keys. Anything else: null.
     */
    static String checkIn(Set<String> keys, Object value, Object until) {
        if (keys == null || !keys.contains(KEY) || !(value instanceof String) || !isChoice(value)) return null;
        if (OFF.equals(value)) return keys.size() == 1 ? OFF : null;
        return keys.size() == 2 && keys.contains(UNTIL) && lastReminder(until) > 0 ? (String) value : null;
    }

    /** J09-8: the last scheduled reminder's time in ms, or -1 unless it is a positive whole number. */
    static long lastReminder(Object until) {
        if (!(until instanceof Number)) return -1;
        long whole = ((Number) until).longValue();
        return whole > 0 && ((Number) until).doubleValue() == (double) whole ? whole : -1;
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
        LocalDateTime due = nextDue(choice, now);
        return due == null ? -1 : (int) ChronoUnit.DAYS.between(now.toLocalDate(), due.toLocalDate());
    }

    /**
     * J09-8: as daysUntil, but only while that reminder is one actually scheduled: none known (null), or the next
     * date is after the last scheduled reminder, and there is no count (-1). The app home schedules 12 monthly or
     * 8 quarterly reminders and tops them up when it opens; the widget never counts past them.
     */
    static int daysUntil(String choice, LocalDateTime now, LocalDateTime lastReminder) {
        LocalDateTime due = nextDue(choice, now);
        if (due == null || lastReminder == null || due.isAfter(lastReminder)) return -1;
        return (int) ChronoUnit.DAYS.between(now.toLocalDate(), due.toLocalDate());
    }

    private static LocalDateTime nextDue(String choice, LocalDateTime now) {
        int step = "monthly".equals(choice) ? 1 : "quarterly".equals(choice) ? 3 : 0;
        if (step == 0 || now == null) return null;
        LocalDateTime due = now.toLocalDate().withDayOfMonth(1).atTime(18, 0);
        if (!due.isAfter(now)) due = due.plusMonths(1);
        while (step == 3 && (due.getMonthValue() - 1) % 3 != 0) due = due.plusMonths(1);
        return due;
    }

    /**
     * J01-11: whether the check-in count may show. Only on a host that says Home Screen and not lock screen, and only
     * where the widget certainly can't be on a lock screen or hub:
     * - Android 16 and later (API 36): the widget's res/xml-v36 info says not_keyguard.
     * - Android 14 and 15 (API 34, 35): tablets can have the hub (Pixel Tablet and the like), so no tablet
     *   (smallest width 600dp or more, or unknown) gets the count. Phones have no lock-screen widgets there.
     * - Before Android 14: no lock-screen widgets (keyguard widgets went in Android 5).
     */
    static boolean countSafe(int sdk, int smallestWidthDp, int hostCategory) {
        boolean home = hostCategory >= 0 && (hostCategory & HOME_SCREEN) != 0 && (hostCategory & KEYGUARD) == 0;
        if (!home) return false;
        if (sdk >= 36) return true;
        if (sdk >= 34) return smallestWidthDp > 0 && smallestWidthDp < 600;
        return true;
    }

    // AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN and WIDGET_CATEGORY_KEYGUARD, here so this tests on the JVM.
    static final int HOME_SCREEN = 1;
    static final int KEYGUARD = 2;

    /** J09-5: how long WidgetTapActivity's in-process hand-off stays good for MainActivity to pick up. */
    static final long HAND_OFF_MS = 10_000;

    static boolean freshHandOff(long ageMs) {
        return ageMs >= 0 && ageMs < HAND_OFF_MS;
    }

    /** J01-1: Who to contact. WidgetTapActivity opens it in its own screen (EmergencyActivity), not the main web view. */
    static final String CONTACT_PAGE = "emergency.html";

    /**
     * Q02 J01-1: whether a widget page still on its way (the app's own address, local + "/" + page) is kept on an
     * account change: only Who to contact (emergency help). The code word and check-in pages are dropped.
     */
    static boolean keptOnAccountChange(String local, String target) {
        return local != null && target != null && target.equals(local + "/" + CONTACT_PAGE);
    }

    /** The bundled page each widget opens. Fixed here; nothing in the intent chooses a page. Unknown: null. */
    static String page(String widget) {
        if (CONTACT.equals(widget)) return CONTACT_PAGE;
        if (CHECK_IN.equals(widget)) return "check-in.html";
        // The code word card is on the lock screen page and shows only after the device unlock (A3).
        if (CODE_WORD.equals(widget)) return "lock.html#card";
        return null;
    }
}
