package uk.keepwise.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * J09-5: the widgets' private entry point. Not exported, so only the app's own immutable PendingIntents can start it.
 * It hands the fixed page over inside the process (Widgets.handOff) and opens MainActivity, which acts only on that
 * hand-off, never on a widget action or extra another app sends to the exported MainActivity.
 */
public class WidgetTapActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String page;
        try {
            page = WidgetData.page(getIntent().getStringExtra(WidgetData.EXTRA));
        } catch (RuntimeException unreadable) {
            page = null;
        }
        if (WidgetData.CONTACT_PAGE.equals(page)) {
            // J01-1: Who to contact opens its own offline screen at once, with no hand-off and no wait for the main
            // web view or the household lock.
            startActivity(new Intent(this, EmergencyActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (page != null) {
            Widgets.handOff(page);
            startActivity(new Intent(this, MainActivity.class)
                .setAction(WidgetData.ACTION)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        finish();
    }
}
