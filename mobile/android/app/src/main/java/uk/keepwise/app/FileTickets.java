package uk.keepwise.app;

import android.os.CancellationSignal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;

/**
 * J01-12, J01-13: one native ticket per tap for save, Save as PDF and print. The generation only ever goes up: it moves
 * on every main-frame page load (a reload of the same address too), every same-document address change, a re-lock or
 * the lock screen coming up, an account change and the app going to the background. A ticket is 128 random bits tied
 * to the generation it was issued in; only the newest is kept, and each is used once. No clock is involved, so a clock
 * moved backwards (or forwards) changes nothing. Main thread only.
 */
final class FileTickets {
    private final SecureRandom random;
    private long generation;
    private String ticket;
    private long ticketGeneration;
    // Print or PDF drawing still running for the current generation: cancelled when it moves.
    private final List<CancellationSignal> drawing = new ArrayList<>();

    FileTickets(SecureRandom random) {
        this.random = random;
    }

    long generation() {
        return generation;
    }

    /** The page, the lock or the account moved on: every ticket and every operation started before now is refused. */
    void bump() {
        generation++;
        ticket = null;
        List<CancellationSignal> running = new ArrayList<>(drawing);
        drawing.clear();
        for (CancellationSignal signal : running) signal.cancel();
    }

    /** A new ticket for the page on screen now. Any older ticket is dropped. */
    String issue() {
        byte[] bits = new byte[16];
        random.nextBytes(bits);
        StringBuilder hex = new StringBuilder(32);
        for (byte b : bits) {
            hex.append(Character.forDigit((b >> 4) & 0xf, 16)).append(Character.forDigit(b & 0xf, 16));
        }
        ticket = hex.toString();
        ticketGeneration = generation;
        return ticket;
    }

    /**
     * Uses the newest ticket, once (a wrong one uses it up too): the generation the operation belongs to, or -1 if it
     * isn't the newest ticket or the generation has moved since it was issued.
     */
    long use(String presented) {
        String newest = ticket;
        ticket = null;
        if (newest == null || presented == null || ticketGeneration != generation) return -1;
        boolean same = MessageDigest.isEqual(newest.getBytes(StandardCharsets.UTF_8),
            presented.getBytes(StandardCharsets.UTF_8));
        return same ? generation : -1;
    }

    /** The operation belongs to the generation now on screen. */
    boolean current(long operation) {
        return operation >= 0 && operation == generation;
    }

    /**
     * A signal for drawing that belongs to the current generation: cancelled when the outer one is, and when the
     * generation moves.
     */
    CancellationSignal bind(CancellationSignal outer) {
        CancellationSignal own = new CancellationSignal();
        drawing.removeIf(CancellationSignal::isCanceled);
        drawing.add(own);
        if (outer != null) outer.setOnCancelListener(own::cancel);
        return own;
    }
}
