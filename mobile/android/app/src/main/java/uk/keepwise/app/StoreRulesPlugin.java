package uk.keepwise.app;

import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * No buying inside the app (Google Play payments policy; same rule as the iPhone app).
 * Members buy on the website. Mirrors StoreRules in ios/App/App/KeepWiseBridge.swift.
 */
@CapacitorPlugin(name = "StoreRules")
public class StoreRulesPlugin extends Plugin {
    static final String[] BLOCKED_PATHS = { "/checkout", "/pricing", "/api/billing" };

    /** The website marks every price and buy button with data-kw-buy; the app hides them. */
    static final String HIDE_SCRIPT =
        "(function(){var s=document.createElement('style');s.textContent='[data-kw-buy]{display:none!important}';"
            + "document.documentElement.appendChild(s);document.documentElement.classList.add('kw-store-app');})();";

    static boolean isBlocked(Uri url) {
        if (url == null || url.getHost() == null) return false;
        String host = url.getHost();
        if (!host.endsWith("keepwise.uk") && !host.endsWith("workers.dev")) return false;
        String path = url.getPath() == null ? "" : url.getPath().toLowerCase(java.util.Locale.ROOT);
        for (String blocked : BLOCKED_PATHS) {
            if (path.equals(blocked) || path.startsWith(blocked + "/")) return true;
        }
        return false;
    }

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        return isBlocked(url) ? Boolean.TRUE : null;
    }
}
