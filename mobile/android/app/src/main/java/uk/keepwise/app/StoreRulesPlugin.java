package uk.keepwise.app;

import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Cancels every navigation StoreRules refuses (see StoreRules.java). */
@CapacitorPlugin(name = "StoreRules")
public class StoreRulesPlugin extends Plugin {

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        return StoreRules.isBlocked(url == null ? null : url.toString()) ? Boolean.TRUE : null;
    }
}
