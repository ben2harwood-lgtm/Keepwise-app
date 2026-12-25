package uk.keepwise.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;

/**
 * A5: the app home hands the widgets its check-in reminder choice: Widgets.update({ checkIn: "monthly" }).
 * Only from the bundled pages, never from a website page, and only the one checked value (WidgetData.checkIn).
 */
@CapacitorPlugin(name = "Widgets")
public class WidgetsPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        JSObject data = call.getData();
        Set<String> keys = new HashSet<>();
        if (data != null) {
            Iterator<String> names = data.keys();
            while (names.hasNext()) keys.add(names.next());
        }
        String choice = data == null ? null : WidgetData.checkIn(keys, data.opt(WidgetData.KEY));
        if (choice == null) {
            call.reject("Invalid widget data");
            return;
        }
        getActivity().runOnUiThread(() -> {
            String page = getBridge().getWebView().getUrl();
            if (page == null || !page.startsWith(getBridge().getLocalUrl() + "/")) {
                call.reject("Not available here");
                return;
            }
            Widgets.saveCheckIn(getContext(), choice);
            Widgets.refresh(getContext());
            call.resolve();
        });
    }
}
