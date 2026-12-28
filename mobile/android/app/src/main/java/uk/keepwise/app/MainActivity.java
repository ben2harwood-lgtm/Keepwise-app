package uk.keepwise.app;

import android.content.Intent;
import android.content.pm.ProviderInfo;
import android.content.res.Configuration;
import android.net.Uri;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.content.res.AssetFileDescriptor;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.MessageHandler;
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
import java.util.function.Consumer;
import java.util.function.Function;

public class MainActivity extends BridgeActivity {
    StoreRulesPlugin rules;
    private String storeGuard = "";
    /** A shared screenshot waiting for the checker page, in memory only (PendingShare.java). */
    private final PendingShare pending = new PendingShare();
    private String handOverTemplate = null;
    private int smallestWidth = Configuration.SMALLEST_SCREEN_WIDTH_DP_UNDEFINED;
    private final ScheduledExecutorService shareTimer = Executors.newSingleThreadScheduledExecutor();
    private final ShareReads reads = new ShareReads(shareTimer) {
        @Override void runOnUiThread(Runnable action) { MainActivity.this.runOnUiThread(action); }
        @Override void showHomeNote(String note) { MainActivity.this.showHomeNote(note); }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetsPlugin.class);
        registerPlugin(StoreRulesPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        smallestWidth = getResources().getConfiguration().smallestScreenWidthDp;

        // J01-10, J01-1: note which Widgets calls and which file calls came through the main-frame listener
        // (WidgetsPlugin.received, StoreRulesPlugin.received).
        MessageHandler.Interceptor calls = bridge.getCallInterceptor("message");
        if (calls != null) {
            bridge.registerInterceptor("message", message -> {
                WidgetsPlugin.received(message);
                StoreRulesPlugin.received(message);
                calls.intercept(message);
            });
        }

        WebView webView = bridge.getWebView();
        WebSettings settings = webView.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        // No prices or buy buttons inside the app: www/store-guard.js, before the page draws.
        String guard = readAsset("public/store-guard.js");
        storeGuard = guard != null ? guard : STORE_GUARD_FALLBACK;
        String lockNavigation = readAsset("public/lock-navigation.js");
        String reminderTap = readAsset("public/reminder-tap.js");
        handOverTemplate = readAsset("public/share-handover.js");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            Set<String> origins = new HashSet<>();
            for (String host : StoreRules.KEEPWISE_HOSTS) origins.add("https://" + host);
            WebViewCompat.addDocumentStartJavaScript(webView, storeGuard, origins);
            if (lockNavigation != null) WebViewCompat.addDocumentStartJavaScript(webView, lockNavigation, origins);
        }
        // Keep Capacitor's navigation handling. Programmatic loads, POST redirects
        // and same-document history changes can skip shouldOverrideUrlLoading.
        webView.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                super.onPageStarted(view, url, icon);
                WidgetsPlugin.pageStarted();
                rules.pageStarted(url);
            }

            // J01-6: a sub-frame never drives the main page. What it may not open is cancelled there; anything else
            // loads in the frame, never through the plugins (which would queue a lock screen or open another app).
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return rules == null || rules.refuseSubFrame(request.getUrl().toString());
                boolean handled = super.shouldOverrideUrlLoading(view, request);
                // N6: the 8 s wait for the site starts when the load is asked for, not when it commits.
                if (!handled && rules != null) rules.siteLoadRequested(request.getUrl().toString());
                return handled;
            }

            // N6: the site couldn't be reached for the page itself: the bundled Home's offline note instead.
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame() && rules != null && StoreRules.isUnreachableError(error.getErrorCode())) {
                    rules.siteFailed(request.getUrl().toString());
                }
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean reload) {
                super.doUpdateVisitedHistory(view, url, reload);
                // N6: the server answered (or only the #fragment changed): no "can't be reached" note for this load.
                rules.siteCommitted();
                rules.checkHistory(url);
            }

            // J09-4: the new page is about to be drawn; a page replacing a locked one shows only now.
            @Override
            public void onPageCommitVisible(WebView view, String url) {
                super.onPageCommitVisible(view, url);
                rules.pageCommitVisible(url);
            }
        });
        // Older WebViews: as soon as the page has loaded (the guard runs once per page either way).
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                rules.pageLoaded(view);
                if (lockNavigation != null) view.evaluateJavascript(lockNavigation, null);
                view.evaluateJavascript(storeGuard, null);
                if (reminderTap != null) view.evaluateJavascript(reminderTap, null);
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
        openWidget(getIntent());
    }

    /**
     * J01-11: a foldable opened or closed changes the screen's smallest width, which decides whether the check-in
     * widget may show its count. Redraw it now (the host also redraws it when it resizes the widget).
     */
    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (config.smallestScreenWidthDp != smallestWidth) {
            smallestWidth = config.smallestScreenWidthDp;
            Widgets.refresh(this);
        }
    }

    /** Q02: the idle re-lock counts touches anywhere in the app, and key and D-pad presses (below). */
    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent event) {
        if (rules != null) rules.touched();
        return super.dispatchTouchEvent(event);
    }

    @Override
    public boolean dispatchKeyEvent(android.view.KeyEvent event) {
        if (rules != null) rules.touched();
        return super.dispatchKeyEvent(event);
    }

    /** Q02 J01-1: the account changed, so a shared picture waiting for the checker (here or in the page) is dropped. */
    void dropWaitingShare() {
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
    }

    @Override
    public void onResume() {
        super.onResume();
        if (rules != null) rules.resume();
        // Back from the background: a picture that missed its deadline is dropped, never delivered late.
        if (pending.resumed(SystemClock.elapsedRealtime()) == PendingShare.Outcome.FAILED && bridge != null) {
            showHomeNote("share-failed");
        }
    }

    // A6: sign-in that stays. Write the site's sign-in cookie to disk when the app leaves the screen, so closing the
    // app doesn't lose it. Its length is the site's own (at most one hour, never renewed); the app does not extend it.
    // The household lock (PR 370) covers the page first, so the app switcher's snapshot never shows it.
    @Override
    public void onPause() {
        if (rules != null) rules.cover();
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    public void onStop() {
        if (rules != null) rules.leave();
        super.onStop();
    }

    @Override
    public void onDestroy() {
        if (rules != null) rules.cancelPrompt();
        reads.close();
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        // Before Capacitor passes the intent to the plugins (BridgeActivity.load also calls this with the launch
        // intent, so a forged launch is screened too).
        openReminder(intent);
        super.onNewIntent(intent);
        setIntent(intent);
        openShared(intent);
        openWidget(intent);
    }

    /**
     * J01-3: a reminder tap gets its turn (ReminderTaps): a share, widget tap or emergency help after it stops it
     * opening check-in later. S2: the launcher is exported, so this intent may be forged. Only a reminder carrying
     * this install's token (ReminderToken) counts; any other intent that claims to be one loses the plugin's extras
     * here, before Capacitor passes it on. Nothing is cancelled here: StoreRules.openCheckIn, once the token is
     * verified again (J01-9), drops a waiting picture.
     */
    private void openReminder(Intent intent) {
        if (ReminderToken.screen(getSharedPreferences(StoreRulesPlugin.PREFS, MODE_PRIVATE), intent)) {
            ReminderTaps.tapped();
        }
    }

    /** J01-9: a verified reminder tap replaces the page: a picture still waiting or being read is dropped. */
    void dropWaitingPicture() {
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
    }

    /**
     * J01-3: emergency help (Home's link, any link to the bundled emergency.html, or Help from the site) opens its own
     * screen, EmergencyActivity, never the main web view. A picture still waiting or being read is dropped, so its
     * delivery or failure note can't land afterwards.
     */
    void openEmergencyScreen() {
        ReminderTaps.superseded();
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        startActivity(EmergencyActivity.intent(this));
    }

    /**
     * A5: a Home Screen widget tap. The page is one of three fixed bundled pages (WidgetData.page); the intent only
     * says which widget. The code word card still needs the device unlock on lock.html.
     */
    private void openWidget(Intent intent) {
        String page = Widgets.take(intent);
        if (page == null || rules == null) return;
        ReminderTaps.superseded();
        // J09-9: a picture still waiting or being read, or its failure note, must not replace the widget's page
        // (emergency help) afterwards. Drop it, as a newer share would.
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        rules.openFromWidget(page);
    }

    /**
     * "Check with KeepWise" from another app's share sheet: open the scam checker with the shared text.
     * The text goes in the URL fragment, which the browser never sends to the server.
     */
    private void openShared(Intent intent) {
        // Take what was shared and wipe the whole payload from the Intent the Activity keeps (text, HTML, ClipData,
        // picture link), before anything else, so nothing shared stays behind whatever happens next.
        SharedPayload shared = SharedPayload.take(intent);
        if (shared == null) return;
        // A new share replaces anything still waiting: in the app, in a read still running, and in the page, and
        // a reminder tap that hasn't opened check-in yet (J01-3).
        ReminderTaps.superseded();
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        // Until the checker is live on the release site, say so instead of opening a page that isn't there.
        if (!Boolean.parseBoolean(getString(R.string.keepwise_checker_live))) {
            if (bridge != null) showHomeNote("checker-soon");
            return;
        }
        if (ShareImage.isImage(shared.type)) {
            openSharedImage(shared.stream);
            return;
        }
        if (!ShareLink.isPlainText(shared.type)) return;
        String url = ShareLink.checkUrl(getString(R.string.keepwise_site), shared.text == null ? null : shared.text.toString());
        if (url == null || bridge == null) return;
        // Offline: don't load the checker (its error page would show the text in the address). Show the home
        // screen's offline note instead; the shared text is dropped.
        final String target = isOnline() ? url : bridge.getLocalUrl() + "/index.html#offline-share";
        if (rules != null) {
            rules.openingShare();
            if (!target.equals(url)) rules.homeNoteRequested("offline-share");
        }
        bridge.getWebView().post(() -> {
            if (rules != null) rules.siteLoadRequested(target);
            bridge.getWebView().loadUrl(target);
        });
    }

    /** A screenshot or photo: shrink it on the phone (off the main thread), keep it in memory, hand it to the checker. */
    private void openSharedImage(Uri stream) {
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
        final String site = getString(R.string.keepwise_site);
        final String template = handOverTemplate;
        // The clock starts when the picture is shared, not when the page loads.
        final long sharedAt = SystemClock.elapsedRealtime();
        final long deadline = System.currentTimeMillis() + ShareImage.DELIVERY_WINDOW_MS;
        reads.submit(signal -> ShareImage.handOverScript(template, site, shrink(stream, signal), deadline),
            script -> deliverImage(site, script, sharedAt + ShareImage.DELIVERY_WINDOW_MS));
    }

    /** Main-thread ownership of the current read. A finished worker can still have a result queued on the UI
     * thread. Whichever callback runs first must enforce the same deadline and retire the read exactly once. */
    abstract static class ShareReads {
        final ThreadPoolExecutor shareWorker =
            new ThreadPoolExecutor(0, 8, 30, TimeUnit.SECONDS, new SynchronousQueue<>());
        private final ScheduledExecutorService shareTimer;
        private int shareGeneration;
        private Future<?> shareRead;
        private CancellationSignal shareCancel;

        ShareReads(ScheduledExecutorService timer) { shareTimer = timer; }

        abstract void runOnUiThread(Runnable action);
        abstract void showHomeNote(String note);

        void replace(WebView view) {
            shareGeneration++;
            cancelRead();
            if (view != null) view.post(() -> view.evaluateJavascript(ShareImage.CANCEL_SCRIPT, null));
        }

        private void cancelRead() {
            if (shareRead != null) shareRead.cancel(true);
            ShareReader.cancelInBackground(shareCancel);
            shareCancel = null;
            shareRead = null;
        }

        void submit(Function<CancellationSignal, String> read, Consumer<String> deliver) {
            int generation = shareGeneration;
            long readDeadline = SystemClock.elapsedRealtime() + ShareImage.READ_TIMEOUT_MS + 1000;
            CancellationSignal signal = new CancellationSignal();
            shareCancel = signal;
            try {
                shareRead = shareWorker.submit(() -> {
                    String script;
                    try {
                        script = read.apply(signal);
                    } catch (Exception | OutOfMemoryError e) {
                        script = null;
                    }
                    String result = script;
                    runOnUiThread(() -> {
                        if (generation != shareGeneration || shareRead == null) return;
                        if (SystemClock.elapsedRealtime() >= readDeadline) {
                            readOverdue(generation);
                            return;
                        }
                        shareRead = null;
                        shareCancel = null;
                        deliver.accept(result);
                    });
                });
                shareTimer.schedule(() -> runOnUiThread(() -> readOverdue(generation)),
                    ShareImage.READ_TIMEOUT_MS + 1000, TimeUnit.MILLISECONDS);
            } catch (RejectedExecutionException e) {
                // No queue behind eight providers that ignore both signals and interrupts.
                replace(null);
                showHomeNote("share-failed");
            }
        }

        private void readOverdue(int generation) {
            if (generation != shareGeneration || shareRead == null) return;
            cancelRead();
            shareGeneration++;
            showHomeNote("share-failed");
        }

        void close() {
            replace(null);
            shareWorker.shutdownNow();
            shareTimer.shutdownNow();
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

    private void deliverImage(String site, String script, long expires) {
        if (bridge == null || isFinishing()) return;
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
        if (rules != null) {
            rules.openingShare();
            rules.siteLoadRequested(ShareImage.checkUrl(site));
        }
        webView.loadUrl(ShareImage.checkUrl(site));
    }

    /** The bundled home screen with one of its notes showing (#offline-share, #share-failed, #checker-soon, and
     * N6's #site-unreachable). */
    void showHomeNote(String note) {
        if (bridge == null || isFinishing()) return;
        int generation = reads.shareGeneration;
        if (rules != null) {
            rules.openingShare();
            rules.homeNoteRequested(note);
        }
        bridge.getWebView().post(() -> {
            if (generation == reads.shareGeneration && bridge != null && !isFinishing()) {
                bridge.getWebView().loadUrl(bridge.getLocalUrl() + "/index.html#" + note);
            }
        });
    }

    /** Reads the picture once (capped, time-limited, cancellable by a newer share), then shrinks it (ShareReader). */
    private byte[] shrink(Uri uri, CancellationSignal cancel) {
        byte[] input = ShareReader.readCapped(signal -> {
            AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(uri, "r", signal);
            return afd == null ? null : afd.createInputStream();
        }, cancel, shareTimer, ShareImage.READ_TIMEOUT_MS);
        return ShareReader.shrink(input);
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
