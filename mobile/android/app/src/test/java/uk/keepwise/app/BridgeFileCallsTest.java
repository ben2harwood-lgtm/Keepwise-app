package uk.keepwise.app;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.os.Looper;
import com.getcapacitor.Bridge;
import com.getcapacitor.MessageHandler;
import java.lang.reflect.Field;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowWebView;

/**
 * J01-1 through the real bridge: when Capacitor's main-frame listener isn't in place, its calls come through the
 * JavascriptInterface fallback (MessageHandler.postMessage, called by the WebView on its own binder thread). Such a
 * saveFile goes through MainActivity's interceptor and Capacitor's own plugin dispatch, and is refused "unavailable".
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class BridgeFileCallsTest {

    @Test
    public void saveFileFromTheFallbackBridgeIsRefused() throws Exception {
        MainActivity activity = Robolectric.buildActivity(MainActivity.class).setup().get();
        Bridge bridge = activity.getBridge();
        Field field = Bridge.class.getDeclaredField("msgHandler");
        field.setAccessible(true);
        MessageHandler handler = (MessageHandler) field.get(bridge);
        assertNotNull(handler);

        String message = "{\"type\":\"message\",\"callbackId\":\"fallback-save\",\"pluginId\":\"StoreRules\"," +
            "\"methodName\":\"saveFile\",\"options\":{\"name\":\"backup.json\",\"type\":\"application/json\"," +
            "\"base64\":\"e30=\",\"page\":\"https://keepwise.uk/account\",\"since\":1798452504709}}";
        Thread binder = new Thread(() -> handler.postMessage(message));
        binder.start();
        binder.join();

        // The plugin runs on Capacitor's own thread, then answers on the main thread through the WebView.
        ShadowWebView web = shadowOf(bridge.getWebView());
        String answer = null;
        // Real time, not Robolectric's paused clock.
        long deadline = System.nanoTime() + 10_000_000_000L;
        while (System.nanoTime() < deadline) {
            shadowOf(Looper.getMainLooper()).idle();
            String last = web.getLastEvaluatedJavascript();
            if (last != null && last.contains("fallback-save")) { answer = last; break; }
            Thread.sleep(20);
        }
        assertNotNull("saveFile was answered", answer);
        assertTrue(answer, answer.contains("\"success\":false"));
        assertTrue(answer, answer.contains("unavailable"));
        // Nothing was recorded for it, and no save is waiting.
        assertNull(StoreRulesPlugin.takeReceived("fallback-save"));
    }
}
