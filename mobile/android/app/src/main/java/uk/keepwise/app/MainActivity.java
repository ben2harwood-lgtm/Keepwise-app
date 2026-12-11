package uk.keepwise.app;

import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.content.IntentCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {
    private String storeGuard = "";
    /** A shared screenshot waiting for the checker page, in memory only (ShareImage.java). */
    private String pendingImageScript = null;
    private String handOverTemplate = null;
    /** Each share gets a number, so a slow picture never lands after a newer share. Main thread only. */
    private int shareGeneration = 0;
    /** Pictures are read and shrunk here, off the main thread (a cloud photo can take a while). */
    private final ExecutorService shareWorker = Executors.newSingleThreadExecutor();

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
        handOverTemplate = readAssetOrNull("public/share-handover.js");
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
                // Whatever page finished, the waiting picture is used once or dropped: only the checker on our own
                // site, opened with #share-image, gets it. A redirect, an error or a different page drops it.
                String script = pendingImageScript;
                pendingImageScript = null;
                if (script != null && ShareImage.isCheckerPage(view.getUrl(), getString(R.string.keepwise_site), true)) {
                    view.evaluateJavascript(script, null);
                }
            }
        });

        openShared(getIntent());
    }

    @Override
    public void onDestroy() {
        shareWorker.shutdownNow();
        super.onDestroy();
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
        // A new share replaces anything still waiting.
        shareGeneration++;
        pendingImageScript = null;
        // ...including a picture the page is still waiting to receive.
        if (bridge != null) bridge.getWebView().post(() -> bridge.getWebView().evaluateJavascript(ShareImage.CANCEL_SCRIPT, null));
        if (ShareImage.isImage(intent.getType())) {
            openSharedImage(intent);
            return;
        }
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

    /** A screenshot or photo: shrink it on the phone (off the main thread), keep it in memory, hand it to the checker. */
    private void openSharedImage(Intent intent) {
        Uri stream = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(Intent.EXTRA_STREAM);
        if (bridge == null) return;
        if (stream == null || !ShareImage.isReadableUri(stream.getScheme(), stream.getAuthority(), getPackageName())) {
            showHomeNote("share-failed");
            return;
        }
        if (!isOnline()) {
            showHomeNote("offline-share");
            return;
        }
        final int generation = shareGeneration;
        final String site = getString(R.string.keepwise_site);
        final String template = handOverTemplate;
        shareWorker.execute(() -> {
            String script = ShareImage.handOverScript(template, site, shrink(stream));
            runOnUiThread(() -> deliverImage(generation, site, script));
        });
    }

    private void deliverImage(int generation, String site, String script) {
        if (generation != shareGeneration || bridge == null || isFinishing()) return;
        if (script == null) {
            showHomeNote("share-failed");
            return;
        }
        WebView webView = bridge.getWebView();
        // Already on the checker: changing only the #fragment wouldn't reload the page, so hand it over directly.
        if (webView.getProgress() == 100 && ShareImage.isCheckerPage(webView.getUrl(), site, false)) {
            webView.evaluateJavascript(script, null);
            return;
        }
        pendingImageScript = script;
        webView.loadUrl(ShareImage.checkUrl(site));
    }

    /** The bundled home screen with one of its notes showing (#offline-share, #share-failed). */
    private void showHomeNote(String note) {
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(bridge.getLocalUrl() + "/index.html#" + note));
    }

    /** Reads, shrinks and turns the picture upright; JPEG bytes, or null for anything odd. Runs on shareWorker. */
    private byte[] shrink(Uri uri) {
        Bitmap bitmap = null;
        Bitmap upright = null;
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            try (InputStream in = getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, bounds); }
            if (!ShareImage.withinLimits(bounds.outWidth, bounds.outHeight)) return null;
            int orientation = ExifInterface.ORIENTATION_NORMAL;
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in != null) orientation = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            } catch (Exception e) {
                // No readable EXIF (screenshots, PNGs): keep it as it is.
            }
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = ShareImage.sampleSize(bounds.outWidth, bounds.outHeight);
            try (InputStream in = getContentResolver().openInputStream(uri)) { bitmap = BitmapFactory.decodeStream(in, null, opts); }
            if (bitmap == null) return null;
            float scale = ShareImage.scaleFor(bitmap.getWidth(), bitmap.getHeight());
            Matrix matrix = new Matrix();
            matrix.postScale(scale, scale);
            orient(matrix, orientation);
            upright = matrix.isIdentity() ? bitmap : Bitmap.createBitmap(bitmap, 0, 0, bitmap.getWidth(), bitmap.getHeight(), matrix, true);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!upright.compress(Bitmap.CompressFormat.JPEG, ShareImage.JPEG_QUALITY, out)) return null;
            return out.toByteArray();
        } catch (Exception | OutOfMemoryError e) {
            return null;
        } finally {
            if (upright != null && upright != bitmap) upright.recycle();
            if (bitmap != null) bitmap.recycle();
        }
    }

    /** Camera photos are stored sideways with an EXIF note saying which way is up; JPEG output drops that note. */
    private static void orient(Matrix m, int orientation) {
        switch (orientation) {
            case ExifInterface.ORIENTATION_FLIP_HORIZONTAL: m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_180: m.postRotate(180); break;
            case ExifInterface.ORIENTATION_FLIP_VERTICAL: m.postScale(1, -1); break;
            case ExifInterface.ORIENTATION_TRANSPOSE: m.postRotate(90); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_90: m.postRotate(90); break;
            case ExifInterface.ORIENTATION_TRANSVERSE: m.postRotate(270); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_270: m.postRotate(270); break;
            default: break;
        }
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

    private String readAssetOrNull(String name) {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            return null;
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
