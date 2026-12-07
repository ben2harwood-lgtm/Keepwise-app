package uk.keepwise.app;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(StoreRulesPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                webView.evaluateJavascript(StoreRulesPlugin.HIDE_SCRIPT, null);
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
        if (!"text/plain".equals(intent.getType())) return;
        CharSequence shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String url = ShareLink.checkUrl(getString(R.string.keepwise_site), shared == null ? null : shared.toString());
        // Clear the intent so a rotation or relaunch doesn't open the same text again.
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(Intent.EXTRA_TEXT);
        if (url == null || bridge == null) return;
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(url));
    }
}
