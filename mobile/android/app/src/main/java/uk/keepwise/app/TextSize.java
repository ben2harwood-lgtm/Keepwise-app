package uk.keepwise.app;

import android.content.res.Configuration;
import android.webkit.WebView;
import androidx.webkit.ScriptHandler;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Locale;
import java.util.Set;

/**
 * The app's pages follow the phone's font size the same way on Android as on iPhone (Helper three, 28 Dec).
 *
 * The WebView never zooms text by itself (text zoom 100): its own zoom goes through Blink's text autosizer, which
 * grows some text and not other text. Instead the phone's font scale (Configuration.fontScale) is handed to the page
 * before it draws, as --kw-type-scale on <html>. On the site that is the value iPhone reads from Dynamic Type, so
 * the same app-only rules apply (lib/postcss/app-text-size.cjs); the bundled pages size their root by it
 * (www/app.css). A change of font size while the app is open is picked up on return (onResume) and on a
 * configuration change: the value is replaced for later pages and set on the page showing now.
 *
 * EmergencyActivity keeps the WebView's own text zoom: its page runs without JavaScript, so it can't be handed the
 * value, and it still follows the font size that way.
 */
final class TextSize {
    static final int TEXT_ZOOM = 100;

    private float applied = Float.NaN;
    private ScriptHandler handler = null;

    /** The scale as the page gets it: up to 3 decimals, "1" for anything unusable. */
    static String scale(float fontScale) {
        if (!(fontScale > 0f) || Float.isInfinite(fontScale)) return "1";
        String text = String.format(Locale.ROOT, "%.3f", fontScale);
        text = text.replaceAll("0+$", "");
        return text.endsWith(".") ? text.substring(0, text.length() - 1) : text;
    }

    /**
     * Sets --kw-type-scale on <html>. Only a number ever goes into it. At document start <html> may not exist yet:
     * then it is set the moment <html> is added, still before any of the page's own scripts or its first paint.
     */
    static String script(float fontScale) {
        return "(function(){var v=\"" + scale(fontScale) + "\";"
            + "function set(){var r=document.documentElement;if(!r)return false;r.style.setProperty(\"--kw-type-scale\",v);return true}"
            + "if(!set()){var o=new MutationObserver(function(){if(set())o.disconnect()});o.observe(document,{childList:true})}})();";
    }

    static float fontScale(Configuration config) {
        return config == null ? 1f : config.fontScale;
    }

    /**
     * Text zoom 100, and the phone's font scale handed to every page of these origins before it draws. Returns the
     * script now in place.
     */
    String apply(WebView webView, Set<String> origins) {
        webView.getSettings().setTextZoom(TEXT_ZOOM);
        return update(webView, origins, fontScale(webView.getResources().getConfiguration()), false);
    }

    /**
     * The font size may have changed while the app was away or open. If it did, later pages get the new value and the
     * page showing now is given it too. Returns whether it changed.
     */
    boolean refresh(WebView webView, Set<String> origins, Configuration config) {
        float now = fontScale(config);
        if (scale(now).equals(scale(applied))) return false;
        update(webView, origins, now, true);
        return true;
    }

    private String update(WebView webView, Set<String> origins, float fontScale, boolean showingNow) {
        applied = fontScale;
        String script = script(fontScale);
        if (documentStartSupported()) {
            if (handler != null) handler.remove();
            handler = WebViewCompat.addDocumentStartJavaScript(webView, script, origins);
        }
        if (showingNow) setOn(webView, origins);
        return script;
    }

    /** Sets the value on the page showing now, if it is one of ours. */
    void setOn(WebView webView, Set<String> origins) {
        if (ours(webView.getUrl(), origins)) webView.evaluateJavascript(script(applied), null);
    }

    static boolean ours(String url, Set<String> origins) {
        if (url == null) return false;
        android.net.Uri uri = android.net.Uri.parse(url);
        if (uri.getScheme() == null || uri.getHost() == null) return false;
        String origin = uri.getScheme().toLowerCase(Locale.ROOT) + "://" + uri.getHost().toLowerCase(Locale.ROOT)
            + (uri.getPort() == -1 ? "" : ":" + uri.getPort());
        return origins.contains(origin);
    }

    private static boolean documentStartSupported() {
        try {
            return WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
        } catch (RuntimeException noWebViewPackage) {
            // No WebView package to ask (as in unit tests): the page gets the value once loaded instead.
            return false;
        }
    }
}
