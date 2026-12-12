package uk.keepwise.app;

import android.content.Intent;
import android.content.pm.ProviderInfo;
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
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

public class MainActivity extends BridgeActivity {
    private String storeGuard = "";
    /** A shared screenshot waiting for the checker page, in memory only (PendingShare.java). */
    private final PendingShare pending = new PendingShare();
    private String handOverTemplate = null;
    /** Each share gets a number, so a slow picture never lands after a newer share. Main thread only. */
    private int shareGeneration = 0;
    /** Pictures are read and shrunk here, off the main thread (a cloud photo can take a while). A newer share
     *  cancels the older read rather than waiting behind it. A stalled provider is cut off after READ_TIMEOUT_MS
     *  (cancel signal, then closing its stream). A provider that ignores both can still hold its worker, so up to
     *  eight reads may run at once, and a share whose read hasn't finished by then is reported as failed anyway
     *  (shareTimer) rather than left hanging. */
    private final ThreadPoolExecutor shareWorker =
        new ThreadPoolExecutor(0, 8, 30, TimeUnit.SECONDS, new SynchronousQueue<>());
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
                switch (pending.pageFinished(view.getUrl(), getString(R.string.keepwise_site), SystemClock.elapsedRealtime())) {
                    case DELIVER: view.evaluateJavascript(pending.takeDeliveredScript(), null); break;
                    // Too late: say the picture wasn't checked rather than dropping it silently.
                    case FAILED: showHomeNote("share-failed"); break;
                    default: break;
                }
            }
        });

        openShared(getIntent());
    }

    @Override
    public void onResume() {
        super.onResume();
        // Back from the background: a picture that missed its deadline is dropped, never delivered late.
        if (pending.resumed(SystemClock.elapsedRealtime()) == PendingShare.Outcome.FAILED && bridge != null) {
            showHomeNote("share-failed");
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

    /**
     * "Check with KeepWise" from another app's share sheet: open the scam checker with the shared text.
     * The text goes in the URL fragment, which the browser never sends to the server.
     */
    private void openShared(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        // A new share replaces anything still waiting: in the app, in a read still running, and in the page.
        shareGeneration++;
        pending.cancel();
        if (shareRead != null) shareRead.cancel(true);
        // The old share's generation is already retired above, so whatever it returns is dropped; the provider
        // cancel itself runs off the main thread (it can block).
        ShareReader.cancelInBackground(shareCancel);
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
                String script;
                try {
                    byte[] jpeg = shrink(stream);
                    if (Thread.currentThread().isInterrupted()) return;
                    script = ShareImage.handOverScript(template, site, jpeg, deadline);
                } catch (Exception | OutOfMemoryError e) {
                    // Whatever went wrong, the person hears that the picture wasn't checked (deliverImage, null).
                    script = null;
                }
                final String handOver = script;
                runOnUiThread(() -> deliverImage(generation, site, handOver, sharedAt + ShareImage.DELIVERY_WINDOW_MS));
            });
            // If the provider ignores cancellation and the read is still stuck after its time limit, tell the person
            // now; whatever it returns later is dropped (the share's generation is retired).
            shareTimer.schedule(() -> runOnUiThread(() -> readOverdue(generation)),
                ShareImage.READ_TIMEOUT_MS + 1000, TimeUnit.MILLISECONDS);
        } catch (RejectedExecutionException e) {
            // Eight reads already stuck on providers that ignore cancellation: say so rather than queue behind them.
            showHomeNote("share-failed");
        }
    }

    private void readOverdue(int generation) {
        if (generation != shareGeneration || shareRead == null || shareRead.isDone() || bridge == null || isFinishing()) return;
        shareRead.cancel(true);
        shareRead = null;
        shareGeneration++;
        showHomeNote("share-failed");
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
        pending.await(script, expires);
        webView.loadUrl(ShareImage.checkUrl(site));
    }

    /** The bundled home screen with one of its notes showing (#offline-share, #share-failed, #checker-soon). */
    private void showHomeNote(String note) {
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(bridge.getLocalUrl() + "/index.html#" + note));
    }

    /** Reads the picture once (capped, time-limited, cancellable by a newer share), then shrinks it (ShareReader). */
    private byte[] shrink(Uri uri) {
        CancellationSignal cancel = new CancellationSignal();
        shareCancel = cancel;
        try {
            byte[] input = ShareReader.readCapped(signal -> {
                AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(uri, "r", signal);
                return afd == null ? null : afd.createInputStream();
            }, cancel, shareTimer, ShareImage.READ_TIMEOUT_MS);
            return ShareReader.shrink(input);
        } finally {
            if (shareCancel == cancel) shareCancel = null;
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
