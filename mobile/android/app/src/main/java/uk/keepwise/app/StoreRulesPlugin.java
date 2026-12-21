package uk.keepwise.app;

import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Cancels every navigation StoreRules refuses (see StoreRules.java). */
@CapacitorPlugin(name = "StoreRules")
public class StoreRulesPlugin extends Plugin {

    // These destinations are fixed. Never accept a URL from the page.
    @PluginMethod
    public void openHome(PluginCall call) {
        // A6: only a session number from 0 to 10 passes, as a fragment the bundled home reads. Never a URL.
        Integer course = call.getInt("course");
        String fragment = course != null && course >= 0 && course <= 10 ? "#course=" + course : "";
        getActivity().runOnUiThread(() -> {
            call.resolve();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/index.html" + fragment);
        });
    }

    @PluginMethod
    public void openCheckIn(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            call.resolve();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/check-in.html");
        });
    }

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        return StoreRules.isBlocked(url == null ? null : url.toString()) ? Boolean.TRUE : null;
    }
}
