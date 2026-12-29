package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PdfWriter;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintResults;
import java.security.SecureRandom;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/** J01-12, J01-13: one ticket per tap, bound to the generation it was issued in; print drawing bound the same way. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class FileTicketsTest {

    @Test
    public void aTicketIsUsedOnceAndOnlyTheNewestCounts() {
        FileTickets tickets = new FileTickets(new SecureRandom());
        String first = tickets.issue();
        assertEquals(32, first.length());
        String second = tickets.issue();
        assertNotEquals(first, second);
        assertEquals(-1, tickets.use(first));
        String third = tickets.issue();
        long operation = tickets.use(third);
        assertTrue(tickets.current(operation));
        assertEquals("used once", -1, tickets.use(third));
        assertEquals(-1, tickets.use(null));
        assertFalse(tickets.current(-1));
    }

    @Test
    public void pushStateAwayAndBackRefusesTheOldTicket() {
        FileTickets tickets = new FileTickets(new SecureRandom());
        String ticket = tickets.issue();
        // doUpdateVisitedHistory to another address, then back to the same one: the address matches again, the
        // generation doesn't.
        tickets.bump();
        tickets.bump();
        assertEquals(-1, tickets.use(ticket));
        // An operation already under way is refused the same way.
        long operation = tickets.use(tickets.issue());
        tickets.bump();
        tickets.bump();
        assertFalse(tickets.current(operation));
    }

    @Test
    public void aClockMovedBackwardsChangesNothing() {
        // The old check compared the tap time from the page with the wall-clock time of the re-lock, so a clock
        // moved backwards after a re-lock let an old tap through. Nothing here reads a clock: a re-lock moves the
        // generation, whatever any clock says, and nothing else does.
        FileTickets tickets = new FileTickets(new SecureRandom());
        String ticket = tickets.issue();
        tickets.bump(); // re-lock
        assertEquals(-1, tickets.use(ticket));
        String fresh = tickets.issue();
        assertTrue(tickets.current(tickets.use(fresh)));
    }

    @Test
    public void anOlderTicketLeavesTheNewestOneUsable() {
        // Roll-86 Q01 J01-17: two exports overlap and the older one is ready first.
        FileTickets tickets = new FileTickets(new SecureRandom());
        String older = tickets.issue();
        String newer = tickets.issue();
        assertEquals(-1, tickets.use(older));
        assertTrue(tickets.current(tickets.use(newer)));
    }

    @Test
    public void theWorkerSeesTheGenerationMove() throws Exception {
        // Roll-86 Q01 J01-12: the file worker checks again before creating and before writing.
        FileTickets tickets = new FileTickets(new SecureRandom());
        long operation = tickets.use(tickets.issue());
        boolean[] seen = new boolean[2];
        Thread before = new Thread(() -> seen[0] = tickets.stillCurrent(operation));
        before.start();
        before.join();
        tickets.bump(); // the household re-locks
        Thread after = new Thread(() -> seen[1] = tickets.stillCurrent(operation));
        after.start();
        after.join();
        assertTrue(seen[0]);
        assertFalse(seen[1]);
        assertFalse(tickets.stillCurrent(-1));
    }

    /** Stands in for the WebView's adapter: records what reached it. */
    private static final class Page extends PrintDocumentAdapter {
        int layouts;
        int writes;
        CancellationSignal writeSignal;

        @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
                CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
            layouts++;
        }

        @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancel,
                WriteResultCallback callback) {
            writes++;
            writeSignal = cancel;
        }
    }

    @Test
    public void printOnWriteAfterANavigationFails() {
        FileTickets tickets = new FileTickets(new SecureRandom());
        long operation = tickets.use(tickets.issue());
        Page page = new Page();
        BoundPrintAdapter adapter = new BoundPrintAdapter(page, tickets, operation, null);
        PrintResults.Layout layout = new PrintResults.Layout();
        adapter.onLayout(null, new PrintAttributes.Builder().build(), new CancellationSignal(), layout, null);
        assertEquals(1, page.layouts);
        tickets.bump(); // the page navigated
        PrintResults.Write write = new PrintResults.Write();
        adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, null, new CancellationSignal(), write);
        assertTrue(write.failed);
        assertEquals("the page is never drawn", 0, page.writes);
        PrintResults.Layout again = new PrintResults.Layout();
        adapter.onLayout(null, new PrintAttributes.Builder().build(), new CancellationSignal(), again, null);
        assertTrue(again.failed);
        assertEquals(1, page.layouts);
    }

    @Test
    public void aNavigationCancelsDrawingStillRunning() {
        FileTickets tickets = new FileTickets(new SecureRandom());
        long operation = tickets.use(tickets.issue());
        Page page = new Page();
        BoundPrintAdapter adapter = new BoundPrintAdapter(page, tickets, operation, null);
        CancellationSignal outer = new CancellationSignal();
        adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, null, outer, new PrintResults.Write());
        assertEquals(1, page.writes);
        assertFalse(page.writeSignal.isCanceled());
        tickets.bump();
        assertTrue(page.writeSignal.isCanceled());
        assertFalse("the print system's own signal is left alone", outer.isCanceled());
        // The print system cancelling still reaches the page too.
        long next = tickets.use(tickets.issue());
        Page other = new Page();
        CancellationSignal spooler = new CancellationSignal();
        new BoundPrintAdapter(other, tickets, next, null)
            .onWrite(new PageRange[] { PageRange.ALL_PAGES }, null, spooler, new PrintResults.Write());
        spooler.cancel();
        assertTrue(other.writeSignal.isCanceled());
    }

    /** Stands in for the WebView's adapter whose render is still under way: it answers only when told to. */
    private static final class SlowPage extends PrintDocumentAdapter {
        LayoutResultCallback layout;
        WriteResultCallback write;

        @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
                CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
            layout = callback;
        }

        @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancel,
                WriteResultCallback callback) {
            write = callback;
        }
    }

    @Test
    public void aRenderThatFinishesAfterANavigationFails() {
        FileTickets tickets = new FileTickets(new SecureRandom());
        long operation = tickets.use(tickets.issue());
        SlowPage page = new SlowPage();
        BoundPrintAdapter adapter = new BoundPrintAdapter(page, tickets, operation, null);
        PrintResults.Layout layout = new PrintResults.Layout();
        adapter.onLayout(null, new PrintAttributes.Builder().build(), new CancellationSignal(), layout, null);
        PrintResults.Write write = new PrintResults.Write();
        adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, null, new CancellationSignal(), write);
        tickets.bump(); // the page navigated while the render was under way, and the exporter didn't stop
        page.layout.onLayoutFinished(new PrintDocumentInfo.Builder("KeepWise").build(), true);
        page.write.onWriteFinished(new PageRange[] { PageRange.ALL_PAGES });
        assertTrue(layout.failed);
        assertFalse(layout.finished);
        assertTrue(write.failed);
        assertFalse("never spooled or kept", write.finished);
    }

    @Test
    public void aPdfThatFinishesAfterANavigationIsNotWritten() {
        FileTickets tickets = new FileTickets(new SecureRandom());
        long operation = tickets.use(tickets.issue());
        SlowPage page = new SlowPage();
        Boolean[] written = { null };
        PdfWriter.write(new BoundPrintAdapter(page, tickets, operation, null), new PrintAttributes.Builder().build(),
            null, new CancellationSignal(), result -> written[0] = result);
        page.layout.onLayoutFinished(new PrintDocumentInfo.Builder("KeepWise").build(), true);
        tickets.bump();
        page.write.onWriteFinished(new PageRange[] { PageRange.ALL_PAGES });
        // Not written: savePdfInto's pdfDone then closes the file with an error and deletes it.
        assertEquals(Boolean.FALSE, written[0]);
    }
}
