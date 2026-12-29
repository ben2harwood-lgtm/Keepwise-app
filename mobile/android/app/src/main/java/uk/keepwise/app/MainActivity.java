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
import android.provider.Settings;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.lifecycle.Lifecycle;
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
    /** When the app last restarted for a renderer Android reclaimed (elapsedRealtime). */
    private static long lastRendererRestart = -30_001;

    StoreRulesPlugin rules;
    private String storeGuard = "";
    /** A shared screenshot waiting for the checker page, in memory only (PendingShare.java). */
    private final PendingShare pending = new PendingShare();
    private String handOverTemplate = null;
    /** Q02 J01-8: www/share-text-handover.js, for shared text. */
    private String textHandOverTemplate = null;
    /** Q02 J01-8: a share held in memory while the family is asked whether to show it (ShareHold), and the question. */
    private ShareHold held = null;
    /** Whether the newest share is text (typed or shared), for the right "couldn't check" note. */
    private boolean shareIsText = false;
    /**
     * Q03: a share lost before the checker loaded (PendingShare LOST), reported once on the next Home or return: the
     * share generation it belonged to (-1 for none) and whether it was text. A newer share moves the generation on.
     */
    private int lostGeneration = -1;
    private boolean lostWasText = false;
    /**
     * Dry run 28 Dec: a hand-over the last run didn't finish (LostAfterRestart): whether it was text (null for none),
     * reported once after the account check on the first return, unless a new share or an account change drops it.
     */
    private LostAfterRestart.Left leftOver = null;
    private LostAfterRestart leftOvers;
    /** Q03 J01-7 (second reading): a hand-over the checker page still has (HandOverWatch). */
    private final HandOverWatch handOverWatch = new HandOverWatch();
    private android.app.AlertDialog shareQuestion = null;
    private int smallestWidth = Configuration.SMALLEST_SCREEN_WIDTH_DP_UNDEFINED;
    /** The phone's font size, handed to our pages with the WebView's own text zoom off (TextSize). */
    private final TextSize textSize = new TextSize();
    private final Set<String> textSizeOrigins = new HashSet<>();
    private final ScheduledExecutorService shareTimer = Executors.newSingleThreadScheduledExecutor();
    private final ShareReads reads = new ShareReads(shareTimer) {
        @Override void runOnUiThread(Runnable action) { MainActivity.this.runOnUiThread(action); }
        @Override void showHomeNote(String note) { MainActivity.this.showHomeNote(note); }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Before the plugins load: what the last run left is taken first, so an account check can drop it.
        leftOvers = LostAfterRestart.in(getSharedPreferences(StoreRulesPlugin.PREFS, MODE_PRIVATE));
        leftOver = leftOvers.takeLeftOver(bootCount(), SystemClock.elapsedRealtime());
        registerPlugin(WidgetsPlugin.class);
        registerPlugin(StoreRulesPlugin.class);
        super.onCreate(savedInstanceState);
        // Roll-86 Q03 J01-1: no WebView could be made (Capacitor then makes no bridge): emergency help, natively, rather
        // than a crash.
        if (bridge == null || bridge.getWebView() == null) {
            startActivity(EmergencyActivity.intent(this));
            finish();
            return;
        }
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
        // The pages follow the phone's font size as on iPhone: text zoom 100 and the font scale as --kw-type-scale,
        // for the site and the bundled pages (TextSize).
        for (String host : StoreRules.KEEPWISE_HOSTS) textSizeOrigins.add("https://" + host);
        String local = bridge.getLocalUrl();
        if (local != null) textSizeOrigins.add(local.replaceAll("/+$", ""));
        textSize.apply(webView, textSizeOrigins);

        // No prices or buy buttons inside the app: www/store-guard.js, before the page draws.
        String guard = readAsset("public/store-guard.js");
        storeGuard = guard != null ? guard : STORE_GUARD_FALLBACK;
        String lockNavigation = readAsset("public/lock-navigation.js");
        String reminderTap = readAsset("public/reminder-tap.js");
        handOverTemplate = readAsset("public/share-handover.js");
        textHandOverTemplate = readAsset("public/share-text-handover.js");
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
                // A new page while the old one still had a hand-over to take: it never will.
                if (handOverWatch.navigationStarted(reads.shareGeneration) == HandOverWatch.Step.NOTE) shareFailed();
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

            // Roll-86 Q03 J01-1: the page's renderer crashed or was killed (it can be shared with the emergency screen's).
            // The unusable view is retired and emergency help opens natively, instead of the whole app being taken down.
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // Roll-106 Q08 J01-3: only taken off the screen. Capacitor destroys it, once, when the activity goes
                // (Bridge.onDestroy destroys a view that is in no window).
                if (view.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) view.getParent()).removeView(view);
                // Android ended a renderer it needed the memory back from (often while the app was away): a fresh app,
                // which starts at the bundled Home and the lock. A renderer that crashed: native emergency help.
                // Once only in 30 seconds, so a phone short of memory can't restart the app over and over.
                long now = android.os.SystemClock.elapsedRealtime();
                if (!detail.didCrash() && now - lastRendererRestart > 30_000) { lastRendererRestart = now; recreate(); return true; }
                startActivity(EmergencyActivity.intent(MainActivity.this));
                finish();
                return true;
            }

            // Roll-86 Q03 J01-17, roll-106 Q08 J01-6: the site answered the page itself with a 5xx (it is down, or
            // Cloudflare couldn't reach it): the bundled Home's offline note, as for a connection error. Sub-resources and other answers are left alone.
            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse response) {
                super.onReceivedHttpError(view, request, response);
                // Only a page being opened (GET), never a form sent to the site or a sign-in or account answer, which has
                // its own message for a 503 (cancelling, say).
                if (request.isForMainFrame() && "GET".equalsIgnoreCase(request.getMethod()) && StoreRules.isPagePath(request.getUrl().getPath())
                        && rules != null && StoreRules.isUnavailableStatus(response.getStatusCode())) {
                    rules.siteFailed(request.getUrl().toString());
                }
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
                // A WebView without document-start scripts gets the font size here (with one, this sets it again).
                textSize.setOn(view, textSizeOrigins);
                // Whatever page finished, the waiting picture is used once or dropped: only the checker on our own
                // site, opened with #share-image, before the picture's deadline, gets it. A redirect, an error, a
                // different page or a late load drops it.
                switch (pending.pageFinished(view.getUrl(), getString(R.string.keepwise_site), SystemClock.elapsedRealtime())) {
                    case DELIVER: runHandOver(view, pending.takeDeliveredScript()); break;
                    // Too late: say the picture wasn't checked rather than dropping it silently.
                    case FAILED: shareFailed(); break;
                    // Left before the checker was there: said on the next Home or return, not over the page they went to.
                    case LOST: lostGeneration = reads.shareGeneration; lostWasText = shareIsText; break;
                    default: break;
                }
                // Q03: back on Home (with no note of its own) after a share was lost.
                if (bridge != null && ShareImage.isPlainHome(view.getUrl(), bridge.getLocalUrl())) reportLostShare();
                // A hand-over the last run didn't finish, kept until now because the first page wasn't Home.
                if (bridge != null && ShareImage.isPlainHome(view.getUrl(), bridge.getLocalUrl())) reportLeftOver();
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
        // The font size, should a configuration change ever reach here with a new one (it recreates the activity today).
        if (bridge != null) textSize.refresh(bridge.getWebView(), textSizeOrigins, config);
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

    /**
     * Q02 J01-1 and J01-8: the account changed (or someone signed out). Every share goes: one held for the question
     * (and the question), one being read, one waiting for the checker (here or in the page), and a checker page on
     * screen that may be showing one (Home instead).
     */
    void dropWaitingShare() {
        dropHeldShare();
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        // A hand-over the last run didn't finish goes too: the next Home is the new account's.
        leftOver = null;
        leftOvers.ended();
        if (bridge == null) return;
        WebView webView = bridge.getWebView();
        String site = getString(R.string.keepwise_site);
        webView.post(() -> {
            if (bridge != null && !isFinishing() && ShareImage.isCheckerPage(webView.getUrl(), site, (String) null)) {
                webView.loadUrl(bridge.getLocalUrl() + "/index.html");
            }
        });
    }

    /** Q02 J01-8: the held share and its question go, unanswered. */
    private void dropHeldShare() {
        held = null;
        if (shareQuestion != null) {
            android.app.AlertDialog question = shareQuestion;
            shareQuestion = null;
            question.dismiss();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (rules != null) rules.resume();
        // Back from the background: a picture that missed its deadline is dropped, never delivered late.
        if (pending.resumed(SystemClock.elapsedRealtime()) == PendingShare.Outcome.FAILED && bridge != null) {
            shareFailed();
        }
        // Only on Home or the checker: a picker or system dialog closing also lands here, and the note never replaces
        // the page it returns to (the next Home reports it instead).
        if (bridge != null && ShareImage.reportsLostShareOn(bridge.getWebView().getUrl(), bridge.getLocalUrl(),
                getString(R.string.keepwise_site))) {
            reportLostShare();
        }
        // After the account check above (rules.resume): a hand-over the last run didn't finish. Only on the plain Home,
        // with no widget page or reminder tap on its way; else kept for the next plain Home.
        reportLeftOver();
        // The font size changed in Settings while the app was away: later pages and the page showing now follow it.
        if (bridge != null) textSize.refresh(bridge.getWebView(), textSizeOrigins, getResources().getConfiguration());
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
        // Q02 J01-8: leaving the app drops a share still waiting for "Check it"; it is never asked about again.
        dropHeldShare();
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
        dropHeldShare();
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        leftOvers.ended();
    }

    /**
     * J01-3: emergency help (Home's link, any link to the bundled emergency.html, or Help from the site) opens its own
     * screen, EmergencyActivity, never the main web view. A picture still waiting or being read is dropped, so its
     * delivery or failure note can't land afterwards.
     */
    void openEmergencyScreen() {
        openEmergencyScreen(null);
    }

    /** H10 J01-3: section is one of EmergencyCalls.EMERGENCY_SECTIONS, or null for the top of the page. */
    void openEmergencyScreen(String section) {
        ReminderTaps.superseded();
        dropHeldShare();
        leftOvers.ended();
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        startActivity(EmergencyActivity.intent(this, section));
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
        dropHeldShare();
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        rules.openFromWidget(page);
    }

    /**
     * "Check with KeepWise" from another app's share sheet. Q02 J01-8: what was shared is held in memory and shown
     * only after the family answers "Check it" (askBeforeShowing); then it goes to the checker in memory, never in
     * the address.
     */
    private void openShared(Intent intent) {
        // Take what was shared and wipe the whole payload from the Intent the Activity keeps (text, HTML, ClipData,
        // picture link), before anything else, so nothing shared stays behind whatever happens next.
        SharedPayload shared = SharedPayload.take(intent);
        if (shared == null) return;
        // A new share: one the last run didn't finish is never reported over it.
        leftOver = null;
        leftOvers.ended();
        // A new share replaces anything still waiting: in the app, in a read still running, and in the page, and
        // a reminder tap that hasn't opened check-in yet (J01-3).
        ReminderTaps.superseded();
        dropHeldShare();
        pending.cancel();
        reads.replace(bridge == null ? null : bridge.getWebView());
        // Until the checker is live on the release site, and the question's words are approved (ShareHold.APPROVED),
        // say checking opens soon: nothing shared is ever shown.
        if (!Boolean.parseBoolean(getString(R.string.keepwise_checker_live)) || !ShareHold.APPROVED) {
            if (bridge != null) showHomeNote("checker-soon");
            return;
        }
        if (ShareImage.isImage(shared.type)) {
            openSharedImage(shared.stream);
            return;
        }
        if (!ShareLink.isPlainText(shared.type)) return;
        ShareHold text = ShareHold.text(shared.text == null ? null : shared.text.toString(), SystemClock.elapsedRealtime());
        if (text == null || bridge == null) return;
        askBeforeShowing(text);
    }

    /** Q02 J01-8: holds the share in memory and asks. "Not now" (or Back) drops it; "Check it" shows it. */
    private void askBeforeShowing(ShareHold share) {
        dropHeldShare();
        if (share == null || bridge == null || isFinishing()) return;
        held = share;
        shareIsText = share.kind == ShareHold.Kind.TEXT;
        android.app.AlertDialog question = new android.app.AlertDialog.Builder(this)
            .setTitle(ShareHold.TITLE)
            .setNegativeButton(ShareHold.NOT_NOW, (dialog, which) -> held = null)
            .setPositiveButton(ShareHold.CHECK, (dialog, which) -> showHeldShare())
            .setOnCancelListener(dialog -> held = null)
            .create();
        question.setOnDismissListener(dialog -> { if (shareQuestion == dialog) shareQuestion = null; });
        shareQuestion = question;
        question.show();
    }

    /**
     * Q03 J01-6: words typed into the bundled Home's check box go to the checker the same way as a share: held in
     * memory and handed over once by share-text-handover.js, never in the address. Anything older still waiting is
     * replaced. The family typed it themselves, so there is no "Check it" question. False if it can't go.
     */
    boolean checkTypedText(String text, boolean cut) {
        if (bridge == null || isFinishing() || !Boolean.parseBoolean(getString(R.string.keepwise_checker_live))) return false;
        ShareHold share = ShareHold.typed(text, cut, SystemClock.elapsedRealtime());
        if (share == null) return false;
        shareIsText = true;
        leftOver = null;
        ReminderTaps.superseded();
        dropHeldShare();
        pending.cancel();
        reads.replace(bridge.getWebView());
        held = share;
        showHeldShare();
        return true;
    }

    /** "Check it": the held share goes to the checker in memory, if it is still in time and the phone is online. */
    private void showHeldShare() {
        ShareHold share = held;
        held = null;
        if (share == null || bridge == null || isFinishing()) return;
        if (!share.inTime(SystemClock.elapsedRealtime())) {
            shareFailed();
            return;
        }
        // Offline: don't load the checker; show the home screen's offline note. The share is dropped.
        if (!isOnline()) {
            showHomeNote("offline-share");
            return;
        }
        String site = getString(R.string.keepwise_site);
        long deadline = System.currentTimeMillis() + ShareImage.DELIVERY_WINDOW_MS;
        String script;
        if (share.kind == ShareHold.Kind.TEXT) {
            script = ShareLink.handOverScript(textHandOverTemplate, site, share.content, share.cut, deadline);
        } else {
            byte[] jpeg;
            try {
                jpeg = java.util.Base64.getDecoder().decode(share.content);
            } catch (IllegalArgumentException e) {
                jpeg = null;
            }
            script = jpeg == null ? null : ShareImage.handOverScript(handOverTemplate, site, jpeg, deadline);
        }
        deliverShare(site, script, SystemClock.elapsedRealtime() + ShareImage.DELIVERY_WINDOW_MS, share.fragment());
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
        // The clock starts when the picture is shared, not when the page loads. Q02 J01-8: once read, it is held
        // (as base64, in memory) and only shown after "Check it".
        final long sharedAt = SystemClock.elapsedRealtime();
        reads.submit(signal -> {
            byte[] jpeg = shrink(stream, signal);
            return jpeg == null || jpeg.length == 0 || jpeg.length > ShareImage.MAX_BYTES ? null
                : java.util.Base64.getEncoder().encodeToString(jpeg);
        }, base64 -> {
            // The read finished after KeepWise left the screen: the picture is dropped, as on iOS, never asked about
            // on a stopped screen.
            if (!getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED)) return;
            ShareHold picture = ShareHold.image(base64, sharedAt);
            if (picture == null) showHomeNote("share-failed");
            else askBeforeShowing(picture);
        });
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

    /** A picture's or text's filled-in hand-over script: to the checker opened with its marker, before expires. */
    private void deliverShare(String site, String script, long expires, String fragment) {
        if (bridge == null || isFinishing()) return;
        if (script == null || SystemClock.elapsedRealtime() > expires) {
            shareFailed();
            return;
        }
        // Kept until the share ends: if KeepWise closes first, the next start says so (LostAfterRestart).
        leftOvers.started(shareIsText, bootCount(), SystemClock.elapsedRealtime());
        WebView webView = bridge.getWebView();
        // Already on the checker: changing only the #fragment wouldn't reload the page, so hand it over directly.
        if (webView.getProgress() == 100 && ShareImage.isCheckerPage(webView.getUrl(), site, false)) {
            runHandOver(webView, script);
            return;
        }
        pending.await(script, expires, fragment);
        String checker = site + ShareImage.CHECK_PATH + "#" + fragment;
        if (rules != null) {
            rules.openingShare();
            rules.siteLoadRequested(checker);
        }
        webView.loadUrl(checker);
    }

    /**
     * Q03 J01-7 (second reading): runs a filled-in hand-over script (www/share-handover.js, share-text-handover.js).
     * The script answers "failed" when the page is not the checker on the app's own site (an unexpected path); the
     * share was not checked, so the home screen's existing "couldn't check" note shows.
     */
    private void runHandOver(WebView view, String script) {
        int generation = reads.shareGeneration;
        handOverWatch.start(generation, SystemClock.elapsedRealtime() + ShareImage.WATCH_FOR_MS);
        view.evaluateJavascript(script, value -> {
            if (generation != reads.shareGeneration) return;
            if (!ShareImage.handOverFailed(value)) { watchHandOver(view, generation); return; }
            handOverWatch.stop();
            shareFailed();
        });
    }

    /**
     * Keeps asking the page (ShareImage.STATE_PROBE) until the share is delivered or the page gives up. A page that
     * stops being the checker, or a main-frame load meanwhile (onPageStarted), ends it with the "couldn't check" note.
     */
    private void watchHandOver(WebView view, int generation) {
        view.postDelayed(() -> {
            if (!handOverWatch.watching(generation) || generation != reads.shareGeneration || bridge == null || isFinishing()) return;
            view.evaluateJavascript(ShareImage.STATE_PROBE, value -> {
                switch (handOverWatch.answer(generation, value, SystemClock.elapsedRealtime())) {
                    case NOTE: shareFailed(); break;
                    case KEEP: watchHandOver(view, generation); break;
                    // An old answer never ends a newer share's marker.
                    default: if (generation == reads.shareGeneration) leftOvers.ended(); break;
                }
            });
        }, ShareImage.WATCH_EVERY_MS);
    }

    /** Q03: a share lost before the checker loaded is reported once, only if no newer share has started since. */
    private void reportLostShare() {
        int lost = lostGeneration;
        lostGeneration = -1;
        if (lost < 0 || lost != reads.shareGeneration || bridge == null || isFinishing()) return;
        shareIsText = lostWasText;
        shareFailed();
    }

    /** The share wasn't checked: the home screen's "couldn't check" note (text has its own line, ShareHold). */
    private void shareFailed() {
        boolean sharesOpen = Boolean.parseBoolean(getString(R.string.keepwise_checker_live)) && ShareHold.APPROVED;
        showHomeNote(ShareHold.failureNote(shareIsText, sharesOpen));
        leftOvers.ended();
    }

    /**
     * Dry run 28 Dec: a hand-over the last run didn't finish, reported once after the account check (an account that
     * changed while closed has dropped it by then). Its note's words await approval: until then, nothing.
     */
    private void reportLeftOver() {
        if (leftOver == null || bridge == null || isFinishing()) return;
        if (rules == null || !rules.signInLooked()) return;
        // Only the plain Home, and not while a widget's page or a reminder's check-in is still on its way to replace it
        // (a cold start from either still shows Home first).
        if (!ShareImage.isPlainHome(bridge.getWebView().getUrl(), bridge.getLocalUrl())) return;
        if (rules.widgetPageOnItsWay() || ReminderTaps.pending()) return;
        LostAfterRestart.Left left = leftOver;
        leftOver = null;
        // Kept waiting past the hour: too old to say now.
        if (!left.fresh(SystemClock.elapsedRealtime())) return;
        if (!LostAfterRestart.APPROVED || !sharesOpen()) return;
        shareIsText = left.text;
        showHomeNote(LostAfterRestart.NOTE);
    }

    private boolean sharesOpen() {
        return Boolean.parseBoolean(getString(R.string.keepwise_checker_live)) && ShareHold.APPROVED;
    }

    /** Which boot this is (Settings.Global.BOOT_COUNT), or -1: elapsed time is only compared within one boot. */
    private int bootCount() {
        try {
            return Settings.Global.getInt(getContentResolver(), Settings.Global.BOOT_COUNT, -1);
        } catch (RuntimeException e) {
            return -1;
        }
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
        // Home replaces the page: whatever a hand-over was still waiting for is over (and isn't reported twice).
        handOverWatch.stop();
        // So is the share: the next start never says KeepWise closed.
        leftOvers.ended();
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
        // roll-112 Q03 J01-5: if store-guard.js can't be read, hide every buying selector it hides, and every commercial
        // part whole (prices included), since the fallback can't sort prices from scam amounts. Android never buys.
        "(function(){var s=document.createElement('style');s.textContent='[data-kw-buy],[data-buy],[data-kw-store-price],[data-kw-commercial],[data-offer],.price-card,[data-member-box],[data-key-info],[data-kw-apple-paywall],a[href^=\"/gift\"],a[href*=\"keepwise.uk/gift\"],a[href*=\"keepwise.uk/api/billing\"],a[href^=\"/pricing\"],a[href^=\"/checkout\"],a[href^=\"/api/billing\"],a[href*=\"keepwise.uk/pricing\"],a[href*=\"keepwise.uk/checkout\"],a[href*=\"stripe.com\"],form[action*=\"/api/billing\"],form[action*=\"stripe.com\"]{display:none!important}';document.documentElement.appendChild(s);})();";
}
