package uk.keepwise.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.os.Build;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * J01-1: the Who to contact widget opens this screen straight away. It shows the bundled offline help page
 * (www/emergency.html, the app's copy of the website's /emergency page) in its own web view, so it never waits for
 * the main web view, the household lock or the widget hand-off, and nothing queued there can replace it. No script,
 * no storage, no file access; only the app's own files load. A number opens the phone's dialer to confirm the call.
 */
public class EmergencyActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String PAGE = "https://" + HOST + "/assets/public/emergency.html";

    /**
     * S4: the screen runs in its own task (its taskAffinity in the manifest), so the app icon, a reminder tap or any
     * other launcher intent brings MainActivity's singleTask task forward without closing it. It stays in Recents so
     * someone who left to call 999 can get back to it, but Recents shows only "KeepWise" and no picture of the page
     * (H11 J01-1, H10 J01-2; the emergency thread's choice), and it comes back at the top.
     */
    static Intent intent(android.content.Context from) {
        return intent(from, null);
    }

    static final String SECTION = "uk.keepwise.app.emergency.SECTION";

    /** H10 J01-3: section is one of EmergencyCalls.EMERGENCY_SECTIONS; anything else opens the top of the page. */
    static Intent intent(android.content.Context from, String section) {
        Intent intent = new Intent(from, EmergencyActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        String open = EmergencyCalls.emergencySection(section);
        if (open != null) intent.putExtra(SECTION, open);
        return intent;
    }

    private WebView page;
    private View screen;

    private String pageFor(Intent intent) {
        String open = intent == null ? null : EmergencyCalls.emergencySection(intent.getStringExtra(SECTION));
        return open == null ? PAGE : PAGE + "#" + open;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // H11 J01-1: Recents names it only "KeepWise" and, from Android 13, keeps no picture of it. Earlier versions
        // mark this one screen secure (roll-115 Q01 J01-3), so no preview shows it, split screen included.
        setTaskDescription(new ActivityManager.TaskDescription("KeepWise"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) setRecentsScreenshotEnabled(false);
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        // J01-3: a reminder tap still waiting for a page must not open check-in after this.
        ReminderTaps.superseded();
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
            .setDomain(HOST)
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        WebView view;
        try {
            view = new WebView(this);
        } catch (RuntimeException noWebView) {
            // The phone's WebView is missing, disabled or updating: the page's own numbers as plain call buttons.
            showCalls();
            return;
        }
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(false);
        settings.setDomStorageEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        view.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                WebResourceResponse file = assets.shouldInterceptRequest(request.getUrl());
                // Only the app's own files: anything else gets an empty answer, never the network.
                return file != null ? file : new WebResourceResponse("text/plain", "utf-8", null);
            }

            @Override
            public void onPageCommitVisible(WebView v, String url) {
                // Roll-122 Q02 J01-1: only the neutral top of the page itself uncovers the page.
                if (waitingForTop && PAGE.equals(url)) topDrawn();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                open(request.getUrl());
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                // The page's renderer crashed or was killed: drop this view and show the plain call buttons.
                // Returning true keeps the app running instead of letting the crash take it down.
                if (v.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) v.getParent()).removeView(v);
                v.destroy();
                page = null;
                waitingForTop = false;
                waitingLink = null;
                showCalls();
                return true;
            }
        });
        // J01-1: the call buttons are native and always on top, so they work whatever the web view does. The page's
        // top line and 999 sit in a fixed header that never scrolls away (S3); the other numbers and the page itself,
        // for the detail, share the rest.
        page = view;
        setContentView(callScreen(readPage(), false, view));
        // Roll-115 Q01 J01-2: Android rebuilding this screen (after its process ended) or opening it again from Recents
        // shows the top, never the section the last reader chose.
        boolean fromHistory = savedInstanceState != null
            || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        view.loadUrl(fromHistory ? PAGE : pageFor(getIntent()));
    }

    /** Another emergency link while this screen is open (singleTop): open its section. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (page == null) return;
        // Roll-127 Q01 J01-1: a link that arrives while the neutral top is still loading (Android calls onRestart
        // before this) waits for that page to show, then opens; loading it now would cut the neutral page off.
        if (waitingForTop) waitingLink = pageFor(intent);
        else page.loadUrl(pageFor(intent));
    }

    /** H11 J01-1: coming back from Recents, the dialer or Home shows the top of the page, with nothing opened. */
    @Override
    protected void onRestart() {
        super.onRestart();
        setIntent(intent(this));
        if (page != null) {
            // Roll-115 Q01 J01-3, roll-122 Q02 J01-1: the last section stays hidden until the top of the page itself has
            // drawn. The native 999 and call buttons above it show at once, so help is never hidden while it loads.
            waitingForTop = true;
            page.setVisibility(View.INVISIBLE);
            page.loadUrl(PAGE);
        }
    }

    private boolean waitingForTop;
    /** A section link that came in while the neutral top was loading; opened once it shows. */
    private String waitingLink;

    private void topDrawn() {
        waitingForTop = false;
        if (page == null) return;
        page.setVisibility(View.VISIBLE);
        String link = waitingLink;
        waitingLink = null;
        if (link != null && !PAGE.equals(link)) page.loadUrl(link);
    }

    @Override
    protected void onPause() {
        // Before Android 13 Recents takes its picture after this: hide the page first. In split screen it stays.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU && screen != null && !isInMultiWindowMode()) {
            screen.setVisibility(View.INVISIBLE);
        }
        super.onPause();
    }

    /** Roll-132: a link left waiting when the screen goes away is dropped, so opening the app later shows the top. */
    @Override
    protected void onStop() {
        waitingLink = null;
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (screen != null) screen.setVisibility(View.VISIBLE);
    }


    /** J01-1: no WebView. The bundled page's title, its 999 line and a button for each of its numbers (EmergencyCalls). */
    private void showCalls() {
        setContentView(callScreen(readPage(), true, null));
    }

    /**
     * A fixed header with the page's top line and its 999 button, sized to its content so 999 stays in sight in
     * landscape or with large text. Below it, the other numbers (with the page's title first if there is no page) and
     * then the page, sharing what is left.
     */
    private View callScreen(String html, boolean alone, View page) {
        List<EmergencyCalls.Call> calls = EmergencyCalls.calls(html);
        EmergencyCalls.Call first = EmergencyCalls.EMERGENCY;
        for (EmergencyCalls.Call call : calls) {
            if (EmergencyCalls.EMERGENCY.uri.equals(call.uri)) { first = call; break; }
        }
        // 999 first, then the page's top line: if huge text makes the header taller than the screen, 999 still shows.
        NativeScreen header = new NativeScreen(this, false);
        EmergencyCalls.Call call999 = first;
        header.button(call999.label, () -> open(Uri.parse(call999.uri)));
        header.text(EmergencyCalls.band(html), 18);
        String leave = EmergencyCalls.leave(html);
        if (leave != null && !leave.isEmpty()) header.button(leave, this::finishAndRemoveTask);
        NativeScreen rest = new NativeScreen(this);
        if (alone) rest.text(EmergencyCalls.title(html), 24);
        for (EmergencyCalls.Call call : calls) {
            if (call != first) rest.button(call.label, () -> open(Uri.parse(call.uri)));
        }
        header.root.setFitsSystemWindows(false);
        rest.root.setFitsSystemWindows(false);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        root.addView(header.view(), new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        root.addView(rest.view(), new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        if (page != null) root.addView(page, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        screen = root;
        return root;
    }

    private String readPage() {
        try (InputStream in = getAssets().open("public/emergency.html"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception unreadable) {
            return null;
        }
    }

    /** A link on the page: back to the app, or a number or website in the phone's own app. Never in this view. */
    private void open(Uri url) {
        String scheme = url == null ? null : url.getScheme();
        Intent intent;
        if (url != null && HOST.equals(url.getHost())) {
            // "‹ KeepWise": the app itself, with its own lock check.
            intent = new Intent(this, MainActivity.class);
        } else if ("tel".equals(scheme)) {
            intent = new Intent(Intent.ACTION_DIAL, url);
        } else if ("sms".equals(scheme)) {
            intent = new Intent(Intent.ACTION_SENDTO, url);
        } else if ("https".equals(scheme)) {
            intent = new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE);
        } else {
            return;
        }
        try {
            startActivity(intent);
            if (intent.getComponent() != null) finish();
        } catch (ActivityNotFoundException | SecurityException none) {
            // No dialer or browser on this device: stay on the page.
        }
    }
}
