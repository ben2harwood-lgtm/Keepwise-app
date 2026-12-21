package uk.keepwise.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Cancels every navigation StoreRules refuses (see StoreRules.java). */
@CapacitorPlugin(name = "StoreRules")
public class StoreRulesPlugin extends Plugin {

    // A6: the one course number the bundled home shows ("Continue where you left off"). 0 to 10 only, 0 = none.
    // The website sets it when its Home tab opens the bundled home, and clears it when progress is forgotten.
    private static final String COURSE = "kw.course";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("keepwise_app", Context.MODE_PRIVATE);
    }

    private void saveCourse(int course) {
        if (course >= 1 && course <= 10) prefs().edit().putInt(COURSE, course).apply();
        else prefs().edit().remove(COURSE).apply();
    }

    // These destinations are fixed. Never accept a URL from the page.
    @PluginMethod
    public void openHome(PluginCall call) {
        Integer course = call.getInt("course");
        if (course != null && course >= 0 && course <= 10) saveCourse(course);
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

    @PluginMethod
    public void courseResume(PluginCall call) {
        int course = prefs().getInt(COURSE, 0);
        JSObject result = new JSObject();
        result.put("course", course >= 0 && course <= 10 ? course : 0);
        call.resolve(result);
    }

    @PluginMethod
    public void forgetCourse(PluginCall call) {
        saveCourse(0);
        call.resolve();
    }

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        return StoreRules.isBlocked(url == null ? null : url.toString()) ? Boolean.TRUE : null;
    }
}
