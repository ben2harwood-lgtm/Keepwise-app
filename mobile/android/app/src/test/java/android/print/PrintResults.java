package android.print;

/** Test helper: the print result callbacks, whose constructors the SDK keeps to this package. */
public final class PrintResults {
    private PrintResults() {}

    public static final class Write extends PrintDocumentAdapter.WriteResultCallback {
        public boolean finished;
        public boolean failed;
        public boolean cancelled;

        @Override public void onWriteFinished(PageRange[] pages) { finished = true; }
        @Override public void onWriteFailed(CharSequence error) { failed = true; }
        @Override public void onWriteCancelled() { cancelled = true; }
    }

    public static final class Layout extends PrintDocumentAdapter.LayoutResultCallback {
        public boolean finished;
        public boolean failed;

        @Override public void onLayoutFinished(PrintDocumentInfo info, boolean changed) { finished = true; }
        @Override public void onLayoutFailed(CharSequence error) { failed = true; }
    }
}
