package uk.keepwise.app;

import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private String storeGuard = "";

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
        storeGuard = readAsset("public/store-guard.js");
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
            }
        });

        openShared(getIntent());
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

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            // Fail closed: if the guard is missing, hide the obvious buy links anyway.
            return "(function(){var s=document.createElement('style');s.textContent='[data-kw-buy],[data-buy],a[href^=\"/pricing\"],a[href^=\"/checkout\"],a[href*=\"stripe.com\"]{display:none!important}';document.documentElement.appendChild(s);})();";
        }
    }
}
