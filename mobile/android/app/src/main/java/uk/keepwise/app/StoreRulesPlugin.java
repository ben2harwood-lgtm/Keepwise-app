package uk.keepwise.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintJobInfo;
import android.print.PrintManager;
import android.os.SystemClock;
import android.view.View;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ProviderInfo;
import android.database.Cursor;
import android.os.Process;
import android.provider.DocumentsContract;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/** The destinations and authentication decisions stay native. No URL argument from JS. */
@CapacitorPlugin(name = "StoreRules")
public class StoreRulesPlugin extends Plugin {
    private final HouseholdLock session = new HouseholdLock();
    private String pending;
    private PluginCall prompt;
    private String promptPage;
    private CancellationSignal cancellation;
    private boolean away;
    private boolean awaitingLockPage;
    // After a successful unlock: drop the spent lock screen from Back history once the destination loads.
    private String afterUnlock;
    // A share is about to replace the page: a re-lock queued for the page being left must not run after it.
    private boolean shareNavigation;
    private long shareAt;
    private int lockLoad;

    // A8: one save or print sheet at a time. The pending save is held only here, never in Capacitor's saved calls,
    // so it is not written into the saved instance state and nothing can be written after the activity is rebuilt.
    private PluginCall saving;
    private PluginCall printing;
    private PrintJob printJob;
    private ActivityResultLauncher<Intent> savePicker;
    // J08-9: an accepted write belongs to the process, not to this activity. It runs to the end on one shared
    // worker even if the activity is rebuilt, and until it ends no save or print can start, in any activity.
    private static final ExecutorService FILE_WRITER = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean WRITING = new AtomicBoolean();
    // J01-1: set once, in load(), only if the main-frame-only listener bridge is confirmed (see mainFrameOnlyBridge).
    private boolean listenerBridge;
    // J01-4: a save belongs to the page and the unlocked session that started it. The picker's destination waits
    // here until onResume has run the lock check; a re-lock in between (lockEpoch moves on) or another page refuses it.
    private String savingPage;
    private int savingEpoch;
    private int lockEpoch;
    private Uri picked;

    @Override public void load() {
        ((MainActivity) getActivity()).rules = this;
        // Registered here (during onCreate). A result that arrives for an activity rebuilt after the picker opened
        // finds no pending save and is ignored: the pending call died with the old activity.
        savePicker = getActivity().registerForActivityResult(new ActivityResultContracts.StartActivityForResult(),
            this::saveResult);
        // Capacitor has already set up its bridge (before plugins load). Repeat its listener registration, with the
        // same origin rules, under another name, and take it away again.
        WebView web = view();
        listenerBridge = StoreRules.listenerBridgeConfirmed(
            WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER),
            getBridge().getConfig().isUsingLegacyBridge(),
            () -> {
                WebViewCompat.addWebMessageListener(web, "keepwiseBridgeCheck", getBridge().getAllowedOriginRules(),
                    (source, message, origin, mainFrame, reply) -> { });
                WebViewCompat.removeWebMessageListener(web, "keepwiseBridgeCheck");
            });
    }

    private WebView view() { return getBridge().getWebView(); }
    private String local(String page) { return getBridge().getLocalUrl() + "/" + page; }

    private boolean home(String url) {
        return local("index.html").equals(url) || local("").equals(url) || getBridge().getLocalUrl().equals(url);
    }

    private boolean available() {
        KeyguardManager manager = getContext().getSystemService(KeyguardManager.class);
        return manager == null || manager.isDeviceSecure();
    }

    private boolean enabled() {
        return !getActivity().getPreferences(Context.MODE_PRIVATE).getBoolean("lockDisabled", false) && available();
    }

    // A6: the one course number the bundled home shows ("Continue where you left off"). 0 to 10 only, 0 = none.
    // The website sets it when its Home tab opens the bundled home, and clears it when progress is forgotten.
    private static final String COURSE = "kw.course";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("keepwise_app", Context.MODE_PRIVATE);
    }

    private void saveCourse(int course) {
        if (course >= 1 && course <= 10) prefs().edit().putInt(COURSE, course).apply();
        else prefs().edit().remove(COURSE).apply();
    }

    // These destinations are fixed. Never accept a URL from the page.
    @PluginMethod
    public void openHome(PluginCall call) {
        Integer course = call.getInt("course");
        if (course != null && course >= 0 && course <= 10) saveCourse(course);
        getActivity().runOnUiThread(() -> {
            call.resolve();
            // Home replaces the page: a queued lock screen must not overwrite Home or keep it hidden.
            supersedeQueuedLock();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/index.html");
        });
    }

    @PluginMethod
    public void openCheckIn(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            call.resolve();
            // A reminder tap replaces the page: a lock screen still queued for the page being left must not
            // overwrite check-in, nor leave the view hidden waiting for a lock screen that never comes.
            supersedeQueuedLock();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/check-in.html");
        });
    }

    // Help from any website page opens the bundled contacts, which work with no connection.
    @PluginMethod
    public void openEmergency(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            call.resolve();
            // Help replaces the page: a queued lock screen must not overwrite emergency help or keep it hidden.
            supersedeQueuedLock();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/emergency.html");
        });
    }

    // A4: whether the website has a saved household plan for offline use. Only a yes or no, never a URL or data.
    private static final String PLAN_SAVED = "kw.planSaved";

    @PluginMethod
    public void setPlanSaved(PluginCall call) {
        boolean saved = Boolean.TRUE.equals(call.getBoolean("saved"));
        getContext().getSharedPreferences("keepwise_app", Context.MODE_PRIVATE).edit().putBoolean(PLAN_SAVED, saved).apply();
        call.resolve();
    }

    @PluginMethod
    public void planSaved(PluginCall call) {
        JSObject result = new JSObject();
        result.put("saved", getContext().getSharedPreferences("keepwise_app", Context.MODE_PRIVATE).getBoolean(PLAN_SAVED, false));
        call.resolve(result);
    }

    @PluginMethod
    public void courseResume(PluginCall call) {
        int course = prefs().getInt(COURSE, 0);
        JSObject result = new JSObject();
        result.put("course", course >= 0 && course <= 10 ? course : 0);
        call.resolve(result);
    }

    @PluginMethod
    public void forgetCourse(PluginCall call) {
        saveCourse(0);
        call.resolve();
    }

    @Override public Boolean shouldOverrideLoad(Uri url) {
        String target = url == null ? null : url.toString();
        if (StoreRules.isBlocked(target)) return Boolean.TRUE;
        return intercept(target) ? Boolean.TRUE : null;
    }

    private boolean intercept(String target) {
        if (!HouseholdLock.requiresUnlock(target) || session.unlocked || !enabled()) return false;
        if (awaitingLockPage || StoreRules.isBlocked(target) ||
                !target.startsWith(getContext().getString(R.string.keepwise_site) + "/")) return true;
        pending = target;
        awaitingLockPage = true;
        view().setVisibility(View.INVISIBLE);
        int token = ++lockLoad;
        view().post(() -> { if (token == lockLoad && awaitingLockPage) view().loadUrl(local("lock.html")); });
        return true;
    }

    /** Called just before a share loads the checker or a Home note (neither is protected). */
    void openingShare() {
        shareNavigation = true;
        shareAt = SystemClock.elapsedRealtime();
        supersedeQueuedLock();
    }

    /** An unprotected destination is about to load: drop a lock-screen load still queued for the page being left. */
    private void supersedeQueuedLock() {
        lockLoad++;
        if (awaitingLockPage) {
            awaitingLockPage = false;
            pending = null;
        }
    }

    /** The page on screen is protected and the session is locked: it must not be shown. */
    private boolean lockedHere() {
        return HouseholdLock.requiresUnlock(view().getUrl()) && !session.unlocked && enabled();
    }

    void pageStarted(String url) {
        if (prompt != null) cancelPrompt();
        if (shareNavigation && !local("lock.html").equals(url)) shareNavigation = false;
        if (awaitingLockPage) return;
        if (!local("lock.html").equals(url)) pending = null;
        checkHistory(url);
    }

    void checkHistory(String url) {
        // A share to the open checker or Home only changes the #fragment, which never calls onPageStarted or
        // onPageLoaded: clear the flag here too, and show the page, or nothing else would.
        boolean shareArrived = shareNavigation && !local("lock.html").equals(url);
        if (shareArrived) shareNavigation = false;
        if (awaitingLockPage || StoreRules.isBlocked(url)) return;
        if (!intercept(url) && shareArrived && !away) view().setVisibility(View.VISIBLE);
    }

    void pageLoaded(WebView web) {
        if (afterUnlock != null && !local("lock.html").equals(web.getUrl()) && !local("lock.html#card").equals(web.getUrl())) {
            afterUnlock = null;
            web.clearHistory();
        }
        if (awaitingLockPage) {
            if (!local("lock.html").equals(web.getUrl())) return;
            awaitingLockPage = false;
            web.clearHistory();
        }
        if (!intercept(web.getUrl()) && !away) web.setVisibility(View.VISIBLE);
    }

    void cover() {
        away = true;
        view().setVisibility(View.INVISIBLE);
    }

    void leave() {
        cover();
        session.leave(SystemClock.elapsedRealtime());
        // On older devices the system credential Activity itself backgrounds KeepWise.
        if (cancellation != null) cancelPrompt();
    }

    void resume() {
        away = false;
        boolean wasUnlocked = session.unlocked;
        session.resume(SystemClock.elapsedRealtime());
        // Only a session that has just re-locked can have protected pages in its history. A session that was never
        // unlocked cannot, so its history (Home, the checker, public pages) is kept for Back.
        if (wasUnlocked && !session.unlocked) lockEpoch++;
        if (wasUnlocked && !session.unlocked && enabled() && view().canGoBack()) view().clearHistory();
        // A locked page being left is about to be replaced by a share: stay covered until the share's page loads
        // (re-locking here would queue a lock screen over the share). Only for a share that has just started: a
        // flag left over from an earlier share never keeps the view hidden. Any other page (Home, the checker)
        // shows now: a share that only changes its #fragment never fires onPageLoaded.
        if (shareNavigation && lockedHere() && SystemClock.elapsedRealtime() - shareAt < 2_000) {
            long at = shareAt;
            // If the share never replaces the page, fall back to the normal check (the lock screen) in time.
            view().postDelayed(() -> {
                if (shareNavigation && shareAt == at && !away) {
                    shareNavigation = false;
                    showUnlessLocked();
                }
            }, 2_000);
            acceptPickedSave();
            return;
        }
        shareNavigation = false;
        showUnlessLocked();
        // J01-4: only now, after the lock check, may a destination chosen while away be written to.
        acceptPickedSave();
    }

    private void showUnlessLocked() {
        if (!awaitingLockPage && !intercept(view().getUrl())) view().setVisibility(View.VISIBLE);
    }

    @PluginMethod public void lockStatus(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!home(view().getUrl())) { call.reject("Home only"); return; }
            JSObject response = new JSObject();
            response.put("available", available());
            response.put("enabled", enabled());
            call.resolve(response);
        });
    }

    // A4: true only while the lock is in force and has been passed in this session. Off, unavailable or locked:
    // false, so a switched-off lock never opens the plan offline. Only the boolean, and only to the bundled pages
    // or the KeepWise site.
    @PluginMethod public void householdUnlocked(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            String page = view().getUrl();
            if (page == null || !(page.startsWith(getBridge().getLocalUrl() + "/") ||
                    page.startsWith(getContext().getString(R.string.keepwise_site) + "/"))) {
                call.reject("Not available here");
                return;
            }
            JSObject response = new JSObject();
            response.put("unlocked", session.unlocked && enabled());
            call.resolve(response);
        });
    }

    @PluginMethod public void unlock(PluginCall call) {
        getActivity().runOnUiThread(() -> authenticate(call, false));
    }

    @PluginMethod public void changeLock(PluginCall call) {
        getActivity().runOnUiThread(() -> authenticate(call, true));
    }

    private void authenticate(PluginCall call, boolean changing) {
        String page = view().getUrl();
        boolean valid = changing ? home(page) : local("lock.html").equals(page) || local("lock.html#card").equals(page);
        if (!valid || prompt != null || !available()) { call.reject("Authentication unavailable"); return; }
        prompt = call;
        promptPage = page;
        String title = changing ? "Change the household lock setting." : "Unlock your household plan or code word card.";
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                cancellation = new CancellationSignal();
                new BiometricPrompt.Builder(getContext())
                    .setTitle(title)
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG |
                        BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                    .build().authenticate(cancellation, getActivity().getMainExecutor(),
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                                finish(call, true);
                            }
                            @Override public void onAuthenticationError(int code, CharSequence message) {
                                finish(call, false);
                            }
                        });
            } else {
                // API 26–29 cannot request the strong-only combination. Never accept a weak biometric.
                Intent intent = getContext().getSystemService(KeyguardManager.class)
                    .createConfirmDeviceCredentialIntent(title, null);
                if (intent == null) finish(call, false);
                else startActivityForResult(call, intent, "credentialResult");
            }
        } catch (RuntimeException error) {
            finish(call, false);
        }
    }

    @ActivityCallback private void credentialResult(PluginCall call, ActivityResult result) {
        finish(call, result.getResultCode() == Activity.RESULT_OK);
    }

    void cancelPrompt() {
        CancellationSignal signal = cancellation;
        finish(prompt, false);
        if (signal != null) signal.cancel();
    }

    private void finish(PluginCall call, boolean success) {
        if (call == null || prompt != call) return;
        prompt = null;
        cancellation = null;
        success = success && promptPage.equals(view().getUrl());
        if (success && home(promptPage)) {
            getActivity().getPreferences(Context.MODE_PRIVATE).edit().putBoolean("lockDisabled", enabled()).apply();
            session.unlocked = false;
            view().clearHistory();
        } else if (success && local("lock.html").equals(promptPage)) {
            success = pending != null;
            if (success) {
                // Also forgets time spent in the system credential screen (API 26-29), so onResume() can't re-lock.
                session.unlock();
                afterUnlock = pending;
                view().loadUrl(pending);
                pending = null;
            }
        }
        JSObject response = new JSObject();
        response.put("success", success);
        call.resolve(response);
    }

    // ---- A8: save and print, for the KeepWise site only ----

    /** The page on screen is on the KeepWise site (the site half of householdUnlocked's check). UI thread only. */
    private boolean onKeepWiseSite() {
        String page = view().getUrl();
        return page != null && page.startsWith(getContext().getString(R.string.keepwise_site) + "/");
    }

    private boolean sheetOpen() { return saving != null || printing != null || WRITING.get(); }

    /**
     * J08-3: plugin calls can only have come from the main frame of an allowed origin. Capacitor delivers them that
     * way only through the WebMessageListener bridge (it drops sub-frame messages and checks the sender's origin).
     * The older JavascriptInterface bridge is reachable from every frame and says nothing about the sender, so save
     * and print are refused there. J01-1: Capacitor also falls back to that older bridge, silently, when registering
     * the listener fails, so a positive check is needed (load(): WEB_MESSAGE_LISTENER supported, not the legacy
     * bridge, and the same registration succeeded). Without it, fileSupport, saveFile and print all refuse.
     */
    private boolean mainFrameOnlyBridge() {
        return listenerBridge;
    }

    /** J08-3: the app is covered, the lock screen is up or on its way, or a locked page is on screen. UI thread. */
    private boolean filesBlocked() {
        return away || awaitingLockPage || prompt != null || view().getVisibility() != View.VISIBLE || lockedHere();
    }

    /** J08-10: the device has the printing feature and its print service. */
    private boolean canPrint() {
        return getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_PRINTING) &&
            getContext().getSystemService(PrintManager.class) != null;
    }

    /** Save and print may start: main-frame bridge, the KeepWise site on screen, nothing locked or covered. */
    private boolean filesAllowed() {
        return mainFrameOnlyBridge() && onKeepWiseSite() && !filesBlocked();
    }

    @PluginMethod public void fileSupport(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!mainFrameOnlyBridge() || !onKeepWiseSite()) { call.reject("unavailable"); return; }
            JSObject response = new JSObject();
            response.put("save", true);
            // J08-10: only offer print where the device can actually print.
            response.put("print", canPrint());
            call.resolve(response);
        });
    }

    /**
     * Opens the system save-to-file picker (ACTION_CREATE_DOCUMENT) for one file. No temporary file, no
     * FileProvider: the bytes are decoded only once a destination is chosen, written straight to it, then dropped.
     */
    @PluginMethod public void saveFile(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!filesAllowed()) { call.reject("unavailable"); return; }
            if (sheetOpen()) { call.reject("busy"); return; }
            // J08-8: claimed before any expensive work. The name, type and base64 (up to about 14 million
            // characters) are checked on the worker, never on the UI thread.
            saving = call;
            savingPage = view().getUrl();
            savingEpoch = lockEpoch;
            String name = call.getString("name");
            String requested = call.getString("type");
            String base64 = call.getString("base64");
            Activity activity = getActivity();
            FILE_WRITER.execute(() -> {
                String type = StoreRules.fileMimeType(name, requested);
                boolean valid = type != null && StoreRules.base64FileSize(base64) >= 0;
                if (activity.isFinishing() || activity.isDestroyed()) return;
                activity.runOnUiThread(() -> {
                    if (saving != call) return;
                    if (!valid) { saving = null; call.reject("failed"); return; }
                    // Still allowed now the check is done (the page may have changed or been covered meanwhile).
                    if (!filesAllowed()) { saving = null; call.reject("unavailable"); return; }
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(type)
                        .putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        savePicker.launch(intent);
                    } catch (ActivityNotFoundException | IllegalStateException e) {
                        saving = null;
                        call.reject("unavailable");
                    }
                });
            });
        });
    }

    private void saveResult(ActivityResult result) {
        PluginCall call = saving;
        saving = null;
        // The activity was rebuilt while the picker was open, so its save is gone: write nothing. The chosen
        // document is left alone.
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            JSObject response = new JSObject();
            response.put("outcome", "cancelled");
            call.resolve(response);
            return;
        }
        Intent data = result.getData();
        Uri target = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null) { call.reject("failed"); return; }
        // J01-6: the write grant must come with this result, not from an earlier one.
        if ((data.getFlags() & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == 0) { call.reject("failed"); return; }
        // J01-4: Android delivers the result before onResume. Hold the destination (and keep save and print busy)
        // until resume() has checked the lock; if the app was never left, check now.
        saving = call;
        picked = target;
        if (!away) acceptPickedSave();
    }

    /** J01-4: write to the chosen destination only if the page and unlocked session that asked are still here. */
    private void acceptPickedSave() {
        PluginCall call = saving;
        Uri target = picked;
        if (call == null || target == null) return;
        picked = null;
        if (!filesAllowed() || savingEpoch != lockEpoch || savingPage == null || !savingPage.equals(view().getUrl())) {
            saving = null;
            call.reject("unavailable");
            return;
        }
        // A write left running by an earlier, rebuilt activity: never two at once.
        if (!WRITING.compareAndSet(false, true)) { saving = null; call.reject("busy"); return; }
        // The next save waits until this write has finished (saving stays set).
        Context context = getContext().getApplicationContext();
        Activity activity = getActivity();
        String base64 = call.getString("base64");
        call.getData().remove("base64");
        FILE_WRITER.execute(() -> {
            boolean done;
            try {
                done = writeNewDocument(context, target, base64);
            } finally {
                WRITING.set(false);
            }
            // The activity that asked has gone: the write still finished, but nobody is told.
            if (activity.isFinishing() || activity.isDestroyed()) return;
            activity.runOnUiThread(() -> {
                if (saving != call) return;
                saving = null;
                if (done) {
                    JSObject response = new JSObject();
                    response.put("outcome", "shared");
                    call.resolve(response);
                } else {
                    call.reject("failed");
                }
            });
        });
    }

    /**
     * J08-1: writes only into a new, empty document, so an existing backup is never truncated or overwritten (the
     * picker can hand back an existing file). Opened with "w", never "wt". On a failed write the provider is told
     * (closeWithError, where it supports it) and the call fails; nothing is deleted. Worker thread only.
     */
    private static boolean writeNewDocument(Context context, Uri target, String base64) {
        // J08-2: only a content:// document that the picker granted this app write access to, and never one of the
        // app's own providers (where the app's own access would apply).
        boolean document;
        try {
            document = DocumentsContract.isDocumentUri(context, target);
        } catch (RuntimeException e) {
            document = false;
        }
        boolean granted = context.checkUriPermission(target, Process.myPid(), Process.myUid(),
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == PackageManager.PERMISSION_GRANTED;
        if (!StoreRules.isSaveTarget(target.getScheme(), target.getAuthority(), document, granted, ownAuthorities(context))) {
            return false;
        }
        ContentResolver resolver = context.getContentResolver();
        if (!StoreRules.isFreshDocument(documentSize(resolver, target))) return false;
        byte[] bytes;
        try {
            bytes = StoreRules.decodeFile(base64);
        } catch (OutOfMemoryError e) {
            bytes = null;
        }
        if (bytes == null) return false;
        ParcelFileDescriptor file = null;
        boolean written = false;
        try {
            file = resolver.openFileDescriptor(target, "w");
            if (file != null) {
                // Not closed itself: the descriptor stays owned by `file`, which is closed (or closed with an error) below.
                FileOutputStream out = new FileOutputStream(file.getFileDescriptor());
                out.write(bytes);
                out.flush();
                written = true;
            }
        } catch (Exception | OutOfMemoryError e) {
            written = false;
        }
        if (file == null) return false;
        try {
            if (written) file.close();
            else file.closeWithError("Save failed");
        } catch (IOException e) {
            written = false;
        }
        return written;
    }

    /** The authorities of this app's own content providers, or null if they can't be read. */
    private static Set<String> ownAuthorities(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), PackageManager.GET_PROVIDERS);
            Set<String> authorities = new HashSet<>();
            if (info.providers != null) {
                for (ProviderInfo provider : info.providers) {
                    if (provider.authority != null) authorities.addAll(Arrays.asList(provider.authority.split(";")));
                }
            }
            return authorities;
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            return null;
        }
    }

    /** The document's size in bytes, or null if the provider doesn't say. */
    private static Long documentSize(ContentResolver resolver, Uri target) {
        try (Cursor cursor = resolver.query(target, new String[] { DocumentsContract.Document.COLUMN_SIZE }, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst() || cursor.isNull(0)) return null;
            return cursor.getLong(0);
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Prints the page on screen with the system print sheet. Creates no file of its own. */
    @PluginMethod public void print(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!filesAllowed()) { call.reject("unavailable"); return; }
            if (sheetOpen()) { call.reject("busy"); return; }
            if (!canPrint()) { call.reject("unavailable"); return; }
            PrintManager manager = getContext().getSystemService(PrintManager.class);
            String jobName = "KeepWise";
            PrintDocumentAdapter adapter = new FinishingAdapter(view().createPrintDocumentAdapter(jobName), call);
            printing = call;
            PrintJob job;
            try {
                job = manager.print(jobName, adapter, new PrintAttributes.Builder().build());
            } catch (RuntimeException e) {
                job = null;
            }
            // Already answered by its own callbacks: nothing more to do.
            if (printing != call) return;
            // J08-4: print() can return null when it fails. No sheet opened, so nothing would ever clear the busy state.
            if (job == null) {
                printing = null;
                printJob = null;
                call.reject("failed");
                return;
            }
            printJob = job;
        });
    }

    /**
     * The print sheet for this call has closed (its own onFinish), or we are back and it never said so: answer from
     * its job's state. J08-5: settles once, and only for the call it belongs to; a late callback from an earlier
     * print never answers a newer one.
     */
    private void printFinished(PluginCall call) {
        if (call == null || printing != call) return;
        PrintJob job = printJob;
        printing = null;
        printJob = null;
        if (job != null && job.isFailed()) { call.reject("failed"); return; }
        boolean sent = job != null && (job.isQueued() || job.isStarted() || job.isBlocked() || job.isCompleted());
        JSObject response = new JSObject();
        response.put("outcome", sent ? "opened" : "cancelled");
        call.resolve(response);
    }

    /**
     * J01-10: the adapter has finished, but the print spooler can publish the job's queued or completed state just
     * after. A job still only "created" gets the same bounded checks as a return to the app (if the app is away,
     * handleOnResume starts them); any other state is answered now.
     */
    private void printSheetClosed(PluginCall call) {
        if (call == null || printing != call) return;
        PrintJobInfo info = printJob == null ? null : printJob.getInfo();
        boolean stillCreated = info != null && info.getState() == PrintJobInfo.STATE_CREATED;
        if (!stillCreated) printFinished(call);
        else if (!away) checkPrintLater(call, 1);
    }

    @Override protected void handleOnResume() {
        super.handleOnResume();
        // Fallback only: if the print sheet has closed but the adapter never finished, don't stay "busy" for good.
        if (printing != null) checkPrintLater(printing, 1);
    }

    /**
     * J08-5: back in the app with this print still open. A job still only "created" (the sheet may be closing) is
     * checked again; after the last check the call is answered from the job's state, so a missing final callback
     * never leaves save and print busy.
     */
    private void checkPrintLater(PluginCall call, int check) {
        view().postDelayed(() -> {
            // Answered already, or the app was left again (its next return starts a new check).
            if (printing != call || away) return;
            PrintJobInfo info = printJob == null ? null : printJob.getInfo();
            boolean stillCreated = info != null && info.getState() == PrintJobInfo.STATE_CREATED;
            if (StoreRules.settlePrintNow(stillCreated, check)) printFinished(call);
            else checkPrintLater(call, check + 1);
        }, 3_000);
    }

    @Override protected void handleOnDestroy() {
        // A save whose picker is still open dies with the activity: nothing is written later. A write already
        // accepted finishes on the shared worker and keeps every new save and print waiting until it has (J08-9).
        saving = null;
        picked = null;
        printing = null;
        printJob = null;
        super.handleOnDestroy();
    }

    /** Passes everything to the web view's adapter and tells us when the print sheet has finished with it. */
    private final class FinishingAdapter extends PrintDocumentAdapter {
        private final PrintDocumentAdapter inner;
        private final PluginCall call;

        FinishingAdapter(PrintDocumentAdapter inner, PluginCall call) {
            this.inner = inner;
            this.call = call;
        }

        @Override public void onStart() { inner.onStart(); }

        @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
                CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
            inner.onLayout(oldAttributes, newAttributes, cancel, callback, extras);
        }

        @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancel,
                WriteResultCallback callback) {
            inner.onWrite(pages, destination, cancel, callback);
        }

        @Override public void onFinish() {
            inner.onFinish();
            getActivity().runOnUiThread(() -> printSheetClosed(call));
        }
    }
}
