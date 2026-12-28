package uk.keepwise.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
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

/**
 * J01-1: the Who to contact widget opens this screen straight away. It shows the bundled offline help page
 * (www/emergency.html, the app's copy of the website's /emergency page) in its own web view, so it never waits for
 * the main web view, the household lock or the widget hand-off, and nothing queued there can replace it. No script,
 * no storage, no file access; only the app's own files load. A number opens the phone's dialer to confirm the call.
 */
public class EmergencyActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String PAGE = "https://" + HOST + "/assets/public/emergency.html";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
                showCalls();
                return true;
            }
        });
        // J01-1: the call buttons are native and always on top, so they work whatever the web view does. The page's
        // top line goes above them; the page itself, for the detail, below.
        NativeScreen calls = callButtons(readPage(), false);
        calls.root.setFitsSystemWindows(false);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        root.addView(calls.view(), new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        root.addView(view, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        view.loadUrl(PAGE);
    }

    /** J01-1: no WebView. The bundled page's title, its 999 line and a button for each of its numbers (EmergencyCalls). */
    private void showCalls() {
        setContentView(callButtons(readPage(), true).view());
    }

    /** The page's top line, then a button for each of its numbers, 999 first (EmergencyCalls). Its title if alone. */
    private NativeScreen callButtons(String html, boolean alone) {
        NativeScreen screen = new NativeScreen(this);
        if (alone) screen.text(EmergencyCalls.title(html), 24);
        screen.text(EmergencyCalls.band(html), 18);
        for (EmergencyCalls.Call call : EmergencyCalls.calls(html)) {
            screen.button(call.label, () -> open(Uri.parse(call.uri)));
        }
        return screen;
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
