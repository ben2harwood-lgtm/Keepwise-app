package uk.keepwise.app;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import com.getcapacitor.JSObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/**
 * J01-1: fileSupport, saveFile and print answer only calls recorded as coming through Capacitor's main-frame
 * WebMessageListener (delivered on the main thread). When Capacitor's own listener registration fails it falls back to
 * a JavascriptInterface, whose calls (from any frame) arrive on the WebView's binder thread: never recorded, so refused,
 * even if some other WebMessageListener was registered successfully later.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class FileCallsTest {

    private static JSObject call(String plugin, String method, String id) {
        JSObject message = new JSObject();
        message.put("type", "message");
        message.put("pluginId", plugin);
        message.put("methodName", method);
        message.put("callbackId", id);
        return message;
    }

    private static void fromBinderThread(JSObject message) throws InterruptedException {
        Thread binder = new Thread(() -> StoreRulesPlugin.received(message));
        binder.start();
        binder.join();
    }

    @Test
    public void fallbackBridgeCallsAreNeverRecordedEvenWhenALaterListenerWorks() throws InterruptedException {
        // Capacitor's registration failed: its calls come through the JavascriptInterface, off the main thread.
        fromBinderThread(call("StoreRules", "saveFile", "fallback-1"));
        fromBinderThread(call("StoreRules", "print", "fallback-2"));
        fromBinderThread(call("StoreRules", "fileSupport", "fallback-3"));
        // A listener registered later works (its messages arrive on the main thread): that records only its own calls.
        StoreRulesPlugin.received(call("StoreRules", "saveFile", "listener-1"));
        assertNull(StoreRulesPlugin.takeReceived("fallback-1"));
        assertNull(StoreRulesPlugin.takeReceived("fallback-2"));
        assertNull(StoreRulesPlugin.takeReceived("fallback-3"));
        assertNotNull(StoreRulesPlugin.takeReceived("listener-1"));
    }

    @Test
    public void aRecordIsUsedOnceAndOnlyForFileCalls() {
        StoreRulesPlugin.received(call("StoreRules", "print", "p-2"));
        assertNotNull(StoreRulesPlugin.takeReceived("p-2"));
        assertNull("a record is used once", StoreRulesPlugin.takeReceived("p-2"));
        StoreRulesPlugin.received(call("StoreRules", "openHome", "h-1"));
        StoreRulesPlugin.received(call("Widgets", "saveFile", "w-1"));
        assertNull(StoreRulesPlugin.takeReceived("h-1"));
        assertNull(StoreRulesPlugin.takeReceived("w-1"));
        assertNull(StoreRulesPlugin.takeReceived(null));
    }
}
