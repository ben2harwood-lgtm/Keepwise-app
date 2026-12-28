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
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintJobInfo;
import android.print.PrintManager;
import android.os.SystemClock;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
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
import android.os.Looper;
import android.os.Process;
import android.provider.DocumentsContract;
import java.io.FileOutputStream;
import java.io.IOException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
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
    // J01-12, J01-13: one ticket per tap (fileTicket). A save, Save as PDF or print belongs to the generation its
    // ticket was used in: another page (or a return to the same address), a re-lock, an account change or the app
    // going to the background refuses it. The picker's destination waits here until onResume has run the lock check.
    private final FileTickets tickets = new FileTickets(new SecureRandom());
    private long savingGeneration = -1;
    // Our own folder picker or print sheet is in front: going behind it doesn't move the generation (a re-lock
    // when the app comes back still does).
    private boolean pickerOpen;
    // J01-5: the checked name and type of the file being saved, for createDocument.
    private String savingName;
    private String savingType;
    // J01-4: the save in progress is the page itself as a PDF (savePdf), not bytes from the web.
    private boolean savingPdf;
    // J01-4: a PDF being drawn gets at most this long. (Destroying the WebView makes its exporter answer failed.)
    private static final long PDF_TIME_LIMIT_MS = 60_000;
    // J01-5: the folder the family chose once (a tree URI with a persisted grant), in app-private preferences.
    private static final String SAVE_FOLDER = "kw.saveFolder";

    // Wording pending Ben's approval (content/claims/register.json). Neither shows, and Save as PDF isn't offered,
    // until its claim is approved; flip each flag only then (mobile/tests/store-rules.test.mjs checks they match).
    // CLM-414-001: the label the website shows for Save as PDF, handed over by fileSupport.
    static final boolean SAVE_AS_PDF_APPROVED = false;
    static final String SAVE_AS_PDF_LABEL = "Save as PDF to print";
    // CLM-414-002: the line shown before the folder picker opens the first time.
    static final boolean FOLDER_LINE_APPROVED = false;
    static final String FOLDER_LINE = "Choose a folder for your KeepWise files. Next time they’ll save there.";
    private Uri picked;

    // Q02 J01-1: who is signed in (a SHA-256 only, in memory), read from the site's sign-in cookies.
    private final SignInWatch signIn = new SignInWatch();
    // After an account change on a protected page: drop Back history once Home has loaded.
    private boolean freshHome;
    // Q02: the five-minute idle re-lock while the app is in front, checked every 30 seconds while unlocked.
    private static final long IDLE_CHECK_MS = 30_000;
    private final Runnable idleCheck = this::checkIdle;

    // J01-1: counts main-frame page loads (pageStarted). A call that was sent from one page and is handled after
    // another has started belongs to a page that has gone, so it is refused.
    private static volatile int pages;

    // J01-1 (as PR 418's J01-10): file calls that arrived through Capacitor's WebMessageListener (main frame, allowed
    // origins only), by callback id, with the page they came from. Capacitor falls back to a JavascriptInterface (any
    // frame) if the listener can't be registered; those calls arrive on another thread and are never recorded here.
    private static final Map<String, Integer> received = new ConcurrentHashMap<>();
    private static final Set<String> FILE_METHODS =
        new HashSet<>(Arrays.asList("fileSupport", "fileTicket", "saveFile", "print", "savePdf"));

    /** MainActivity runs this on every plugin call message before Capacitor's own handling. */
    static void received(JSObject message) {
        if (Looper.myLooper() != Looper.getMainLooper() || !"StoreRules".equals(message.getString("pluginId")) ||
                !FILE_METHODS.contains(message.getString("methodName"))) return;
        String id = message.getString("callbackId");
        if (id != null) received.put(id, pages);
    }

    /** The page a file call was recorded from, or null if it didn't come through the main-frame listener. Once. */
    static Integer takeReceived(String callbackId) {
        return callbackId == null ? null : received.remove(callbackId);
    }

    @Override public void load() {
        ((MainActivity) getActivity()).rules = this;
        // Registered here (during onCreate). A result that arrives for an activity rebuilt after the picker opened
        // finds no pending save and is ignored: the pending call died with the old activity.
        savePicker = getActivity().registerForActivityResult(new ActivityResultContracts.StartActivityForResult(),
            this::saveResult);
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
        // Q02 J01-1: an account change is acted on before the lock decides this navigation.
        checkAccount();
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
        moved();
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

    /** J01-12, J01-13: the generation moves on; every file ticket and running print or PDF drawing is dropped. */
    void moved() {
        tickets.bump();
    }

    void pageStarted(String url) {
        pages++;
        moved();
        checkAccount();
        if (prompt != null) cancelPrompt();
        if (shareNavigation && !local("lock.html").equals(url)) shareNavigation = false;
        if (awaitingLockPage) return;
        if (!local("lock.html").equals(url)) pending = null;
        checkHistory(url);
    }

    void checkHistory(String url) {
        // Same-document address changes (pushState, #fragment) and reloads come here too.
        moved();
        checkAccount();
        // A share to the open checker or Home only changes the #fragment, which never calls onPageStarted or
        // onPageLoaded: clear the flag here too, and show the page, or nothing else would.
        boolean shareArrived = shareNavigation && !local("lock.html").equals(url);
        if (shareArrived) shareNavigation = false;
        if (awaitingLockPage || StoreRules.isBlocked(url)) return;
        if (!intercept(url) && shareArrived && !away) view().setVisibility(View.VISIBLE);
    }

    void pageLoaded(WebView web) {
        checkAccount();
        if (freshHome && home(web.getUrl())) {
            freshHome = false;
            web.clearHistory();
        }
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
        // Behind our own folder picker or print sheet the page stays as it was; anything else moves the generation.
        // Not moved there on purpose: opening them stops this activity, so moving it would refuse every save and print
        // that uses them. Leaving the app from them is still covered: a re-lock on return moves it (resume()), and the
        // picked folder and the drawing are checked against the generation again then.
        if (!pickerOpen && printing == null) moved();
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
        if (wasUnlocked && !session.unlocked) moved();
        if (wasUnlocked && !session.unlocked && enabled() && view().canGoBack()) view().clearHistory();
        checkAccount();
        watchIdle();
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

    /** Q02 J01-1: reads the sign-in cookies (natively; they are HttpOnly) and acts if the account has changed. */
    private void checkAccount() {
        String cookies;
        try {
            cookies = CookieManager.getInstance().getCookie(getContext().getString(R.string.keepwise_site));
        } catch (RuntimeException e) {
            return;
        }
        if (signIn.changed(cookies)) accountChanged();
    }

    /**
     * Q02 J01-1: someone signed in, signed out or another adult signed in. Everything that belonged to the last one
     * stops at once: the household re-locks, an unlock prompt is cancelled, file tickets and print drawing are
     * dropped, a share waiting for the checker is dropped, the account's preferences are cleared (plan saved, course
     * resume, and the lock-off choice goes back to on), and a protected page on screen is covered and replaced by
     * Home with no Back history.
     */
    private void accountChanged() {
        session.unlocked = false;
        if (prompt != null) cancelPrompt();
        moved();
        MainActivity activity = (MainActivity) getActivity();
        activity.dropWaitingShare();
        prefs().edit().remove(PLAN_SAVED).remove(COURSE).apply();
        // The folder the last adult chose for saves: the next adult picks their own.
        String folder = prefs().getString(SAVE_FOLDER, null);
        if (folder != null) forgetFolder(getContext(), Uri.parse(folder));
        activity.getPreferences(Context.MODE_PRIVATE).edit().remove("lockDisabled").apply();
        WebView web = view();
        if (HouseholdLock.requiresUnlock(web.getUrl())) {
            web.setVisibility(View.INVISIBLE);
            supersedeQueuedLock();
            freshHome = true;
            web.post(() -> web.loadUrl(local("index.html")));
        } else {
            web.post(web::clearHistory);
        }
    }

    /** Q02: a touch, key or D-pad press anywhere in the app while it is in front (MainActivity). */
    void touched() {
        session.touched(SystemClock.elapsedRealtime());
    }

    private void watchIdle() {
        view().removeCallbacks(idleCheck);
        if (session.unlocked) view().postDelayed(idleCheck, IDLE_CHECK_MS);
    }

    /** Q02: five minutes in front with no touch while unlocked re-locks, as five minutes away does. */
    private void checkIdle() {
        // Not re-posted while in the background or locked; resume() starts it again.
        if (!session.unlocked || away) return;
        if (session.idle(SystemClock.elapsedRealtime())) {
            moved();
            if (enabled() && view().canGoBack()) view().clearHistory();
            showUnlessLocked();
            return;
        }
        view().postDelayed(idleCheck, IDLE_CHECK_MS);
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
            if (session.unlocked) moved();
            session.unlocked = false;
            view().clearHistory();
        } else if (success && local("lock.html").equals(promptPage)) {
            success = pending != null;
            if (success) {
                // Also forgets time spent in the system credential screen (API 26-29), so onResume() can't re-lock.
                session.unlock();
                session.touched(SystemClock.elapsedRealtime());
                watchIdle();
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
     * the listener fails, so each call also needs its own positive record (received, on the main thread). A call
     * without one is refused by fileSupport, saveFile and print alike.
     */
    private boolean mainFrameOnlyBridge() {
        return WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
            !getBridge().getConfig().isUsingLegacyBridge();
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

    /**
     * J01-4: print is off on pages the household lock protects while the lock is on, unlocked or not. The system print
     * preview runs in the print spooler, above the app: the app can't notice a re-lock while it is open (that is
     * only checked when the app itself comes back), can't reliably bring itself back in front from the background,
     * and pages already rendered in the preview (and a PDF saved from them) don't need the app again. Jobs already
     * sent are left alone. UI thread.
     */
    private boolean printOffHere() {
        return HouseholdLock.requiresUnlock(view().getUrl()) && enabled();
    }

    /** J01-4: Save as PDF is offered where print is off, once its label (CLM-414-001) is approved. UI thread. */
    private boolean pdfHere() {
        return SAVE_AS_PDF_APPROVED && printOffHere();
    }

    /** Save and print may start: main-frame bridge, the KeepWise site on screen, nothing locked or covered. */
    private boolean filesAllowed() {
        return mainFrameOnlyBridge() && onKeepWiseSite() && !filesBlocked();
    }

    @PluginMethod public void fileSupport(PluginCall call) {
        Integer page = takeReceived(call.getCallbackId());
        getActivity().runOnUiThread(() -> {
            if (page == null || page != pages) { call.reject("unavailable"); return; }
            if (!mainFrameOnlyBridge() || !onKeepWiseSite()) { call.reject("unavailable"); return; }
            JSObject response = new JSObject();
            response.put("save", true);
            // J08-10: only offer print where the device can actually print. J01-4: and not where print is off.
            response.put("print", canPrint() && !printOffHere());
            // J01-4: where print is off, the page can be saved as a PDF instead, once its label is approved.
            boolean pdf = pdfHere();
            response.put("pdf", pdf);
            if (pdf) response.put("pdfLabel", SAVE_AS_PDF_LABEL);
            call.resolve(response);
        });
    }

    /**
     * J01-12, J01-13: a ticket for one tap on save, Save as PDF or print, on the page now on screen. Refused if `page`
     * isn't that page or files aren't allowed here. Only the newest ticket is kept, and it can be used once.
     */
    @PluginMethod public void fileTicket(PluginCall call) {
        Integer page = takeReceived(call.getCallbackId());
        String from = call.getString("page");
        getActivity().runOnUiThread(() -> {
            if (page == null || page != pages) { call.reject("unavailable"); return; }
            if (from == null || !from.equals(view().getUrl()) || !filesAllowed()) { call.reject("unavailable"); return; }
            JSObject response = new JSObject();
            response.put("ticket", tickets.issue());
            call.resolve(response);
        });
    }

    /**
     * Saves one file into a folder the family chooses once with the system folder picker (ACTION_OPEN_DOCUMENT_TREE);
     * later saves go straight to that folder. No temporary file, no FileProvider: the bytes are decoded only once the
     * folder is known, written straight into a new file there, then dropped.
     */
    @PluginMethod public void saveFile(PluginCall call) {
        Integer page = takeReceived(call.getCallbackId());
        String ticket = call.getString("ticket");
        getActivity().runOnUiThread(() -> {
            if (page == null || page != pages) { call.reject("unavailable"); return; }
            // J01-12: this tap's ticket, from this page in this generation, used once.
            long operation = tickets.use(ticket);
            if (!tickets.current(operation)) { call.reject("unavailable"); return; }
            if (!filesAllowed()) { call.reject("unavailable"); return; }
            if (sheetOpen()) { call.reject("busy"); return; }
            // J08-8: claimed before any expensive work. The name, type and base64 (up to about 14 million
            // characters) are checked on the worker, never on the UI thread.
            saving = call;
            savingGeneration = operation;
            savingPdf = false;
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
                    // J01-12: still the generation the ticket was used in (as on iPhone, before any sheet).
                    if (!tickets.current(savingGeneration)) {
                        saving = null;
                        call.reject("unavailable");
                        return;
                    }
                    savingName = name;
                    savingType = type;
                    chooseFolder(call);
                });
            });
        });
    }

    /**
     * J01-4: on a page the household lock protects (where print is off), saves the page itself as a PDF, made by the
     * WebView's own print adapter with no preview, into a new document in the chosen folder: the same tied-down save
     * as backups (the ticket's generation and the lock are checked again before the page is drawn into the file, and
     * the drawing itself is bound to that generation). The family
     * prints it from Files or Drive. Offered only once its label is approved (pdfHere).
     */
    @PluginMethod public void savePdf(PluginCall call) {
        Integer page = takeReceived(call.getCallbackId());
        String ticket = call.getString("ticket");
        getActivity().runOnUiThread(() -> {
            if (page == null || page != pages || !pdfHere()) { call.reject("unavailable"); return; }
            long operation = tickets.use(ticket);
            if (!tickets.current(operation) || !filesAllowed()) {
                call.reject("unavailable");
                return;
            }
            if (sheetOpen()) { call.reject("busy"); return; }
            saving = call;
            savingGeneration = operation;
            savingPdf = true;
            savingName = "KeepWise.pdf";
            savingType = "application/pdf";
            chooseFolder(call);
        });
    }

    /** J01-5: the remembered folder at once, or the folder picker (after the approved folder line, if any). UI thread. */
    private void chooseFolder(PluginCall call) {
        // A folder chosen before, still granted: create the file there now (the same checks).
        Uri folder = savedFolder();
        if (folder != null) {
            picked = folder;
            acceptPickedSave();
            return;
        }
        if (!FOLDER_LINE_APPROVED) { openFolderPicker(call); return; }
        // CLM-414-002, once approved: one line first. The buttons are the system's own OK and Cancel.
        new android.app.AlertDialog.Builder(getActivity())
            .setMessage(FOLDER_LINE)
            .setPositiveButton(android.R.string.ok, (dialog, which) -> {
                if (saving != call) return;
                openFolderPicker(call);
            })
            .setNegativeButton(android.R.string.cancel, (dialog, which) -> dialog.cancel())
            .setOnCancelListener(dialog -> {
                if (saving != call) return;
                saving = null;
                JSObject response = new JSObject();
                response.put("outcome", "cancelled");
                call.resolve(response);
            })
            .show();
    }

    private void openFolderPicker(PluginCall call) {
        // J01-14: checked again right before the picker opens (after the folder line, if any).
        if (!filesAllowed() || !tickets.current(savingGeneration)) {
            saving = null;
            call.reject("unavailable");
            return;
        }
        // Starts in Documents where the device has it (only where the picker opens; the family can move).
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
            .putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri(
                "com.android.externalstorage.documents", "primary:Documents"));
        try {
            pickerOpen = true;
            savePicker.launch(intent);
        } catch (ActivityNotFoundException | IllegalStateException e) {
            pickerOpen = false;
            saving = null;
            call.reject("unavailable");
        }
    }

    private void saveResult(ActivityResult result) {
        pickerOpen = false;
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
        // J01-6: the write grant must come with this result, not from an earlier one, and be one that can be kept.
        int grants = Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION;
        if ((data.getFlags() & grants) != grants) { call.reject("failed"); return; }
        // J01-5: keep the folder's grant, so the folder is asked for once.
        try {
            getContext().getContentResolver().takePersistableUriPermission(target,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (RuntimeException e) {
            call.reject("failed");
            return;
        }
        prefs().edit().putString(SAVE_FOLDER, target.toString()).apply();
        // J01-4: Android delivers the result before onResume. Hold the destination (and keep save and print busy)
        // until resume() has checked the lock; if the app was never left, check now.
        saving = call;
        picked = target;
        if (!away) acceptPickedSave();
    }

    /** J01-4: write to the chosen destination only if the ticket's generation is still the one on screen. */
    private void acceptPickedSave() {
        PluginCall call = saving;
        Uri target = picked;
        if (call == null || target == null) return;
        picked = null;
        if (!filesAllowed() || !tickets.current(savingGeneration)) {
            saving = null;
            call.reject("unavailable");
            return;
        }
        // A write left running by an earlier, rebuilt activity: never two at once.
        if (!WRITING.compareAndSet(false, true)) { saving = null; call.reject("busy"); return; }
        // The next save waits until this write has finished (saving stays set).
        if (savingPdf) { savePdfInto(call, target); return; }
        Context context = getContext().getApplicationContext();
        Activity activity = getActivity();
        String base64 = call.getString("base64");
        String name = savingName;
        String type = savingType;
        call.getData().remove("base64");
        FILE_WRITER.execute(() -> {
            boolean done;
            try {
                done = writeNewDocument(context, target, name, type, base64);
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
     * J01-4: the PDF half of acceptPickedSave (WRITING is held). The new document is made and opened on the worker;
     * the page is drawn into it on the UI thread, after the ticket's generation and the lock are checked once more,
     * through an adapter bound to that generation (J01-13).
     */
    private void savePdfInto(PluginCall call, Uri folder) {
        Context context = getContext().getApplicationContext();
        Activity activity = getActivity();
        String name = savingName;
        FILE_WRITER.execute(() -> {
            NewDocument document = openNewDocument(context, folder, name, "application/pdf");
            if (activity.isFinishing() || activity.isDestroyed()) { pdfDone(activity, call, document, false, null); return; }
            activity.runOnUiThread(() -> {
                if (document == null || saving != call) { pdfDone(activity, call, document, false, null); return; }
                if (!filesAllowed() || !tickets.current(savingGeneration)) {
                    pdfDone(activity, call, document, false, "unavailable");
                    return;
                }
                PrintDocumentAdapter page;
                ParcelFileDescriptor copy;
                try {
                    page = new BoundPrintAdapter(view().createPrintDocumentAdapter("KeepWise"), tickets, savingGeneration, null);
                    // The WebView keeps the raw descriptor it writes to, so it gets its own copy, closed only once the
                    // writer has answered: the time limit can close and delete the document without that number
                    // being reused for another file while the WebView still holds it.
                    copy = document.file.dup();
                } catch (RuntimeException | IOException e) {
                    // For example "printing is already pending" while an earlier print is still rendering.
                    pdfDone(activity, call, document, false, null);
                    return;
                }
                // Answered once: by the writer or by the time limit (which only answers the call and cancels).
                AtomicBoolean answered = new AtomicBoolean();
                CancellationSignal cancel = new CancellationSignal();
                Runnable timeLimit = () -> {
                    cancel.cancel();
                    if (answered.compareAndSet(false, true)) pdfDone(activity, call, document, false, null);
                };
                view().postDelayed(timeLimit, PDF_TIME_LIMIT_MS);
                PrintAttributes attributes = new PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 600, 600))
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build();
                long generation = savingGeneration;
                android.print.PdfWriter.write(page, attributes, copy, cancel, written -> {
                    closeQuietly(copy);
                    view().removeCallbacks(timeLimit);
                    // J01-13: written after the page moved on is not kept (the file is deleted).
                    boolean kept = written && tickets.current(generation);
                    if (answered.compareAndSet(false, true)) pdfDone(activity, call, document, kept, null);
                });
            });
        });
    }

    private static void closeQuietly(ParcelFileDescriptor file) {
        try {
            file.close();
        } catch (IOException e) {
            // Already closed, or the provider failed it: the document's own close decides the answer.
        }
    }

    /**
     * J01-4: closes the PDF (on the worker), deletes it unless it was written, lets the next save or print start
     * (WRITING is always released), and answers the call once.
     */
    private void pdfDone(Activity activity, PluginCall call, NewDocument document, boolean written, String refusal) {
        Context context = activity.getApplicationContext();
        FILE_WRITER.execute(() -> {
            boolean done;
            try {
                done = document != null && finishDocument(context, document, written);
            } finally {
                WRITING.set(false);
            }
            if (activity.isFinishing() || activity.isDestroyed()) return;
            activity.runOnUiThread(() -> {
                if (saving != call) return;
                saving = null;
                if (done) {
                    JSObject response = new JSObject();
                    response.put("outcome", "shared");
                    call.resolve(response);
                } else {
                    call.reject(refusal != null ? refusal : "failed");
                }
            });
        });
    }

    /**
     * J01-5: the folder chosen before, if this app still holds a persisted write grant for it (the family may have
     * taken it away, or the folder may have gone), else null and the folder is asked for again. UI thread.
     */
    private Uri savedFolder() {
        String saved = prefs().getString(SAVE_FOLDER, null);
        if (saved == null) return null;
        Uri folder = Uri.parse(saved);
        for (android.content.UriPermission grant : getContext().getContentResolver().getPersistedUriPermissions()) {
            if (grant.getUri().equals(folder) && grant.isWritePermission()) return folder;
        }
        prefs().edit().remove(SAVE_FOLDER).apply();
        return null;
    }

    /**
     * J01-5 (and J08-1): never writes into a document that might already exist. The file is created in the chosen
     * folder with DocumentsContract.createDocument, which always makes a new document (the provider adds " (1)" if
     * the name is taken), and only then opened with "w". A folder whose provider can't create documents
     * (no FLAG_DIR_SUPPORTS_CREATE) is refused ("failed"). On a failed write the provider is told (closeWithError,
     * where it supports it), the new document is deleted, and the call fails. Worker thread only.
     */
    private static boolean writeNewDocument(Context context, Uri folder, String name, String type, String base64) {
        byte[] bytes;
        try {
            bytes = StoreRules.decodeFile(base64);
        } catch (OutOfMemoryError e) {
            bytes = null;
        }
        if (bytes == null) return false;
        NewDocument document = openNewDocument(context, folder, name, type);
        if (document == null) return false;
        boolean written;
        try {
            // Not closed itself: the descriptor stays owned by the document, which is closed (or closed with an error) below.
            FileOutputStream out = new FileOutputStream(document.file.getFileDescriptor());
            out.write(bytes);
            out.flush();
            written = true;
        } catch (Exception | OutOfMemoryError e) {
            written = false;
        }
        return finishDocument(context, document, written);
    }

    /**
     * J01-5: a new document in the chosen folder, opened with "w", or null. Only a content:// folder that this app
     * holds a write grant for, and never one of the app's own providers (J08-2). Worker thread only.
     */
    private static NewDocument openNewDocument(Context context, Uri folder, String name, String type) {
        boolean tree;
        try {
            tree = DocumentsContract.isTreeUri(folder);
        } catch (RuntimeException e) {
            tree = false;
        }
        boolean granted = context.checkUriPermission(folder, Process.myPid(), Process.myUid(),
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == PackageManager.PERMISSION_GRANTED;
        if (!StoreRules.isSaveTarget(folder.getScheme(), folder.getAuthority(), tree, granted, ownAuthorities(context))) {
            return null;
        }
        if (name == null || type == null) return null;
        ContentResolver resolver = context.getContentResolver();
        Uri parent;
        try {
            parent = DocumentsContract.buildDocumentUriUsingTree(folder, DocumentsContract.getTreeDocumentId(folder));
        } catch (RuntimeException e) {
            return null;
        }
        // The provider must say it can create documents in this folder. If it can't (or the folder has gone), the
        // folder is forgotten, and the next save asks for one again.
        if (!StoreRules.canCreateIn(documentFlags(resolver, parent))) {
            forgetFolder(context, folder);
            return null;
        }
        Uri target;
        try {
            target = DocumentsContract.createDocument(resolver, parent, type, name);
        } catch (Exception e) {
            target = null;
        }
        if (target == null) return null;
        ParcelFileDescriptor file;
        try {
            file = resolver.openFileDescriptor(target, "w");
        } catch (Exception e) {
            file = null;
        }
        if (file == null) {
            deleteDocument(resolver, target);
            return null;
        }
        return new NewDocument(target, file);
    }

    /** J01-5: a document this save has just created, and its open "w" descriptor. */
    private static final class NewDocument {
        final Uri uri;
        final ParcelFileDescriptor file;

        NewDocument(Uri uri, ParcelFileDescriptor file) {
            this.uri = uri;
            this.file = file;
        }
    }

    /**
     * Closes a document this save created. If it wasn't written (refused, failed, cancelled), it is deleted, so no
     * empty or partial file is left behind; only ever the document just made, never one that existed. A written
     * document whose provider then fails the close is kept (it may be complete) and the call fails. True if written
     * and closed.
     */
    private static boolean finishDocument(Context context, NewDocument document, boolean written) {
        boolean done = closeDocument(document.file, written);
        if (!written) deleteDocument(context.getContentResolver(), document.uri);
        return done;
    }

    private static void deleteDocument(ContentResolver resolver, Uri document) {
        try {
            DocumentsContract.deleteDocument(resolver, document);
        } catch (Exception e) {
            // The provider wouldn't delete it: the call still fails, and the family sees no "saved".
        }
    }

    /** Closes a written document, or tells the provider the write failed (closeWithError). True if it was written. */
    private static boolean closeDocument(ParcelFileDescriptor file, boolean written) {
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

    /** J01-5: drop the remembered folder and its kept grant. */
    private static void forgetFolder(Context context, Uri folder) {
        context.getSharedPreferences("keepwise_app", Context.MODE_PRIVATE).edit().remove(SAVE_FOLDER).apply();
        try {
            context.getContentResolver().releasePersistableUriPermission(folder,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (RuntimeException e) {
            // Not held any more: nothing to release.
        }
    }

    /** The document's flags (DocumentsContract.Document.COLUMN_FLAGS), or null if the provider doesn't say. */
    private static Integer documentFlags(ContentResolver resolver, Uri document) {
        try (Cursor cursor = resolver.query(document, new String[] { DocumentsContract.Document.COLUMN_FLAGS }, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst() || cursor.isNull(0)) return null;
            return cursor.getInt(0);
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Prints the page on screen with the system print sheet. Creates no file of its own. */
    @PluginMethod public void print(PluginCall call) {
        Integer page = takeReceived(call.getCallbackId());
        String ticket = call.getString("ticket");
        getActivity().runOnUiThread(() -> {
            if (page == null || page != pages) { call.reject("unavailable"); return; }
            // J01-13: this tap's ticket; the sheet only ever draws the page of the generation it was used in.
            long operation = tickets.use(ticket);
            if (!tickets.current(operation) || !filesAllowed()) { call.reject("unavailable"); return; }
            if (printOffHere()) { call.reject("unavailable"); return; }
            if (sheetOpen()) { call.reject("busy"); return; }
            if (!canPrint()) { call.reject("unavailable"); return; }
            PrintManager manager = getContext().getSystemService(PrintManager.class);
            String jobName = "KeepWise";
            PrintDocumentAdapter adapter = new BoundPrintAdapter(view().createPrintDocumentAdapter(jobName), tickets,
                operation, () -> {
                    Activity activity = getActivity();
                    if (activity != null) activity.runOnUiThread(() -> printSheetClosed(call));
                });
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
        // J01-4: a PDF still being drawn ends when the WebView is destroyed (its exporter answers failed), and the
        // writer's answer then closes and deletes the file and frees save and print.
        pickerOpen = false;
        saving = null;
        picked = null;
        savingName = null;
        savingType = null;
        printing = null;
        printJob = null;
        super.handleOnDestroy();
    }
}
