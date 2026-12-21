package uk.keepwise.app;

import android.content.Context;
import android.net.Uri;
import com.getcapacitor.JSObject;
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

    // Help from any website page opens the bundled contacts, which work with no connection.
    @PluginMethod
    public void openEmergency(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            call.resolve();
            getBridge().getWebView().loadUrl(getBridge().getLocalUrl() + "/emergency.html");
        });
    }

    // A4: whether the website has a saved household plan for offline use. Only a yes or no, never a URL or data.
    private static final String PLAN_SAVED = "kw.planSaved";

    @PluginMethod
    public void setPlanSaved(PluginCall call) {
        boolean saved = Boolean.TRUE.equals(call.getBoolean("saved"));
        getContext().getSharedPreferences("keepwise_app", Context.MODE_PRIVATE).edit().putBoolean(PLAN_SAVED, saved).apply();
        call.resolve();
    }

    @PluginMethod
    public void planSaved(PluginCall call) {
        JSObject result = new JSObject();
        result.put("saved", getContext().getSharedPreferences("keepwise_app", Context.MODE_PRIVATE).getBoolean(PLAN_SAVED, false));
        call.resolve(result);
    }

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        return StoreRules.isBlocked(url == null ? null : url.toString()) ? Boolean.TRUE : null;
    }
}
