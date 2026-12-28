package android.print;

import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * J01-4: writes a print adapter's whole document (the WebView's own PDF of the page) into a file descriptor, with no
 * print preview. In this package because the result callbacks' constructors aren't public in the SDK. Main thread.
 * Answers exactly once: written, failed, cancelled (through `cancel`) or thrown (the WebView's exporter throws if an
 * earlier print is still rendering) all end in one call to `done`.
 */
public final class PdfWriter {
    public interface Done {
        void finished(boolean written);
    }

    private PdfWriter() {}

    public static void write(PrintDocumentAdapter adapter, PrintAttributes attributes, ParcelFileDescriptor out,
            CancellationSignal cancel, Done done) {
        AtomicBoolean ended = new AtomicBoolean();
        try {
            adapter.onStart();
            adapter.onLayout(null, attributes, cancel, new PrintDocumentAdapter.LayoutResultCallback() {
                @Override public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                    try {
                        adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, out, cancel,
                            new PrintDocumentAdapter.WriteResultCallback() {
                                @Override public void onWriteFinished(PageRange[] pages) {
                                    end(adapter, ended, done, pages != null && pages.length > 0);
                                }
                                @Override public void onWriteFailed(CharSequence error) { end(adapter, ended, done, false); }
                                @Override public void onWriteCancelled() { end(adapter, ended, done, false); }
                            });
                    } catch (RuntimeException e) {
                        end(adapter, ended, done, false);
                    }
                }
                @Override public void onLayoutFailed(CharSequence error) { end(adapter, ended, done, false); }
                @Override public void onLayoutCancelled() { end(adapter, ended, done, false); }
            }, null);
        } catch (RuntimeException e) {
            end(adapter, ended, done, false);
        }
    }

    private static void end(PrintDocumentAdapter adapter, AtomicBoolean ended, Done done, boolean written) {
        if (!ended.compareAndSet(false, true)) return;
        try {
            adapter.onFinish();
        } catch (RuntimeException e) {
            // The answer below still goes out.
        }
        done.finished(written);
    }
}
