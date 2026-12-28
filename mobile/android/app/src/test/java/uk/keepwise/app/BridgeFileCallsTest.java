package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.os.Looper;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ServiceWorkerWebSettings;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.Bridge;
import com.getcapacitor.MessageHandler;
import java.lang.reflect.Field;
import java.util.Set;
import org.junit.Before;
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
 * call on the main thread (as a working listener delivers it), with a ticket from fileTicket, goes on to the folder picker. Remove the record check and the first part fails.
 * capacitor.config.json: `npx cap sync` writes it; without a sync, app/build.gradle copies the project's own.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, shadows = { BridgeFileCallsTest.ListenerWebView.class, BridgeFileCallsTest.FailingRegistration.class,
    BridgeFileCallsTest.NoServiceWorkers.class },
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

    /**
     * Robolectric has no WebView provider, so the real ServiceWorkerController.getInstance() throws
     * UnsupportedOperationException (WebViewFactory.getProvider). Capacitor's Bridge.loadWebView asks for it when
     * resolveServiceWorkerRequests is on (the default), before it loads the app. Here it gets a controller that
     * accepts the client and does nothing; these tests never use a service worker.
     */
    @Implements(ServiceWorkerController.class)
    public static class NoServiceWorkers {
        @Implementation
        public static ServiceWorkerController getInstance() {
            return new ServiceWorkerController() {
                @Override
                public ServiceWorkerWebSettings getServiceWorkerWebSettings() {
                    return null;
                }

                @Override
                public void setServiceWorkerClient(ServiceWorkerClient client) {}
            };
        }
    }

    /**
     * Bridge.loadWebView next checks the installed WebView's version (isMinimumWebViewInstalled reads
     * WebView.getCurrentWebViewPackage().versionName). Robolectric's ShadowWebView returns null unless one is set,
     * and resets it after every test, so set a current one before each.
     */
    @Before
    public void installWebView() {
        PackageInfo webView = new PackageInfo();
        webView.packageName = "com.google.android.webview";
        webView.versionName = "131.0.6778.135";
        ShadowWebView.setCurrentWebViewPackage(webView);
    }

    private static final String PAGE = "https://keepwise.uk/account";

    private static String saveFile(String id, String ticket) {
        return "{\"type\":\"message\",\"callbackId\":\"" + id + "\",\"pluginId\":\"StoreRules\"," +
            "\"methodName\":\"saveFile\",\"options\":{\"name\":\"backup.json\",\"type\":\"application/json\"," +
            "\"base64\":\"e30=\",\"ticket\":\"" + ticket + "\"}}";
    }

    private static String fileTicket(String id) {
        return "{\"type\":\"message\",\"callbackId\":\"" + id + "\",\"pluginId\":\"StoreRules\"," +
            "\"methodName\":\"fileTicket\",\"options\":{\"page\":\"" + PAGE + "\"}}";
    }

    /** Asks for a ticket on the main thread (as the listener delivers it) and returns it from the bridge's answer. */
    private static String ticket(MessageHandler handler, ShadowWebView web, String id) throws InterruptedException {
        handler.postMessage(fileTicket(id));
        String[] found = { null };
        assertTrue("fileTicket was answered", waitFor(() -> {
            String last = web.getLastEvaluatedJavascript();
            if (last == null || !last.contains(id)) return false;
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"ticket\":\"([0-9a-f]{32})\"").matcher(last);
            found[0] = m.find() ? m.group(1) : "none";
            return true;
        }));
        assertNotEquals("none", found[0]);
        return found[0];
    }

    /** Waits for the answer to the call `id` and returns it. */
    private static String answer(ShadowWebView web, String id) throws InterruptedException {
        String[] answer = { null };
        assertTrue(id + " was answered", waitFor(() -> {
            String last = web.getLastEvaluatedJavascript();
            if (last != null && last.contains(id)) answer[0] = last;
            return answer[0] != null;
        }));
        return answer[0];
    }

    private static MessageHandler handler(Bridge bridge) throws Exception {
        Field field = Bridge.class.getDeclaredField("msgHandler");
        field.setAccessible(true);
        MessageHandler handler = (MessageHandler) field.get(bridge);
        assertNotNull(handler);
        return handler;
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
        MessageHandler handler = handler(bridge);
        bridge.getWebView().loadUrl(PAGE);
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(PAGE, bridge.getWebView().getUrl());
        ShadowWebView web = shadowOf(bridge.getWebView());
        ShadowActivity screen = shadowOf(activity);

        // The fallback bridge: delivered on the WebView's binder thread. Never recorded, so refused.
        String fallbackTicket = ticket(handler, web, "ticket-1");
        Thread binder = new Thread(() -> handler.postMessage(saveFile("fallback-save", fallbackTicket)));
        binder.start();
        binder.join();
        String refused = answer(web, "fallback-save");
        assertTrue(refused, refused.contains("\"success\":false"));
        assertTrue(refused, refused.contains("unavailable"));
        assertNull("no folder picker for the fallback call", screen.getNextStartedActivity());
        assertNull(StoreRulesPlugin.takeReceived("fallback-save"));

        // The listener bridge: delivered on the main thread. Recorded, so the save goes on to the folder picker.
        handler.postMessage(saveFile("listener-save", ticket(handler, web, "ticket-2")));
        Intent[] picker = { null };
        assertTrue("the folder picker opened", waitFor(() -> (picker[0] = screen.getNextStartedActivity()) != null));
        assertEquals(Intent.ACTION_OPEN_DOCUMENT_TREE, picker[0].getAction());
    }

    @Test
    public void pushStateAwayAndBackRefusesTheOldTicket() throws Exception {
        MainActivity activity = Robolectric.buildActivity(MainActivity.class).setup().get();
        Bridge bridge = activity.getBridge();
        MessageHandler handler = handler(bridge);
        WebView view = bridge.getWebView();
        view.loadUrl(PAGE);
        shadowOf(Looper.getMainLooper()).idle();
        ShadowWebView web = shadowOf(view);
        ShadowActivity screen = shadowOf(activity);
        String old = ticket(handler, web, "ticket-3");
        // Same-document changes, through the app's own WebViewClient: away, then back to the same address.
        android.webkit.WebViewClient client = web.getWebViewClient();
        client.doUpdateVisitedHistory(view, PAGE + "/elsewhere", false);
        client.doUpdateVisitedHistory(view, PAGE, false);
        assertEquals(PAGE, view.getUrl());
        handler.postMessage(saveFile("old-ticket-save", old));
        String refused = answer(web, "old-ticket-save");
        assertTrue(refused, refused.contains("unavailable"));
        assertNull("no folder picker for the old ticket", screen.getNextStartedActivity());
        // A fresh ticket on the same page works.
        handler.postMessage(saveFile("fresh-ticket-save", ticket(handler, web, "ticket-4")));
        Intent[] picker = { null };
        assertTrue("the folder picker opened", waitFor(() -> (picker[0] = screen.getNextStartedActivity()) != null));
    }

    @Test
    public void aWidgetTapRefusesTheTicketAndItsCoverBlocksFiles() throws Exception {
        MainActivity activity = Robolectric.buildActivity(MainActivity.class).setup().get();
        Bridge bridge = activity.getBridge();
        MessageHandler handler = handler(bridge);
        WebView view = bridge.getWebView();
        view.loadUrl(PAGE);
        shadowOf(Looper.getMainLooper()).idle();
        ShadowWebView web = shadowOf(view);
        ShadowActivity screen = shadowOf(activity);
        String old = ticket(handler, web, "ticket-5");
        // A widget tap: the generation moves and the widget's cover goes up while its page is on its way.
        activity.rules.openFromWidget("emergency.html");
        handler.postMessage(saveFile("widget-save", old));
        String refused = answer(web, "widget-save");
        assertTrue(refused, refused.contains("unavailable"));
        handler.postMessage(fileTicket("ticket-6"));
        String noTicket = answer(web, "ticket-6");
        assertTrue("no ticket while the widget cover is up", noTicket.contains("unavailable"));
        assertNull(screen.getNextStartedActivity());
    }
}
