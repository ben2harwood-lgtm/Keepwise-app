package uk.keepwise.app;

/**
 * J01-3: a reminder tap gets the same ordering as a shared picture. Capacitor keeps a notification event until a page
 * listens for it, so a tap can reach the page long after it happened. It may open check-in only if nothing newer has
 * happened since: a share, a widget tap or emergency help drops it. Used once. Plain Java, so it tests on the JVM.
 */
final class ReminderTaps {
    private static int turn;
    private static int ticket;

    private ReminderTaps() {}

    /** A notification tap has reached the app (MainActivity, before Capacitor passes it on). */
    static synchronized void tapped() { ticket = ++turn; }

    /** Something newer replaces the page: a share, a widget tap or emergency help. A waiting reminder tap is dropped. */
    static synchronized void superseded() { turn++; }

    /** A reminder tap is still on its way to check-in (nothing newer since). */
    static synchronized boolean pending() { return ticket != 0 && ticket == turn; }

    /** StoreRules.openCheckIn: true only for the latest reminder tap, with nothing newer since. Used once. */
    static synchronized boolean take() {
        boolean current = ticket != 0 && ticket == turn;
        ticket = 0;
        return current;
    }
}
