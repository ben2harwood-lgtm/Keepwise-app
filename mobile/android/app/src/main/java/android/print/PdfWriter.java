package android.print;

import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

/**
 * J01-4: writes a print adapter's whole document (the WebView's own PDF of the page) into a file descriptor, with no
 * print preview. In this package because the result callbacks' constructors aren't public in the SDK. Main thread.
 */
public final class PdfWriter {
    public interface Done {
        void finished(boolean written);
    }

    private PdfWriter() {}

    public static void write(PrintDocumentAdapter adapter, PrintAttributes attributes, ParcelFileDescriptor out, Done done) {
        CancellationSignal cancel = new CancellationSignal();
        adapter.onStart();
        adapter.onLayout(null, attributes, cancel, new PrintDocumentAdapter.LayoutResultCallback() {
            @Override public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, out, cancel, new PrintDocumentAdapter.WriteResultCallback() {
                    @Override public void onWriteFinished(PageRange[] pages) { end(adapter, done, pages != null && pages.length > 0); }
                    @Override public void onWriteFailed(CharSequence error) { end(adapter, done, false); }
                    @Override public void onWriteCancelled() { end(adapter, done, false); }
                });
            }
            @Override public void onLayoutFailed(CharSequence error) { end(adapter, done, false); }
            @Override public void onLayoutCancelled() { end(adapter, done, false); }
        }, null);
    }

    private static void end(PrintDocumentAdapter adapter, Done done, boolean written) {
        adapter.onFinish();
        done.finished(written);
    }
}
