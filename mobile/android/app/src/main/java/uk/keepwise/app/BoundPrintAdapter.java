package uk.keepwise.app;

import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.BoundCallbacks;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;

/**
 * J01-13: the WebView's print adapter, bound to the generation its ticket was used in. The WebView draws the live page
 * when it is asked to lay out or write, so both are refused once the page, the lock or the account has moved on,
 * drawing still running is cancelled when it moves (FileTickets.bind), and a layout or write that finishes after a
 * move is reported as failed (BoundCallbacks), since the exporter may not stop. Used for print and Save as PDF.
 * Main thread.
 */
final class BoundPrintAdapter extends PrintDocumentAdapter {
    private final PrintDocumentAdapter inner;
    private final FileTickets tickets;
    private final long generation;
    private final Runnable finished;

    BoundPrintAdapter(PrintDocumentAdapter inner, FileTickets tickets, long generation, Runnable finished) {
        this.inner = inner;
        this.tickets = tickets;
        this.generation = generation;
        this.finished = finished;
    }

    @Override public void onStart() {
        inner.onStart();
    }

    @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
            CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
        if (!tickets.current(generation)) {
            callback.onLayoutFailed(null);
            return;
        }
        inner.onLayout(oldAttributes, newAttributes, tickets.bind(cancel),
            BoundCallbacks.layout(callback, () -> tickets.current(generation)), extras);
    }

    @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancel,
            WriteResultCallback callback) {
        if (!tickets.current(generation)) {
            callback.onWriteFailed(null);
            return;
        }
        inner.onWrite(pages, destination, tickets.bind(cancel),
            BoundCallbacks.write(callback, () -> tickets.current(generation)));
    }

    @Override public void onFinish() {
        inner.onFinish();
        if (finished != null) finished.run();
    }
}
