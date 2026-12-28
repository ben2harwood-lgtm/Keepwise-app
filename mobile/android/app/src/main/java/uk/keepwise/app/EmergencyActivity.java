package uk.keepwise.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.webkit.WebViewAssetLoader;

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
        WebView view = new WebView(this);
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
        });
        FrameLayout root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        root.addView(view);
        setContentView(root);
        view.loadUrl(PAGE);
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
