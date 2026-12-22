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

    /**
     * A5: a widget tap opens a fixed bundled page (WidgetData.page), none of them protected. Called on the main thread
     * from onNewIntent, before onResume. Like a share, the page about to load decides the lock, not the protected page
     * still on screen: openingShare() keeps resume() from queuing a lock screen over Who to contact (CLM-8810).
     */
    void openFromWidget(String page) {
        openingShare();
        view().post(() -> view().loadUrl(local(page)));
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
        if (wasUnlocked && !session.unlocked && enabled() && view().canGoBack()) view().clearHistory();
        // A locked page being left is about to be replaced by a share: stay covered until the share's page loads
        // (re-locking here would queue a lock screen over the share). Only for a share that has just started: a
        // flag left over from an earlier share never keeps the view hidden. Any other page (Home, the checker)
        // shows now: a share that only changes its #fragment never fires onPageLoaded.
        if (HouseholdLock.awaitingNewPage(shareNavigation, lockedHere(), SystemClock.elapsedRealtime() - shareAt)) {
            long at = shareAt;
            // If the share never replaces the page, fall back to the normal check (the lock screen) in time.
            view().postDelayed(() -> {
                if (shareNavigation && shareAt == at && !away) {
                    shareNavigation = false;
                    showUnlessLocked();
                }
            }, 2_000);
            return;
        }
        shareNavigation = false;
        showUnlessLocked();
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
}
