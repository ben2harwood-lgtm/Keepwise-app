package uk.keepwise.app;

import android.os.Looper;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * A5: the app home hands the widgets its check-in reminder choice and when the last scheduled reminder is due:
 * Widgets.update({ checkIn: "monthly", until }) or ({ checkIn: "off" }). Only from the bundled pages, never from a
 * website page, and only those checked values (WidgetData.checkIn).
 */
@CapacitorPlugin(name = "Widgets")
public class WidgetsPlugin extends Plugin {
    // J09-6: counts main-frame page loads (MainActivity's onPageStarted). A call that was sent from one page and is
    // handled after another has started belongs to a page that has gone, so it is refused.
    private static volatile int pages;

    static void pageStarted() { pages++; }

    // J01-10: Widgets calls that arrived through Capacitor's WebMessageListener (main frame, allowed origins only), by
    // callback id, with the page they came from. Capacitor falls back to a JavascriptInterface (any frame) if the
    // listener can't be registered; those calls arrive on another thread and are never recorded here.
    private static final Map<String, Integer> received = new ConcurrentHashMap<>();

    /** MainActivity runs this on every plugin call message before Capacitor's own handling. */
    static void received(JSObject message) {
        if (Looper.myLooper() != Looper.getMainLooper() || !"Widgets".equals(message.getString("pluginId"))) return;
        String id = message.getString("callbackId");
        if (id != null) received.put(id, pages);
    }

    /**
     * J09-6: Capacitor's WebMessageListener bridge accepts only main-frame messages from allowed origins. The older
     * JavascriptInterface bridge is reachable from every frame and says nothing about the sender: refuse there.
     */
    private boolean mainFrameOnlyBridge() {
        return WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
            !getBridge().getConfig().isUsingLegacyBridge();
    }

    @PluginMethod
    public void update(PluginCall call) {
        // J01-10: only a call with the positive signal that it came through the listener, from the page now open.
        Integer page = received.remove(call.getCallbackId());
        if (page == null) {
            call.reject("Not available here");
            return;
        }
        JSObject data = call.getData();
        Set<String> keys = new HashSet<>();
        if (data != null) {
            Iterator<String> names = data.keys();
            while (names.hasNext()) keys.add(names.next());
        }
        String choice = data == null ? null : WidgetData.checkIn(keys, data.opt(WidgetData.KEY), data.opt(WidgetData.UNTIL));
        long until = data == null ? -1 : WidgetData.lastReminder(data.opt(WidgetData.UNTIL));
        if (choice == null) {
            call.reject("Invalid widget data");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (!mainFrameOnlyBridge() || page != pages) {
                call.reject("Not available here");
                return;
            }
            String url = getBridge().getWebView().getUrl();
            if (url == null || !url.startsWith(getBridge().getLocalUrl() + "/")) {
                call.reject("Not available here");
                return;
            }
            Widgets.saveCheckIn(getContext(), choice, until);
            Widgets.refresh(getContext());
            call.resolve();
        });
    }
}
