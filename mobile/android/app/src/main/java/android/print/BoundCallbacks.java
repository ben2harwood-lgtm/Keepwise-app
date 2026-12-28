package android.print;

/**
 * J01-13: print result callbacks that turn a finish arriving after the page has moved on into a failure. The WebView's
 * exporter reads the live page and may not stop when cancelled, so a render already under way when the page, the lock
 * or the account moves on must not end as a finished layout or a written file. In this package because the callbacks'
 * constructors aren't public in the SDK. Main thread.
 */
public final class BoundCallbacks {
    /** Whether the drawing still belongs to the page on screen. */
    public interface Current {
        boolean still();
    }

    private BoundCallbacks() {}

    public static PrintDocumentAdapter.LayoutResultCallback layout(PrintDocumentAdapter.LayoutResultCallback inner,
            Current current) {
        return new PrintDocumentAdapter.LayoutResultCallback() {
            @Override public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                if (current.still()) inner.onLayoutFinished(info, changed);
                else inner.onLayoutFailed(null);
            }
            @Override public void onLayoutFailed(CharSequence error) { inner.onLayoutFailed(error); }
            @Override public void onLayoutCancelled() { inner.onLayoutCancelled(); }
        };
    }

    public static PrintDocumentAdapter.WriteResultCallback write(PrintDocumentAdapter.WriteResultCallback inner,
            Current current) {
        return new PrintDocumentAdapter.WriteResultCallback() {
            @Override public void onWriteFinished(PageRange[] pages) {
                if (current.still()) inner.onWriteFinished(pages);
                else inner.onWriteFailed(null);
            }
            @Override public void onWriteFailed(CharSequence error) { inner.onWriteFailed(error); }
            @Override public void onWriteCancelled() { inner.onWriteCancelled(); }
        };
    }
}
