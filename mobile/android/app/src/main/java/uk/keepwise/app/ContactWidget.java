package uk.keepwise.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** A5: "Who to contact". Shows no names or numbers; a tap opens the offline help page (emergency.html). */
public class ContactWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, Widgets.label(context, R.string.widget_contact, R.drawable.widget_phone,
            WidgetData.CONTACT, 1));
    }
}
