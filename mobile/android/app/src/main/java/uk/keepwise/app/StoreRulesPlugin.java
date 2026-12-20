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
        getActivity().runOnUiThread(() -> {
            call.resolve();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/index.html");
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
