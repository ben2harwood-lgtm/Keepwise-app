package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.content.Intent;
import android.os.Looper;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.Bridge;
import com.getcapacitor.MessageHandler;
import java.lang.reflect.Field;
import java.util.Set;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import org.robolectric.shadows.ShadowActivity;
import org.robolectric.shadows.ShadowWebView;

/**
 * J01-1 through the real bridge. The WebView here says it supports WebMessageListener (so mainFrameOnlyBridge() is
 * true), Capacitor's own registration of the listener fails (so it falls back to the JavascriptInterface), and the
 * KeepWise site is on screen. The per-call record is then the only thing that refuses: a saveFile posted through
 * MessageHandler.postMessage on another thread (as the fallback delivers it) is refused "unavailable", and the same
 * call on the main thread (as a working listener delivers it) goes on to the folder picker. Remove the record check and the first part fails.
 * capacitor.config.json: `npx cap sync` writes it; without a sync, app/build.gradle copies the project's own.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, shadows = { BridgeFileCallsTest.ListenerWebView.class, BridgeFileCallsTest.FailingRegistration.class },
    instrumentedPackages = "androidx.webkit")
public class BridgeFileCallsTest {

    /** A WebView with WebMessageListener support and nothing else (no document-start scripts). */
    @Implements(WebViewFeature.class)
    public static class ListenerWebView {
        @Implementation
        public static boolean isFeatureSupported(String feature) {
            return WebViewFeature.WEB_MESSAGE_LISTENER.equals(feature);
        }
    }

    /** Capacitor's own listener registration fails, so it falls back to the JavascriptInterface (any frame). */
    @Implements(WebViewCompat.class)
    public static class FailingRegistration {
        @Implementation
        public static void addWebMessageListener(WebView view, String name, Set<String> rules,
                WebViewCompat.WebMessageListener listener) {
            throw new UnsupportedOperationException("listener registration failed");
        }
    }

    private static final String PAGE = "https://keepwise.uk/account";

    private static String saveFile(String id) {
        return "{\"type\":\"message\",\"callbackId\":\"" + id + "\",\"pluginId\":\"StoreRules\"," +
            "\"methodName\":\"saveFile\",\"options\":{\"name\":\"backup.json\",\"type\":\"application/json\"," +
            "\"base64\":\"e30=\",\"page\":\"" + PAGE + "\",\"since\":" + System.currentTimeMillis() + "}}";
    }

    /** Runs the main looper (and lets Capacitor's plugin thread and the file worker run) until `done` or 10 s. */
    private static boolean waitFor(java.util.function.BooleanSupplier done) throws InterruptedException {
        long deadline = System.nanoTime() + 10_000_000_000L; // real time, not Robolectric's paused clock
        while (System.nanoTime() < deadline) {
            shadowOf(Looper.getMainLooper()).idle();
            if (done.getAsBoolean()) return true;
            Thread.sleep(20);
        }
        return false;
    }

    @Test
    public void onlyTheMainThreadCallReachesTheSave() throws Exception {
        MainActivity activity = Robolectric.buildActivity(MainActivity.class).setup().get();
        Bridge bridge = activity.getBridge();
        Field field = Bridge.class.getDeclaredField("msgHandler");
        field.setAccessible(true);
        MessageHandler handler = (MessageHandler) field.get(bridge);
        assertNotNull(handler);
        bridge.getWebView().loadUrl(PAGE);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(PAGE, bridge.getWebView().getUrl());
        ShadowWebView web = shadowOf(bridge.getWebView());
        ShadowActivity screen = shadowOf(activity);

        // The fallback bridge: delivered on the WebView's binder thread. Never recorded, so refused.
        Thread binder = new Thread(() -> handler.postMessage(saveFile("fallback-save")));
        binder.start();
        binder.join();
        String[] answer = { null };
        assertTrue("saveFile was answered", waitFor(() -> {
            String last = web.getLastEvaluatedJavascript();
            if (last != null && last.contains("fallback-save")) answer[0] = last;
            return answer[0] != null;
        }));
        assertTrue(answer[0], answer[0].contains("\"success\":false"));
        assertTrue(answer[0], answer[0].contains("unavailable"));
        assertNull("no folder picker for the fallback call", screen.getNextStartedActivity());
        assertNull(StoreRulesPlugin.takeReceived("fallback-save"));

        // The listener bridge: delivered on the main thread. Recorded, so the save goes on to the folder picker.
        handler.postMessage(saveFile("listener-save"));
        Intent[] picker = { null };
        assertTrue("the folder picker opened", waitFor(() -> (picker[0] = screen.getNextStartedActivity()) != null));
        assertEquals(Intent.ACTION_OPEN_DOCUMENT_TREE, picker[0].getAction());
    }
}
