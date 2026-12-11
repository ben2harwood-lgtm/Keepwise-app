package uk.keepwise.app;

import android.content.Intent;
import android.content.pm.ProviderInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.content.res.AssetFileDescriptor;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.content.IntentCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

public class MainActivity extends BridgeActivity {
    private String storeGuard = "";
    /** A shared screenshot waiting for the checker page, in memory only (ShareImage.java), and when it expires. */
    private String pendingImageScript = null;
    private long pendingImageExpires = 0L;
    private String handOverTemplate = null;
    /** Each share gets a number, so a slow picture never lands after a newer share. Main thread only. */
    private int shareGeneration = 0;
    /** Pictures are read and shrunk here, off the main thread (a cloud photo can take a while). A newer share
     *  cancels the older read rather than waiting behind it. At most three reads at once; a stalled provider is cut
     *  off after READ_TIMEOUT_MS by closing its stream, so stalled reads can't pile up. */
    private final ThreadPoolExecutor shareWorker =
        new ThreadPoolExecutor(0, 3, 30, TimeUnit.SECONDS, new SynchronousQueue<>());
    private final ScheduledExecutorService shareTimer = Executors.newSingleThreadScheduledExecutor();
    private Future<?> shareRead = null;
    /** Cancels the provider call of the read in progress, so a newer share frees its worker straight away. */
    private volatile CancellationSignal shareCancel = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(StoreRulesPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        WebView webView = bridge.getWebView();
        WebSettings settings = webView.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        // No prices or buy buttons inside the app: www/store-guard.js, before the page draws.
        String guard = readAsset("public/store-guard.js");
        storeGuard = guard != null ? guard : STORE_GUARD_FALLBACK;
        handOverTemplate = readAsset("public/share-handover.js");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            Set<String> origins = new HashSet<>();
            for (String host : StoreRules.KEEPWISE_HOSTS) origins.add("https://" + host);
            WebViewCompat.addDocumentStartJavaScript(webView, storeGuard, origins);
        }
        // Older WebViews: as soon as the page has loaded (the guard runs once per page either way).
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                view.evaluateJavascript(storeGuard, null);
                // Whatever page finished, the waiting picture is used once or dropped: only the checker on our own
                // site, opened with #share-image, before the picture's deadline, gets it. A redirect, an error, a
                // different page or a late load drops it.
                boolean waiting = pendingImageScript != null;
                String script = takePendingImage();
                if (script != null && ShareImage.isCheckerPage(view.getUrl(), getString(R.string.keepwise_site), true)) {
                    view.evaluateJavascript(script, null);
                } else if (waiting && script == null) {
                    // Too late: say the picture wasn't checked rather than dropping it silently.
                    showHomeNote("share-failed");
                }
            }
        });

        openShared(getIntent());
    }

    @Override
    public void onResume() {
        super.onResume();
        // Back from the background: a picture that missed its deadline is dropped, never delivered late.
        if (pendingImageScript != null && SystemClock.elapsedRealtime() > pendingImageExpires) {
            takePendingImage();
            if (bridge != null) showHomeNote("share-failed");
        }
    }

    @Override
    public void onDestroy() {
        shareWorker.shutdownNow();
        shareTimer.shutdownNow();
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openShared(intent);
    }

    /** The waiting picture if it is still in time; either way nothing is left waiting. */
    private String takePendingImage() {
        String script = pendingImageScript;
        boolean inTime = SystemClock.elapsedRealtime() <= pendingImageExpires;
        pendingImageScript = null;
        pendingImageExpires = 0L;
        return inTime ? script : null;
    }

    /**
     * "Check with KeepWise" from another app's share sheet: open the scam checker with the shared text.
     * The text goes in the URL fragment, which the browser never sends to the server.
     */
    private void openShared(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        // A new share replaces anything still waiting: in the app, in a read still running, and in the page.
        shareGeneration++;
        pendingImageScript = null;
        if (shareRead != null) shareRead.cancel(true);
        CancellationSignal stalled = shareCancel;
        if (stalled != null) stalled.cancel();
        shareRead = null;
        if (bridge != null) bridge.getWebView().post(() -> bridge.getWebView().evaluateJavascript(ShareImage.CANCEL_SCRIPT, null));
        boolean image = ShareImage.isImage(intent.getType());
        // Until the checker is live on the release site, say so instead of opening a page that isn't there.
        if (!Boolean.parseBoolean(getString(R.string.keepwise_checker_live))) {
            intent.setAction(Intent.ACTION_MAIN);
            intent.removeExtra(Intent.EXTRA_TEXT);
            intent.removeExtra(Intent.EXTRA_STREAM);
            if (bridge != null) showHomeNote("checker-soon");
            return;
        }
        if (image) {
            openSharedImage(intent);
            return;
        }
        if (!ShareLink.isPlainText(intent.getType())) return;
        CharSequence shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String url = ShareLink.checkUrl(getString(R.string.keepwise_site), shared == null ? null : shared.toString());
        // Clear the intent so a rotation or relaunch doesn't open the same text again.
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(Intent.EXTRA_TEXT);
        if (url == null || bridge == null) return;
        // Offline: don't load the checker (its error page would show the text in the address). Show the home
        // screen's offline note instead; the shared text is dropped.
        final String target = isOnline() ? url : bridge.getLocalUrl() + "/index.html#offline-share";
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(target));
    }

    /** A screenshot or photo: shrink it on the phone (off the main thread), keep it in memory, hand it to the checker. */
    private void openSharedImage(Intent intent) {
        Uri stream = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(Intent.EXTRA_STREAM);
        if (bridge == null) return;
        if (stream == null || !ShareImage.isReadableUri(stream.getScheme(), stream.getAuthority(), getPackageName())
            || ownsProvider(stream.getAuthority())) {
            showHomeNote("share-failed");
            return;
        }
        if (!isOnline()) {
            showHomeNote("offline-share");
            return;
        }
        final int generation = shareGeneration;
        final String site = getString(R.string.keepwise_site);
        final String template = handOverTemplate;
        // The clock starts when the picture is shared, not when the page loads.
        final long sharedAt = SystemClock.elapsedRealtime();
        final long deadline = System.currentTimeMillis() + ShareImage.DELIVERY_WINDOW_MS;
        try {
            shareRead = shareWorker.submit(() -> {
                byte[] jpeg = shrink(stream);
                if (Thread.currentThread().isInterrupted()) return;
                String script = ShareImage.handOverScript(template, site, jpeg, deadline);
                runOnUiThread(() -> deliverImage(generation, site, script, sharedAt + ShareImage.DELIVERY_WINDOW_MS));
            });
        } catch (RejectedExecutionException e) {
            // Three reads already stuck on slow providers: say so rather than queue behind them.
            showHomeNote("share-failed");
        }
    }

    /**
     * True if the provider behind this authority belongs to KeepWise itself. Our own providers always resolve; another
     * app's may not be visible to us (package visibility), and then it can't be ours, so the read goes ahead under
     * the sender's grant (KeepWise holds no storage permissions of its own).
     */
    private boolean ownsProvider(String authority) {
        try {
            ProviderInfo info = getPackageManager().resolveContentProvider(authority, 0);
            return info != null && getPackageName().equals(info.packageName);
        } catch (Exception e) {
            return true;
        }
    }

    private void deliverImage(int generation, String site, String script, long expires) {
        if (generation != shareGeneration || bridge == null || isFinishing()) return;
        shareRead = null;
        if (script == null || SystemClock.elapsedRealtime() > expires) {
            showHomeNote("share-failed");
            return;
        }
        WebView webView = bridge.getWebView();
        // Already on the checker: changing only the #fragment wouldn't reload the page, so hand it over directly.
        if (webView.getProgress() == 100 && ShareImage.isCheckerPage(webView.getUrl(), site, false)) {
            webView.evaluateJavascript(script, null);
            return;
        }
        pendingImageScript = script;
        pendingImageExpires = expires;
        webView.loadUrl(ShareImage.checkUrl(site));
    }

    /** The bundled home screen with one of its notes showing (#offline-share, #share-failed, #checker-soon). */
    private void showHomeNote(String note) {
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(bridge.getLocalUrl() + "/index.html#" + note));
    }

    /** Reads the picture once (capped), then shrinks it and turns it upright; JPEG bytes, or null for anything odd. */
    private byte[] shrink(Uri uri) {
        Bitmap bitmap = null;
        Bitmap upright = null;
        try {
            byte[] input = readCapped(uri);
            if (input == null) return null;
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(input, 0, input.length, bounds);
            if (!ShareImage.withinLimits(bounds.outWidth, bounds.outHeight)) return null;
            int orientation = ExifInterface.ORIENTATION_NORMAL;
            try {
                orientation = new ExifInterface(new ByteArrayInputStream(input))
                    .getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            } catch (Exception e) {
                // No readable EXIF (screenshots, PNGs): keep it as it is.
            }
            if (Thread.currentThread().isInterrupted()) return null;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = ShareImage.sampleSize(bounds.outWidth, bounds.outHeight);
            bitmap = BitmapFactory.decodeByteArray(input, 0, input.length, opts);
            input = null;
            if (bitmap == null) return null;
            float scale = ShareImage.scaleFor(bitmap.getWidth(), bitmap.getHeight());
            Matrix matrix = new Matrix();
            matrix.postScale(scale, scale);
            orient(matrix, orientation);
            upright = matrix.isIdentity() ? bitmap : Bitmap.createBitmap(bitmap, 0, 0, bitmap.getWidth(), bitmap.getHeight(), matrix, true);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!upright.compress(Bitmap.CompressFormat.JPEG, ShareImage.JPEG_QUALITY, out)) return null;
            return out.toByteArray();
        } catch (Exception | OutOfMemoryError e) {
            return null;
        } finally {
            if (upright != null && upright != bitmap) upright.recycle();
            if (bitmap != null) bitmap.recycle();
        }
    }

    /** The whole picture as one stable input, or null if it is bigger than any real photo or the read is cancelled. */
    private byte[] readCapped(Uri uri) throws Exception {
        // A provider that stalls (a cloud photo that never downloads) is cut off after READ_TIMEOUT_MS, counted from
        // before the provider is even asked, or as soon as a newer share arrives: the open is cancellable, and
        // closing the stream ends a stalled read.
        final AtomicReference<InputStream> open = new AtomicReference<>();
        final CancellationSignal cancel = new CancellationSignal();
        cancel.setOnCancelListener(() -> {
            InputStream in = open.get();
            if (in != null) try { in.close(); } catch (Exception ignored) { }
        });
        shareCancel = cancel;
        ScheduledFuture<?> watchdog = shareTimer.schedule(cancel::cancel, ShareImage.READ_TIMEOUT_MS, TimeUnit.MILLISECONDS);
        try (AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(uri, "r", cancel)) {
            if (afd == null || cancel.isCanceled()) return null;
            try (InputStream in = afd.createInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                open.set(in);
                if (cancel.isCanceled()) return null;
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    if (Thread.currentThread().isInterrupted() || cancel.isCanceled()) return null;
                    if (out.size() + n > ShareImage.MAX_INPUT_BYTES) return null;
                    out.write(buf, 0, n);
                }
                return out.size() > 0 && !cancel.isCanceled() ? out.toByteArray() : null;
            }
        } finally {
            watchdog.cancel(false);
            if (shareCancel == cancel) shareCancel = null;
        }
    }

    /** Camera photos are stored sideways with an EXIF note saying which way is up; JPEG output drops that note. */
    private static void orient(Matrix m, int orientation) {
        switch (orientation) {
            case ExifInterface.ORIENTATION_FLIP_HORIZONTAL: m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_180: m.postRotate(180); break;
            case ExifInterface.ORIENTATION_FLIP_VERTICAL: m.postScale(1, -1); break;
            case ExifInterface.ORIENTATION_TRANSPOSE: m.postRotate(90); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_90: m.postRotate(90); break;
            case ExifInterface.ORIENTATION_TRANSVERSE: m.postRotate(270); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_270: m.postRotate(270); break;
            default: break;
        }
    }

    private boolean isOnline() {
        try {
            ConnectivityManager cm = getSystemService(ConnectivityManager.class);
            if (cm == null) return true;
            NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (SecurityException e) {
            // Can't tell: try the checker; the web view shows its own offline page if it fails.
            return true;
        }
    }

    /** One asset as text, or null if it can't be read. */
    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            return null;
        }
    }

    /** Fail closed: if the guard is missing, hide the obvious buy links anyway. */
    private static final String STORE_GUARD_FALLBACK =
        "(function(){var s=document.createElement('style');s.textContent='[data-kw-buy],[data-buy],a[href^=\"/pricing\"],a[href^=\"/checkout\"],a[href*=\"stripe.com\"]{display:none!important}';document.documentElement.appendChild(s);})();";
}
