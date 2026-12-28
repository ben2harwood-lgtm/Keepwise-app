package uk.keepwise.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.Intent;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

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

    @Override public void load() {
        ((MainActivity) getActivity()).rules = this;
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

    /** The app's private settings file (also read by MainActivity for the reminder token). */
    static final String PREFS = "keepwise_app";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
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
        String token = call.getString("token");
        getActivity().runOnUiThread(() -> {
            // Resolved either way, so the page never falls back to opening check-in itself.
            call.resolve();
            // J01-9: only a reminder carrying this install's token, as the latest tap with nothing newer since (J01-3).
            // The launcher is exported, so an action without the token may be forged: it does nothing at all.
            if (!ReminderToken.matches(prefs(), token) || !ReminderTaps.take()) return;
            ((MainActivity) getActivity()).dropWaitingPicture();
            // A reminder tap replaces the page: a lock screen still queued for the page being left must not overwrite
            // check-in. J01-2: a locked page still on screen stays covered until check-in itself is drawn.
            supersedeQueuedLock();
            if (lockedHere()) coverUntilDrawn();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/check-in.html");
        });
    }

    /** J01-9: this install's reminder token, for the bundled home to put in each reminder. Bundled pages only. */
    @PluginMethod
    public void reminderToken(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            String page = view().getUrl();
            if (page == null || !page.startsWith(getBridge().getLocalUrl() + "/")) {
                call.reject("Not available here");
                return;
            }
            JSObject result = new JSObject();
            result.put("token", ReminderToken.get(prefs()));
            call.resolve(result);
        });
    }

    // Help from any website page opens the bundled contacts, which work with no connection.
    @PluginMethod
    public void openEmergency(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            call.resolve();
            // J01-3: its own screen, never the main web view, so nothing queued here can cover or replace it.
            ((MainActivity) getActivity()).openEmergencyScreen();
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
        // J01-3: any link to the bundled emergency page (Home's included) opens emergency help's own screen.
        if (HouseholdLock.sameDocument(local("emergency.html"), stripQuery(target))) {
            ((MainActivity) getActivity()).openEmergencyScreen();
            return Boolean.TRUE;
        }
        return intercept(target) ? Boolean.TRUE : null;
    }

    private static String stripQuery(String url) {
        if (url == null) return null;
        int query = url.indexOf('?');
        int hash = url.indexOf('#');
        return query < 0 || (hash >= 0 && hash < query) ? url : url.substring(0, query) + (hash < 0 ? "" : url.substring(hash));
    }

    private boolean intercept(String target) {
        if (!HouseholdLock.requiresUnlock(target) || session.unlocked || !enabled()) return false;
        // J09-1, J09-4: a widget's or share's page is on its way. The locked page stays covered, and no lock screen is
        // queued over the page that is coming.
        if (widgetPage != null || coveredUntilDrawn) return true;
        if (awaitingLockPage || StoreRules.isBlocked(target) ||
                !target.startsWith(getContext().getString(R.string.keepwise_site) + "/")) return true;
        pending = target;
        awaitingLockPage = true;
        // J01-2: covered until the lock screen itself is drawn (pageCommitVisible), never just loaded.
        coverUntilDrawn();
        int token = ++lockLoad;
        view().post(() -> { if (token == lockLoad && awaitingLockPage) view().loadUrl(local("lock.html")); });
        return true;
    }

    /** Called just before a share loads the checker or a Home note (neither is protected). */
    void openingShare() {
        shareNavigation = true;
        shareAt = SystemClock.elapsedRealtime();
        supersedeQueuedLock();
        if (lockedHere()) coverUntilDrawn();
    }

    // J09-4: a locked page is being replaced by an unprotected one. The view stays covered until the new page is
    // actually drawn (onPageCommitVisible), not just started or committed, so the locked page can't show through.
    private boolean coveredUntilDrawn;
    private int drawWait;

    private void coverUntilDrawn() {
        coveredUntilDrawn = true;
        int draw = ++drawWait;
        safeHomeWait++;
        view().setVisibility(View.INVISIBLE);
        // J01-2: if the new page never says it is drawn, never lift the cover on a timer (the locked page could still
        // be on screen): open the bundled Home instead. Long enough for a slow connection to start drawing the page.
        view().postDelayed(() -> {
            if (draw == drawWait && coveredUntilDrawn) openSafeHome();
        }, 10_000);
    }

    /**
     * J01-2: a page replacing a locked one, or a widget's page, never said it was drawn. Open the bundled Home (no
     * household data) and stay covered until Home itself is drawn (pageCommitVisible). No timer lifts this cover.
     */
    private void openSafeHome() { openSafeHome(1); }

    // J01-2: the wait for the bundled Home to be drawn; any newer cover or draw supersedes it.
    private int safeHomeWait;
    private View safeScreen;

    private void openSafeHome(int attempt) {
        widgetPage = null;
        widgetFrom = null;
        shareNavigation = false;
        supersedeQueuedLock();
        coveredUntilDrawn = true;
        drawWait++;
        int wait = ++safeHomeWait;
        view().setVisibility(View.INVISIBLE);
        view().loadUrl(local("index.html"));
        // Home not drawn after 10 s: load it once more; still not drawn, a native screen to try again.
        view().postDelayed(() -> {
            if (wait != safeHomeWait || !coveredUntilDrawn) return;
            if (attempt < 2) openSafeHome(attempt + 1);
            else showSafeScreen();
        }, 10_000);
    }

    /**
     * J01-2: Home still hasn't drawn. A native screen over the covered web view, in words the app already uses: its
     * name, "Try again" (loads Home again) and "Who to contact" (the offline help screen, which needs no web view
     * here).
     */
    private void showSafeScreen() {
        if (safeScreen != null) return;
        Activity activity = getActivity();
        safeScreen = new NativeScreen(activity)
            .text(activity.getString(R.string.app_name), 24)
            .button(activity.getString(R.string.try_again), () -> {
                hideSafeScreen();
                openSafeHome(1);
            })
            .button(activity.getString(R.string.widget_contact), () ->
                activity.startActivity(EmergencyActivity.intent(activity)))
            .view();
        activity.addContentView(safeScreen, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private void hideSafeScreen() {
        if (safeScreen == null) return;
        if (safeScreen.getParent() instanceof ViewGroup) ((ViewGroup) safeScreen.getParent()).removeView(safeScreen);
        safeScreen = null;
    }

    /** J09-4: a page has been drawn (onPageCommitVisible). Only now does a page replacing a locked one show. */
    void pageCommitVisible(String url) {
        // J01-2: the one document known to be drawn. A #fragment-only change counts only from this one.
        drawnDocument = url;
        if (awaitingLockPage && local("lock.html").equals(url)) {
            awaitingLockPage = false;
            view().clearHistory();
        }
        leavingBlocked = false;
        siteWait++;
        if (forgetHistoryAtHome && url != null && url.startsWith(local("index.html"))) {
            forgetHistoryAtHome = false;
            view().clearHistory();
        }
        if (widgetPageArrived(url)) return;
        if (!coveredUntilDrawn || widgetPage != null) return;
        // The locked page itself redrawing: still covered.
        if (HouseholdLock.requiresUnlock(url) && !session.unlocked && enabled()) return;
        coveredUntilDrawn = false;
        drawWait++;
        safeHomeWait++;
        hideSafeScreen();
        if (!away) showUnlessLocked();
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

    // J01-2: the page last drawn (onPageCommitVisible), until another document starts loading.
    private String drawnDocument;

    // N6: bumped by each new page and each drawn one, so only the newest load of the site can time out.
    private int siteWait;

    /** N6: a main-frame load of the site failed: the bundled Home with its offline note, not an error page. */
    void siteFailed(String url) {
        if (!StoreRules.isSite(url)) return;
        siteWait++;
        ((MainActivity) getActivity()).showHomeNote("site-unreachable");
    }

    /**
     * N6: a main-frame load of the site was asked for (a link, a redirect, or the app's own loadUrl). If the server
     * hasn't answered (doUpdateVisitedHistory) within 8 seconds, the same note. A slow page that has answered is never
     * stopped, and nothing fires while KeepWise is in the background.
     */
    void siteLoadRequested(String url) {
        int wait = ++siteWait;
        if (!StoreRules.isSite(url)) return;
        view().postDelayed(() -> {
            if (wait != siteWait || away) return;
            siteWait++;
            ((MainActivity) getActivity()).showHomeNote("site-unreachable");
        }, StoreRules.FIRST_PAINT_TIMEOUT_MS);
    }

    // PR 418 review: Home opened with the site-unreachable or offline note is a fresh start. Once it is drawn, the
    // history behind it (the page that failed) is forgotten, so Back never returns to it and to the note again.
    private boolean forgetHistoryAtHome;

    void homeNoteRequested(String note) {
        forgetHistoryAtHome = "site-unreachable".equals(note) || "offline-share".equals(note);
    }

    /** N6: any history change (a commit, or a #fragment-only change such as a widget tap) ends the wait. */
    void siteCommitted() {
        siteWait++;
    }

    void pageStarted(String url) {
        // N6: another page starting (Home with a note, say) ends the wait for the site; the site itself starting is
        // its commit on current WebViews, and doUpdateVisitedHistory ends the wait then.
        if (!StoreRules.isSite(url)) siteWait++;
        drawnDocument = null;
        if (prompt != null) cancelPrompt();
        if (shareNavigation && !local("lock.html").equals(url)) shareNavigation = false;
        if (awaitingLockPage) return;
        if (!local("lock.html").equals(url)) pending = null;
        checkHistory(url);
    }

    void checkHistory(String url) {
        // J09-1: a widget's page that only changed the #fragment fires no page events: it has arrived now.
        if (widgetPage != null && widgetPage.equals(url) && HouseholdLock.sameDocument(widgetFrom, url) &&
                HouseholdLock.sameDocument(drawnDocument, url)) {
            widgetPageArrived(url);
            return;
        }
        // A share to the open checker or Home only changes the #fragment, which never calls onPageStarted or
        // onPageLoaded: clear the flag here too, and show the page, or nothing else would.
        boolean shareArrived = shareNavigation && !local("lock.html").equals(url);
        if (shareArrived) shareNavigation = false;
        // J01-7: a buying page reached without a load (pushState, say) never stays: hidden, and back (or Home).
        if (StoreRules.isBlocked(url)) {
            leaveBlockedPage();
            return;
        }
        // Back from it within the same document (no new page started since the last one was drawn): no page will be
        // drawn, so show it here, unless it is locked. A new document is shown when drawn (pageCommitVisible).
        if (leavingBlocked && drawnDocument != null) {
            leavingBlocked = false;
            coveredUntilDrawn = false;
            drawWait++;
            safeHomeWait++;
            if (!away) showUnlessLocked();
            return;
        }
        if (awaitingLockPage) return;
        if (!intercept(url) && shareArrived && !away && !coveredUntilDrawn &&
                HouseholdLock.sameDocument(drawnDocument, url)) view().setVisibility(View.VISIBLE);
    }

    // J01-7: going back from a buying page; cleared once the page before it is showing.
    private boolean leavingBlocked;

    private void leaveBlockedPage() {
        coverUntilDrawn();
        if (view().canGoBack()) {
            leavingBlocked = true;
            view().goBack();
        } else {
            leavingBlocked = false;
            view().loadUrl(local("index.html"));
        }
    }

    /**
     * J01-6: a sub-frame never drives the main page. A buying page, or a protected one while locked, is cancelled
     * there and nothing is queued for the main page.
     */
    boolean refuseSubFrame(String target) {
        return StoreRules.isBlocked(target) ||
            (HouseholdLock.requiresUnlock(target) && !session.unlocked && enabled());
    }

    void pageLoaded(WebView web) {
        if (afterUnlock != null && !local("lock.html").equals(web.getUrl()) && !local("lock.html#card").equals(web.getUrl())) {
            afterUnlock = null;
            web.clearHistory();
        }
        // J01-2: a loaded page never lifts the cover; only a drawn one does (pageCommitVisible). Here only a page that
        // turned out to be protected (a redirect, say) gets the lock screen queued.
        if (widgetPage != null || awaitingLockPage) return;
        intercept(web.getUrl());
    }

    // J09-1: the bundled page a widget tap is opening (none of the three is protected), from the tap until that page
    // has arrived. Until then whatever was on screen stays covered and no lock screen is queued for it, so the
    // household lock never lands on top of emergency help: like the web, the emergency route is never locked.
    private String widgetPage;
    // The page on screen when the tap came: tells a #fragment-only change (lock.html to lock.html#card) apart.
    private String widgetFrom;
    private int widgetTap;

    /**
     * A5: a widget tap opens a fixed bundled page (WidgetData.page). Called on the main thread from onNewIntent,
     * before onResume. The page about to load decides the lock, not the protected page still on screen (CLM-8810).
     */
    void openFromWidget(String page) {
        String target = local(page);
        int tap = ++widgetTap;
        widgetPage = target;
        // J01-2: only a document confirmed drawn counts for a #fragment-only arrival, never the URL on screen.
        widgetFrom = drawnDocument;
        // J01-15: the widget's own cover replaces a share's: its timer is retired.
        coveredUntilDrawn = false;
        drawWait++;
        shareNavigation = false;
        supersedeQueuedLock();
        view().setVisibility(View.INVISIBLE);
        view().post(() -> { if (tap == widgetTap && target.equals(widgetPage)) view().loadUrl(target); });
        checkWidgetPage(tap, target, 1);
    }

    /** J09-1: the page a widget tap was opening has arrived: show it. False if this URL isn't that page. */
    private boolean widgetPageArrived(String url) {
        if (widgetPage == null || !widgetPage.equals(url)) return false;
        widgetPage = null;
        widgetFrom = null;
        // A cover put up while it was on its way (a share, or the page being left) ends with its arrival.
        coveredUntilDrawn = false;
        drawWait++;
        safeHomeWait++;
        hideSafeScreen();
        if (!away) view().setVisibility(View.VISIBLE);
        return true;
    }

    /**
     * J09-1: the widget's page hasn't arrived yet. If it is on screen after all (a #fragment change can come with no
     * page events), show it; otherwise load it again; if it never comes, open Home: never the lock screen, and never
     * the page that was being left.
     */
    private void checkWidgetPage(int tap, String target, int attempt) {
        view().postDelayed(() -> {
            if (tap != widgetTap || !target.equals(widgetPage)) return;
            // J01-2: only a #fragment change within the page already on screen (lock.html to lock.html#card) counts
            // as arrived without a draw signal. A new document must say it is drawn (pageCommitVisible).
            boolean arrived = target.equals(view().getUrl()) && HouseholdLock.sameDocument(widgetFrom, target) &&
                HouseholdLock.sameDocument(drawnDocument, target);
            switch (HouseholdLock.widgetWait(arrived, attempt)) {
                case SHOW:
                    widgetPageArrived(target);
                    break;
                case RETRY:
                    view().loadUrl(target);
                    checkWidgetPage(tap, target, attempt + 1);
                    break;
                default:
                    openSafeHome();
                    break;
            }
        }, 2_000);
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
        if (wasUnlocked && !session.unlocked && enabled() && view().canGoBack()) view().clearHistory();
        // A locked page being left is about to be replaced by a share: stay covered until the share's page loads
        // (re-locking here would queue a lock screen over the share). Only for a share that has just started: a
        // flag left over from an earlier share never keeps the view hidden. Any other page (Home, the checker)
        // shows now: a share that only changes its #fragment never fires onPageLoaded.
        if (HouseholdLock.awaitingNewPage(shareNavigation, lockedHere(), SystemClock.elapsedRealtime() - shareAt)) {
            // J01-2: shown only once the share's page is drawn; if it never is, the bundled Home (coverUntilDrawn).
            coverUntilDrawn();
            // When merged with PR 414: its acceptPickedSave() goes here, between coverUntilDrawn() and the return.
            return;
        }
        shareNavigation = false;
        showUnlessLocked();
    }

    private void showUnlessLocked() {
        if (!awaitingLockPage && !coveredUntilDrawn && widgetPage == null && !intercept(view().getUrl())) {
            view().setVisibility(View.VISIBLE);
        }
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
                siteLoadRequested(pending);
                view().loadUrl(pending);
                pending = null;
            }
        }
        JSObject response = new JSObject();
        response.put("success", success);
        call.resolve(response);
    }
}
